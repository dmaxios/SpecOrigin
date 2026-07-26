#!/usr/bin/env node
/**
 * WP-R4 (first half): a skill may not name a frontmatter field as its enforcement
 * mechanism unless that field exists.
 *
 * `sec/plan` and `integration/plan` each stated that their consultation cap was held by
 * an `agents:` allowlist "empty by design" / "empty by construction". The sentences were
 * accidentally true: **there is no `agents:` property in `SkillFrontmatter.schema.yaml`**,
 * which is `additionalProperties: false`, so the allowlist was not merely unenforced — it
 * was inexpressible. Two skills cited a mechanism that could not be written down.
 *
 * This test generalises the guard rather than pinning those two sentences: any
 * backticked `field:` a skill body names as a declaration must be a real frontmatter
 * property. Prose that cites a field the schema does not have is a claim of enforcement
 * with nothing behind it, which is this remediation plan's whole subject.
 *
 * SCOPE. The larger half of WP-R4 — declaring tool grants across the 162 skills that
 * declare none, so the monotonicity check stops passing vacuously — is deliberately NOT
 * here. It is entangled with issue #31: brokering changes who holds which grant, and
 * declaring 162 grant sets by inference would be guesswork dressed as enforcement. That
 * work waits for the #31 decision, as the plan sequences it.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SKILLS = join(REPO_ROOT, "specorigin", "skills");
const SCHEMA_DIR = join(REPO_ROOT, "specorigin", "schemas");
const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name === "SKILL.md") out.push(p);
  }
  return out;
}

process.stderr.write("\nWP-R4: no skill cites a frontmatter field that does not exist\n");

// Collect declarable field names from EVERY schema, not just SkillFrontmatter. A body may
// legitimately cite a field belonging to another contract — `integrations:` lives in
// ProjectConfig, and the first run of this check flagged it as non-existent. Verifying
// that before "fixing" correct prose is the difference between a guard and a nuisance.
const declarable = new Set<string>();
const collect = (node: unknown): void => {
  if (node === null || typeof node !== "object") return;
  if (Array.isArray(node)) return node.forEach(collect);
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === "properties" && v && typeof v === "object" && !Array.isArray(v)) {
      Object.keys(v as Record<string, unknown>).forEach(f => declarable.add(f));
    }
    collect(v);
  }
};
for (const f of readdirSync(SCHEMA_DIR).filter(n => n.endsWith(".schema.yaml"))) {
  collect(yaml.load(readFileSync(join(SCHEMA_DIR, f), "utf-8")));
}

// Fields a body may legitimately name that are NOT skill frontmatter: parameters passed at
// dispatch, and fields belonging to other schemas. Listed explicitly so the check does not
// quietly ignore whatever it cannot classify.
const NOT_FRONTMATTER = new Set([
  "parameters", "spec", "gates", "version", "jsonpaths", "substrings", "severity",
  "applies_to", "check_type", "rationale", "description", "id", "status", "notes",
  "threshold", "measurable", "metrics", "corpus", "policy", "delegation",
]);

const offenders: string[] = [];
for (const p of walk(SKILLS)) {
  const text = readFileSync(p, "utf-8");
  const body = text.replace(/^---[\s\S]*?\n---/, "");
  const name = /^name:\s*(\S+)/m.exec(text)?.[1] ?? p;
  // Backticked `field:` — the shape used when a body cites a declaration.
  for (const m of body.matchAll(/`([a-z_][a-z0-9_]*):`/g)) {
    const field = m[1];
    if (declarable.has(field) || NOT_FRONTMATTER.has(field)) continue;
    offenders.push(`${name} cites \`${field}:\``);
  }
}

if (offenders.length === 0) {
  ok(`no skill cites a field absent from every schema (${declarable.size} declarable properties across the schema set)`);
} else {
  for (const o of new Set(offenders)) {
    fail(`${o} — absent from every schema in specorigin/schemas/, so the mechanism cannot be written down`);
  }
}

// The specific claim that prompted this, pinned by name so a revert is loud.
const agentsClaims = walk(SKILLS).filter(p => /`agents:`/.test(readFileSync(p, "utf-8")));
if (agentsClaims.length === 0) {
  ok("no skill claims an `agents:` allowlist enforces its consultation cap");
} else {
  fail(`\`agents:\` allowlist claimed by: ${agentsClaims.join(", ")} — the field does not exist`);
}

// Planner grants: least authority, and consistent with what the bodies actually do.
//
// All eight planners inherited `glob` and `grep` from their pre-ADR-011 life as agents. No
// planner body instructs globbing, grepping, searching or browsing — and the
// path-discipline block every skill includes says explicitly "do not browse the filesystem
// for relevant context". They held two grants that enabled precisely the behaviour the
// shared doctrine forbids. Every planner input is SUPPLIED (phase_context carries paths and
// summaries, available_skills is the manifest slice), so nothing was discovered.
//
// `agent` is a different case and is correctly held: exactly the six planners declaring
// `consults:` have it; sec and integration, at the end of any chain, do not.
{
  const plannerFiles = walk(SKILLS).filter(p => /\/plan\/SKILL\.md$/.test(p));
  let grantOk = true;
  for (const p of plannerFiles) {
    const text = readFileSync(p, "utf-8");
    const name = /^name:\s*(\S+)/m.exec(text)?.[1] ?? p;
    const tools = /^tools:\s*\[(.*?)\]$/m.exec(text)?.[1] ?? "";
    const held = new Set(tools.split(",").map(t => t.trim()).filter(Boolean));
    for (const forbidden of ["glob", "grep", "bash", "write", "edit"]) {
      if (held.has(forbidden)) {
        fail(`${name} holds \`${forbidden}\` — planners receive their inputs, they do not discover or write them`);
        grantOk = false;
      }
    }
    const consults = /^consults:/m.test(text);
    if (consults !== held.has("agent")) {
      fail(`${name}: consults=${consults} but agent-grant=${held.has("agent")} — the grant must match the declared consultation`);
      grantOk = false;
    }
  }
  if (grantOk) ok(`all ${plannerFiles.length} planners hold least authority; \`agent\` exactly where \`consults:\` is declared`);
}

// C1 / ADR-009 (amended 2026-07-26): `kind: pattern` is admitted by the schema but has no
// reserved location, and `name` is constrained to the scope namespaces. A skill declaring
// `kind: pattern` today could not be NAMED — half a two-value axis was unreachable, and
// nothing said so. The cluster was dropped rather than built (speculative structure is
// what §Design-constraint 2 forbids), so this assertion turns the impossibility from
// silent into loud: declare a pattern before the graduation path lands and the build tells
// you which step is missing.
{
  const schemaText = readFileSync(join(SCHEMA_DIR, "SkillFrontmatter.schema.yaml"), "utf-8");
  const namePattern = /pattern:\s*"\^\((re\|[^"]*)\)/.exec(schemaText)?.[0] ?? "";
  const nameAdmitsPatterns = /_patterns|pattern\\\//.test(namePattern);
  const declaredPatterns = walk(SKILLS).filter(p =>
    /^kind:\s*pattern\s*$/m.test(readFileSync(p, "utf-8")),
  );
  if (declaredPatterns.length === 0) {
    ok("no skill declares kind: pattern — consistent with the location being deferred (ADR-009, amended)");
  } else if (nameAdmitsPatterns) {
    ok(`${declaredPatterns.length} pattern skill(s) declared and the name pattern admits them`);
  } else {
    fail(
      `${declaredPatterns.length} skill(s) declare kind: pattern but SkillFrontmatter's name ` +
        `pattern does not admit a pattern namespace — they cannot be named. ADR-009's ` +
        `graduation path: extend the name pattern, create the cluster, add the folder-kind ` +
        `lint, verify the §3 guards.`,
    );
  }
}

// Report the vacuity R4's second half exists to remove. Not a failure: declaring 162 grant
// sets is blocked on the #31 brokering decision. Visible, so it cannot be mistaken for a
// check that passes.
const all = walk(SKILLS);
const withTools = all.filter(p => /^tools:/m.test(readFileSync(p, "utf-8")));
process.stderr.write(
  `  · ${withTools.length}/${all.length} skills declare tools: — the rest inherit the conductor's ` +
    `full grant set, so grant monotonicity passes vacuously. Blocked on issue #31.\n`,
);

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
