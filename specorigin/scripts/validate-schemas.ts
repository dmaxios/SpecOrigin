#!/usr/bin/env node
/**
 * Validate the JSON Schema files under `specorigin/schemas/`.
 *
 * Ensures each schema file:
 *   - Parses as YAML and converts cleanly to a JSON-equivalent object
 *   - Is itself a valid JSON Schema 2020-12 document
 *   - Has a well-formed $id and $schema declaration
 *   - Cross-file $ref values resolve (file exists, anchor is reachable)
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { DECLARABLE_ASPECTS } from "./load-profile.js";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SCHEMA_DIR = join(REPO_ROOT, "specorigin", "schemas");
const PROFILES_DIR = join(REPO_ROOT, "specorigin", "profiles");
const SKILLS_DIR = join(REPO_ROOT, "specorigin", "skills");
const PROFILE_SCHEMA_NAME = "Profile.schema.yaml";
const SKILL_SCHEMA_NAME = "SkillFrontmatter.schema.yaml";

function parseFrontmatter(content: string): unknown {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return null;
  return yaml.load(match[1]);
}

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

function collectRefs(node: JsonValue, refs: string[]): void {
  if (node !== null && typeof node === "object" && !Array.isArray(node)) {
    for (const [k, v] of Object.entries(node)) {
      if (k === "$ref" && typeof v === "string") {
        refs.push(v);
      } else {
        collectRefs(v, refs);
      }
    }
  } else if (Array.isArray(node)) {
    for (const item of node) collectRefs(item, refs);
  }
}

function resolveAnchor(doc: JsonValue, fragment: string): JsonValue | undefined {
  if (!fragment.startsWith("/")) return undefined;
  const parts = fragment.split("/").filter(Boolean);
  let cur: JsonValue = doc;
  for (const p of parts) {
    if (cur !== null && typeof cur === "object" && !Array.isArray(cur) && p in cur) {
      cur = cur[p];
    } else {
      return undefined;
    }
  }
  return cur;
}

async function main(): Promise<number> {
  const schemaPaths = (await glob("*.schema.yaml", { cwd: SCHEMA_DIR })).sort();
  if (schemaPaths.length === 0) {
    process.stderr.write(`ERROR: no schema files found under ${SCHEMA_DIR}\n`);
    return 1;
  }

  const docs: Record<string, JsonValue> = {};
  const errors: string[] = [];

  // Ajv 2020 strict instance for self-checking each schema document.
  const ajv = new Ajv2020({ strict: true, allErrors: true, validateSchema: false });
  addFormats(ajv);

  for (const name of schemaPaths) {
    const abs = join(SCHEMA_DIR, name);
    let doc: JsonValue;
    try {
      doc = yaml.load(readFileSync(abs, "utf-8")) as JsonValue;
    } catch (err) {
      errors.push(`${name}: YAML parse error: ${(err as Error).message}`);
      continue;
    }
    if (doc === null || typeof doc !== "object" || Array.isArray(doc)) {
      errors.push(`${name}: top-level must be a mapping`);
      continue;
    }
    const docObj = doc as { [k: string]: JsonValue };
    if (!("$schema" in docObj)) errors.push(`${name}: missing $schema`);
    if (!("$id" in docObj)) errors.push(`${name}: missing $id`);

    try {
      ajv.validateSchema(docObj, true);
      const validationErrors = ajv.errors;
      if (validationErrors && validationErrors.length > 0) {
        errors.push(`${name}: not a valid Draft 2020-12 schema: ${ajv.errorsText(validationErrors)}`);
        continue;
      }
    } catch (err) {
      errors.push(`${name}: schema validation threw: ${(err as Error).message}`);
      continue;
    }
    docs[name] = doc;
  }

  // Cross-file $ref resolution check.
  for (const [name, doc] of Object.entries(docs)) {
    const refs: string[] = [];
    collectRefs(doc, refs);
    for (const ref of refs) {
      if (ref.startsWith("#")) {
        const fragment = ref.slice(1);
        if (fragment && resolveAnchor(doc, fragment) === undefined) {
          errors.push(`${name}: unresolved local $ref: ${ref}`);
        }
      } else if (ref.includes("://")) {
        // Absolute URI — skip (assume external authority).
        continue;
      } else {
        const hashIdx = ref.indexOf("#");
        const filePart = hashIdx === -1 ? ref : ref.slice(0, hashIdx);
        const fragment = hashIdx === -1 ? "" : ref.slice(hashIdx + 1);
        const target = docs[filePart];
        if (target === undefined) {
          errors.push(`${name}: $ref to unknown file: ${filePart}`);
          continue;
        }
        if (fragment && resolveAnchor(target, fragment) === undefined) {
          errors.push(`${name}: unresolved $ref: ${ref}`);
        }
      }
    }
  }

  if (errors.length > 0) {
    process.stderr.write("schema validation FAILED:\n");
    for (const e of errors) process.stderr.write(`  - ${e}\n`);
    return 1;
  }

  // Validate every profile.yaml against the Profile schema.
  // Uses a non-strict Ajv instance because the Profile schema's `allOf` conditional
  // `required` (per kind) is rejected by strict-mode `strictRequired`. Strict mode
  // remains in effect for the schema-of-schemas check above.
  const profileSchema = docs[PROFILE_SCHEMA_NAME];
  let profileCount = 0;
  if (profileSchema !== undefined) {
    const dataAjv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(dataAjv);
    const profileValidator = dataAjv.compile(profileSchema as object);
    const profilePaths = await glob("**/profile.yaml", { cwd: PROFILES_DIR });
    for (const rel of profilePaths.sort()) {
      const abs = join(PROFILES_DIR, rel);
      let doc: JsonValue;
      try {
        doc = yaml.load(readFileSync(abs, "utf-8")) as JsonValue;
      } catch (err) {
        errors.push(`profile ${rel}: YAML parse error: ${(err as Error).message}`);
        continue;
      }
      profileValidator(doc);
      const validationErrors = profileValidator.errors;
      if (validationErrors && validationErrors.length > 0) {
        errors.push(`profile ${rel}: ${dataAjv.errorsText(validationErrors)}`);
      }
      profileCount++;
    }
  }

  // Validate every SKILL.md frontmatter against SkillFrontmatter schema.
  const skillSchema = docs[SKILL_SCHEMA_NAME];
  let skillCount = 0;
  if (skillSchema !== undefined) {
    const dataAjv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(dataAjv);
    const skillValidator = dataAjv.compile(skillSchema as object);
    const skillPaths = [
      ...(await glob("*/*/SKILL.md", { cwd: SKILLS_DIR })),
      ...(await glob("*/*/*/SKILL.md", { cwd: SKILLS_DIR })),
    ];
    for (const rel of skillPaths.sort()) {
      const abs = join(SKILLS_DIR, rel);
      const fm = parseFrontmatter(readFileSync(abs, "utf-8"));
      if (fm === null) {
        errors.push(`skill ${rel}: no YAML frontmatter`);
        continue;
      }
      skillValidator(fm);
      const validationErrors = skillValidator.errors;
      if (validationErrors && validationErrors.length > 0) {
        errors.push(`skill ${rel}: ${dataAjv.errorsText(validationErrors)}`);
      }
      // ADR-012 D3 + §Design-constraint 3: aspect names are registry-bound. The schema
      // checks shape; the registry is the authority, so membership is checked here
      // against the same list the resolver composes from — one vocabulary, no drift.
      const declared = (fm as { requires_aspects?: unknown }).requires_aspects;
      if (Array.isArray(declared)) {
        for (const aspect of declared) {
          if (typeof aspect === "string" && !DECLARABLE_ASPECTS.includes(aspect)) {
            errors.push(
              `skill ${rel}: requires_aspects names '${aspect}', which is not in ASPECT_REGISTRY ` +
                `(declarable: ${DECLARABLE_ASPECTS.join(", ")}). Register the aspect + author its ` +
                `fragment, or fix the name.`,
            );
          }
        }
      }
      skillCount++;
    }
  }

  // C4 — the config governing gates, caps and consultation policy was itself unvalidated,
  // in a framework whose thesis is schema validation. specorigin.yaml has referenced this
  // schema since it was written; it did not exist until now.
  let configCount = 0;
  const configSchema = docs["SpecoriginConfig.schema.yaml"];
  const configPath = join(REPO_ROOT, "specorigin", "configs", "specorigin.yaml");
  if (configSchema !== undefined && existsSync(configPath)) {
    const dataAjv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(dataAjv);
    const validate = dataAjv.compile(configSchema as object);
    validate(yaml.load(readFileSync(configPath, "utf-8")));
    if (validate.errors && validate.errors.length > 0) {
      errors.push(`config specorigin.yaml: ${dataAjv.errorsText(validate.errors)}`);
    }
    configCount++;
  }

  // Sidecar configs. Moving a field out of SkillFrontmatter into a sidecar moves
  // its enum enforcement too — or drops it, which is how `cost_class` briefly
  // became unvalidated. Same C4 lesson, applied to the sidecars: a config the
  // framework reads is a config the framework must validate.
  const sidecars: Array<{ file: string; schema: string; keyIsSkill: boolean }> = [
    { file: "skill-cost-classes.yaml", schema: "SkillCostClasses.schema.yaml", keyIsSkill: true },
    { file: "skill-statuses.yaml", schema: "SkillStatuses.schema.yaml", keyIsSkill: true },
  ];
  for (const sc of sidecars) {
    const schema = docs[sc.schema];
    const path = join(REPO_ROOT, "specorigin", "configs", sc.file);
    if (schema === undefined || !existsSync(path)) continue;
    const dataAjv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(dataAjv);
    const validate = dataAjv.compile(schema as object);
    const data = yaml.load(readFileSync(path, "utf-8")) as Record<string, unknown>;
    validate(data);
    if (validate.errors && validate.errors.length > 0) {
      errors.push(`config ${sc.file}: ${dataAjv.errorsText(validate.errors)}`);
    }
    // JSON Schema cannot reach the filesystem, so key existence is checked here.
    // A key naming a skill that does not exist is silent omission by another
    // route: the entry is simply never consulted, and nothing says so.
    if (sc.keyIsSkill) {
      for (const key of Object.keys(data ?? {})) {
        if (key === "version") continue;
        const skillPath = join(REPO_ROOT, "specorigin", "skills", key, "SKILL.md");
        if (!existsSync(skillPath)) {
          errors.push(`config ${sc.file}: '${key}' names no skill (expected ${key}/SKILL.md)`);
        }
      }
    }
    configCount++;
  }

  // C7 — ADR-009 §4: "`exec: deterministic` without script — pending graduation. That
  // warning IS the migration backlog." The backlog was invisible: nothing read the field,
  // so a deliberate debt marker was discoverable only by grepping frontmatter.
  const pendingGraduation: string[] = [];
  for (const rel of [
    ...(await glob("*/*/SKILL.md", { cwd: SKILLS_DIR })),
    ...(await glob("*/*/*/SKILL.md", { cwd: SKILLS_DIR })),
  ].sort()) {
    const abs = join(SKILLS_DIR, rel);
    const fm = parseFrontmatter(readFileSync(abs, "utf-8")) as { exec?: string; name?: string } | null;
    if (!fm || fm.exec !== "deterministic") continue;
    const hasScript = (await glob("scripts/*.ts", { cwd: dirname(abs) })).length > 0;
    if (!hasScript) pendingGraduation.push(fm.name ?? rel);
  }
  if (pendingGraduation.length > 0) {
    process.stderr.write(
      `\nexec: deterministic without a script — pending graduation (${pendingGraduation.length}):\n`,
    );
    for (const n of pendingGraduation) process.stderr.write(`  · ${n}\n`);
    process.stderr.write(
      "  This list is the ADR-009 §4 migration backlog. Model-emulated until a scripts/*.ts\n" +
        "  lands; graduation is contract-preserving, so callers are unaffected.\n",
    );
  }

  if (errors.length > 0) {
    process.stderr.write("schema validation FAILED:\n");
    for (const e of errors) process.stderr.write(`  - ${e}\n`);
    return 1;
  }

  process.stderr.write(
    `schema validation OK (${Object.keys(docs).length} schema(s) checked, ${profileCount} profile(s), ${configCount} config(s), ${skillCount} skill frontmatter(s) validated)\n`,
  );
  return 0;
}

main().then(rc => process.exit(rc));
