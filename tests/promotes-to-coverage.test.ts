#!/usr/bin/env node
/**
 * Pin WP-R8: a skill that produces an artifact either declares where its accepted form
 * lives, or appears here with a reason.
 *
 * The distribution was unsystematic before the backfill — `pm/` had zero across 15 skills
 * (charter, risk register and schedule are current truth by definition) and only 1 of 22
 * `render-*` skills carried the field, though rendered diagrams and documents are the most
 * obviously docs-tree-shaped artifacts in the framework. Two explanations were floated and
 * the data refuted both: it was not semantic (a "current truth vs intermediate" reading
 * fits `re/` and fails everywhere else) and not chronological (24 of 50 v1 skills carried
 * it). Promotions simply tripped, one skill at a time, with no way to see the shape.
 *
 * The rule: `promotes_to` iff the canonical artifact is CURRENT TRUTH — something a
 * reader consults later — and not an INTERMEDIATE. The exclusions below are the
 * intermediates, each with the reason it is one. A category with no reason is how the
 * original gap formed.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SKILLS = join(REPO_ROOT, "specorigin", "skills");
const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }

/** Every exclusion carries its reason. Adding a skill here is a decision someone has to
 * write down, which is the property the original distribution lacked. */
const EXCLUSIONS: { match: (name: string) => boolean; reason: string }[] = [
  {
    match: n => n.endsWith("/plan"),
    reason: "planner output is an action list for the conductor, not documentation",
  },
  {
    match: n => n.startsWith("integration/"),
    reason:
      "integration manifests are audit records of external side effects, not documentation " +
      "of the system; the ledger is their durable home",
  },
  {
    match: n => /\/emit-/.test(n),
    reason:
      "bridge emissions produce a brief plus a manifest; the emitted code is " +
      "downstream-derived and reaches the workspace through governed integration, never " +
      "the docs tree",
  },
  {
    match: n => n.endsWith("/governance-check"),
    reason: "a pass/fail verdict recomputed every run — a reading, not a record",
  },
  {
    match: n => n.endsWith("/clarification-handler"),
    reason: "a changelog of a refinement step; the refined artifact is what gets promoted",
  },
  {
    match: n =>
      [
        "re/validate-requirements",
        "re/groundedness-check",
        "re/quality-scorer",
        "re/intake-triage",
        "sec/policy-check",
        "qa/coverage-analysis",
      ].includes(n),
    reason: "defect lists, coverage reports and scores are readings of another artifact",
  },
  {
    match: n => ["sec/sast-wrapper", "sec/sca-wrapper", "sec/secret-scan"].includes(n),
    reason: "point-in-time scan findings; the durable record is the fix, not the scan",
  },
  {
    match: n => n === "dev/scaffold-project",
    reason: "a manifest of files written into the workspace, not a document about it",
  },
  {
    match: n => n === "re/change-request",
    reason:
      "a previewed delta pending acceptance. Promoting it would create a second, competing " +
      "requirements set; the accepted result becomes current truth through the requirements " +
      "artifact itself",
  },
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name === "SKILL.md") out.push(p);
  }
  return out;
}

process.stderr.write("\nWP-R8: promotion destination declared or excluded with a reason\n");

const undeclared: string[] = [];
let declared = 0;
let excluded = 0;

for (const p of walk(SKILLS)) {
  const text = readFileSync(p, "utf-8");
  const fm = /^---\s*\n([\s\S]*?)\n---/.exec(text);
  const meta = (fm ? (yaml.load(fm[1]) as Record<string, unknown>) : {}) ?? {};
  const name = String(meta.name ?? p);
  if (!Array.isArray(meta.produces) || meta.produces.length === 0) continue;

  if (typeof meta.promotes_to === "string" && meta.promotes_to.length > 0) {
    declared++;
  } else if (EXCLUSIONS.some(e => e.match(name))) {
    excluded++;
  } else {
    undeclared.push(name);
  }
}

if (undeclared.length === 0) {
  ok(`every producing skill declares promotes_to or is a recorded intermediate (${declared} declared, ${excluded} excluded)`);
} else {
  fail(
    `${undeclared.length} producing skill(s) neither declare promotes_to nor appear in the ` +
      `exclusion list: ${undeclared.join(", ")} — a promotion will trip on these, one at a time`,
  );
}

// Guard the guard: an exclusion list that swallowed everything would satisfy the check
// above while restoring the original problem.
if (declared > excluded) {
  ok(`declarations outnumber exclusions (${declared} vs ${excluded}) — the list is not absorbing the catalog`);
} else {
  fail(`only ${declared} skills declare promotes_to against ${excluded} exclusions — the exclusion list has become the default`);
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
