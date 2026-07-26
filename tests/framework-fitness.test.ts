#!/usr/bin/env node
/**
 * Executable architecture fitness functions (WP-R3).
 *
 * The framework's analysis of itself found 11 `severity: block` fitness functions with no
 * measurement method — eleven conditions declared able to stop a run that nothing could
 * observe. This file wires the ones that are genuinely checkable. Each test names its
 * FF id so the artifact and the check stay traceable to each other.
 *
 * Deliberately NOT here: FF-0051 (no automatic max_operations increase), FF-0074 (zero
 * enforced eval gates), FF-0087 (integration inputs read-only). Those are runtime or
 * semantic properties, and a static proxy would pass while the property was violated —
 * which is the defect this work package exists to remove. They are downgraded to `warn`
 * with the reason recorded, not faked at `block`.
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }
/** Line count matching `wc -l` semantics: a trailing newline terminates the last line,
 * it does not begin a new one. Getting this wrong reports every file as one line over,
 * which is how this check first failed — on itself rather than on an artifact. */
const lines = (p: string): number => {
  const parts = readFileSync(p, "utf-8").split("\n");
  if (parts.length > 0 && parts[parts.length - 1] === "") parts.pop();
  return parts.length;
};

process.stderr.write("\nWP-R3: executable fitness functions\n");

// ---------------------------------------------------------------------------
// FF-0015 / FF-0016 — prompt size caps.
//
// Both caps are described as CI-enforced in two places and were enforced by nothing
// (finding C3). The only real size gate was the aggregate tier-1 byte budget, which does
// not bind any individual file. `dev/plan` currently sits at exactly 200/200 — the kind
// of coincidence that stops being one once something checks.
// ---------------------------------------------------------------------------
const orchestrator = join(REPO_ROOT, "specorigin", "orchestrator", "orchestrator.md");
const orchLines = lines(orchestrator);
if (orchLines <= 400) ok(`FF-0015 orchestrator.md ${orchLines}/400 lines`);
else fail(`FF-0015 orchestrator.md is ${orchLines} lines, cap 400 — split it rather than raising the cap`);

const skillsRoot = join(REPO_ROOT, "specorigin", "skills");
let plannerViolations = 0;
for (const scope of readdirSync(skillsRoot)) {
  const p = join(skillsRoot, scope, "plan", "SKILL.md");
  if (!existsSync(p)) continue;
  const n = lines(p);
  if (n > 200) {
    fail(`FF-0016 ${scope}/plan is ${n} lines, cap 200 — the escape valve is splitting the planner, not raising the cap`);
    plannerViolations++;
  }
}
if (plannerViolations === 0) ok("FF-0016 every planning skill within its 200-line cap");

// ---------------------------------------------------------------------------
// FF-0064 — local verification chain vs merge gate parity.
//
// Measured at authoring time: 15 of 37 `npm run ci` steps never ran in the merge gate,
// including five doctrine tests added the same week. Every "checks pass" badge on a PR
// covered 59% of the chain the author ran locally — a green gate that was quietly
// narrower than the thing it stood for.
// ---------------------------------------------------------------------------
const pkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf-8")) as {
  scripts: Record<string, string>;
};
const chain = pkg.scripts.ci.split("&&").map(s => s.trim().replace(/^npm run /, "")).filter(Boolean);
const workflow = readFileSync(join(REPO_ROOT, ".github", "workflows", "ci.yaml"), "utf-8");
const invoked = new Set([...workflow.matchAll(/npm run ([a-z0-9:_-]+)/g)].map(m => m[1]));
const runsWholeChain = invoked.has("ci");
const missing = runsWholeChain ? [] : chain.filter(s => !invoked.has(s));
if (missing.length === 0) {
  ok(`FF-0064 merge gate covers all ${chain.length} local chain step(s)`);
} else {
  fail(
    `FF-0064 ${missing.length} of ${chain.length} local chain steps never run in the merge gate: ` +
      `${missing.join(", ")} — a green badge would attest less than it appears to`,
  );
}

// ---------------------------------------------------------------------------
// FF-0080 — WORM audit placement (ADR-010 D2).
//
// `audit/` sits OUTSIDE `state/` deliberately: it is evidence, and must never inherit
// state's safe-to-wipe semantics. The append-only half is not statically checkable; the
// placement half is, and it is the half a refactor breaks by accident.
// ---------------------------------------------------------------------------
const anchor = join(REPO_ROOT, ".specorigin");
if (existsSync(anchor)) {
  const stateDir = join(anchor, "state");
  const strays: string[] = [];
  const walk = (d: string): void => {
    if (!existsSync(d)) return;
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (!statSync(p).isDirectory()) continue;
      if (name === "audit") strays.push(p);
      else walk(p);
    }
  };
  walk(stateDir);
  if (strays.length === 0) ok("FF-0080 no audit/ directory nested under state/ (evidence keeps its own root)");
  else fail(`FF-0080 audit/ found under state/: ${strays.join(", ")} — evidence would inherit wipe semantics`);
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
