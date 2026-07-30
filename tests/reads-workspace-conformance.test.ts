#!/usr/bin/env node
/**
 * `reads_workspace:` conformance (WP-E8 / ADR-015 D3.2).
 *
 * WHY THIS EXISTS. The cost proxy estimates from what a skill *declares*. But
 * `consumes:` names framework artifacts only — never the target repository —
 * and **92 of 171 skills declare `consumes: []`**. The decisive case is the
 * skill the whole work package exists to bound: `re/reverse-engineering` cost
 * 55.5 min, 30 % of the observed critical path, and declares zero consumes, no
 * delegation and no iterations. It reads the entire target, and said so only in
 * prose.
 *
 * So a proxy built on frontmatter alone would have returned **zero for the most
 * expensive skill in the framework.** `reads_workspace:` is the missing term.
 *
 * WHAT THIS TEST GUARDS is the drift that would follow: the field is
 * frontmatter, the fact is stated in the body, and nothing keeps them agreeing.
 * All 20 skills that read the target declared it in prose before this field
 * existed — so the failure mode is not hypothetical, it is the starting state.
 *
 * Both directions are asserted. A body that reads the workspace without
 * declaring it makes the estimator silently blind; a declaration with no
 * corresponding read inflates every estimate for that skill. Neither is
 * detectable by reading the number.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SKILLS = join(REPO_ROOT, "specorigin", "skills");

/**
 * The prose signal: a skill that reads the target declares a parameter for
 * where the target is. **Four different names are in use for one concept** —
 * `workspace_root`, `target_path`, `sources`, `source_code_path` — which is
 * itself part of why a prose signal is the wrong contract and this field
 * exists. A first pass at this pattern used `source\b` and missed
 * `parameters.sources` and `parameters.source_code_path`, i.e. six `re/`
 * skills including `re/reverse-engineering` — the one case the whole term was
 * added for.
 *
 * A fifth name appearing later fails the over-declaration check below rather
 * than passing silently, which is the correct direction: a new name shows up
 * as a mismatch, not as a skill quietly dropping out of the estimator.
 */
const WORKSPACE_PARAM = /parameters\.(workspace_root|target_path|sources?|source_code_path|source_dir)\b/;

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

process.stderr.write("\nWP-E8: reads_workspace conformance\n");

const undeclared: string[] = [];
const overdeclared: string[] = [];
let declared = 0;
let zeroConsumesAndDeclared = 0;
let total = 0;

for (const path of walk(SKILLS)) {
  const text = readFileSync(path, "utf-8");
  const fm = /^---\s*\n([\s\S]*?)\n---/.exec(text);
  const meta = (fm ? (yaml.load(fm[1]) as Record<string, unknown>) : {}) ?? {};
  const name = String(meta.name ?? path);
  if (!meta.name) continue;
  total++;

  const bodyReads = WORKSPACE_PARAM.test(text);
  const declares = meta.reads_workspace === true;

  if (bodyReads && !declares) undeclared.push(name);
  if (declares && !bodyReads) overdeclared.push(name);
  if (declares) {
    declared++;
    if (!Array.isArray(meta.consumes) || meta.consumes.length === 0) zeroConsumesAndDeclared++;
  }
}

// --- the estimator must not be silently blind ------------------------------
if (undeclared.length === 0) {
  ok(`every skill that reads the target declares reads_workspace (${declared}/${total})`);
} else {
  fail(
    `${undeclared.length} skill(s) read the target without declaring reads_workspace — ` +
      `the cost proxy estimates zero target magnitude for each: ${undeclared.join(", ")}`,
  );
}

// --- and must not be inflated either ---------------------------------------
if (overdeclared.length === 0) {
  ok("no skill declares reads_workspace without a corresponding read");
} else {
  fail(
    `${overdeclared.length} skill(s) declare reads_workspace with no workspace parameter in the ` +
      `body — every estimate for these is inflated by a target term they do not use: ${overdeclared.join(", ")}`,
  );
}

// --- the finding that motivated the field, pinned as a fact ----------------
// If this ever drops to zero, the second proxy term has stopped earning its
// keep and D3.2 should be revisited rather than the number quietly ignored.
if (zeroConsumesAndDeclared > 0) {
  ok(
    `${zeroConsumesAndDeclared} skill(s) declare reads_workspace AND consumes: [] — ` +
      "the population the proxy would otherwise estimate at zero",
  );
} else {
  fail(
    "no skill both reads the workspace and declares consumes: [] — the second proxy term " +
      "no longer has a population to serve; revisit ADR-015 D3.2 rather than ignoring this",
  );
}

// --- the specific case from the study --------------------------------------
{
  const p = join(SKILLS, "re", "reverse-engineering", "SKILL.md");
  const text = readFileSync(p, "utf-8");
  const meta = yaml.load(/^---\s*\n([\s\S]*?)\n---/.exec(text)![1]) as Record<string, unknown>;
  const consumes = Array.isArray(meta.consumes) ? meta.consumes.length : 0;
  if (meta.reads_workspace === true && consumes === 0) {
    ok("re/reverse-engineering — 30 % of the observed critical path — is now estimable rather than zero");
  } else {
    fail(
      "re/reverse-engineering must declare reads_workspace: it is the case that proved the " +
        "proxy needed a target term at all (55.5 min, consumes: [])",
    );
  }
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
