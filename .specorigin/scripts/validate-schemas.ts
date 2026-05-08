#!/usr/bin/env node
/**
 * Validate the JSON Schema files under `.specorigin/schemas/`.
 *
 * Ensures each schema file:
 *   - Parses as YAML and converts cleanly to a JSON-equivalent object
 *   - Is itself a valid JSON Schema 2020-12 document
 *   - Has a well-formed $id and $schema declaration
 *   - Cross-file $ref values resolve (file exists, anchor is reachable)
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SCHEMA_DIR = join(REPO_ROOT, ".specorigin", "schemas");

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

  process.stderr.write(`schema validation OK (${Object.keys(docs).length} schema(s) checked)\n`);
  return 0;
}

main().then(rc => process.exit(rc));
