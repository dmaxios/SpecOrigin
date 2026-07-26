#!/usr/bin/env node
/**
 * Per-artifact security-gate doctrine + behavior pinning.
 *
 * Closes the §3.6-deferred gap from the 2026-05-13 security assessment by
 * verifying:
 *
 *   1. The ArtifactGatesConfig schema exists with the right shape.
 *   2. The rule table at configs/sec/artifact-gates.yaml is schema-valid
 *      and declares at least one block-severity gate per check-type the
 *      framework supports.
 *   3. SkillFrontmatter declares the optional `security_gates:` field.
 *   4. The orchestrator §Inline gates section cites the runner and
 *      the rule-table path.
 *   5. End-to-end: synthetic artifacts trigger the right gate outcomes
 *      across all four check-types (jsonpath-required, jsonpath-forbidden,
 *      text-required, text-forbidden).
 *   6. The rule table contains a no-inline-secrets gate (a baseline gate
 *      every framework should ship).
 *
 * Per security assessment §3.6: moves prompt-procedural per-artifact
 * security rules to declarative rule-table-driven runtime invariants.
 */
import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { minimatch } from "minimatch";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const RUNNER = join(REPO_ROOT, "specorigin", "scripts", "per-artifact-security-gate.ts");
const GATES_CONFIG = join(REPO_ROOT, "specorigin", "configs", "sec", "artifact-gates.yaml");
const GATES_SCHEMA = join(REPO_ROOT, "specorigin", "schemas", "ArtifactGatesConfig.schema.yaml");
const SKILL_SCHEMA = join(REPO_ROOT, "specorigin", "schemas", "SkillFrontmatter.schema.yaml");
const META = join(REPO_ROOT, "specorigin", "orchestrator", "orchestrator.md");

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nper-artifact security-gate doctrine + behavior\n");

// ----------------------------------------------------------------------
// 1. Gates schema exists and is well-shaped.
// ----------------------------------------------------------------------

interface GatesSchemaDoc {
  properties?: { gates?: { type?: string; items?: { required?: string[] } } };
}
const gatesSchema = yaml.load(readFileSync(GATES_SCHEMA, "utf-8")) as GatesSchemaDoc;
if (gatesSchema.properties?.gates?.type !== "array") {
  fail("ArtifactGatesConfig.schema.yaml: gates is not an array property");
} else {
  ok("ArtifactGatesConfig.schema.yaml declares gates: array");
}
const itemReq = new Set(gatesSchema.properties?.gates?.items?.required ?? []);
for (const r of ["gate_id", "description", "severity", "applies_to", "check_type", "spec", "rationale"]) {
  if (itemReq.has(r)) ok(`gates item requires '${r}'`);
  else fail(`gates item missing required field '${r}'`);
}

// ----------------------------------------------------------------------
// 2. Rule table is well-formed and covers the four check-types.
// ----------------------------------------------------------------------

interface Gate {
  gate_id: string;
  description: string;
  severity: "block" | "warn";
  applies_to: string[];
  check_type: string;
  spec: { jsonpaths?: string[]; substrings?: string[] };
  rationale: string;
}
interface GatesConfig { version: string; gates: Gate[] }
const cfg = yaml.load(readFileSync(GATES_CONFIG, "utf-8")) as GatesConfig;
if (cfg.version !== "1") fail(`artifact-gates.yaml: version ${cfg.version} ≠ '1'`);
else ok("artifact-gates.yaml: version '1'");
if (!Array.isArray(cfg.gates) || cfg.gates.length === 0) {
  fail("artifact-gates.yaml: gates[] empty");
} else {
  ok(`artifact-gates.yaml declares ${cfg.gates.length} gate(s)`);
}

const checkTypesPresent = new Set(cfg.gates.map(g => g.check_type));
for (const t of ["jsonpath-required", "text-forbidden"]) {
  if (checkTypesPresent.has(t)) ok(`rule table covers check_type '${t}'`);
  else fail(`rule table missing check_type '${t}' — required baseline coverage`);
}

const hasInlineSecretsGate = cfg.gates.some(g =>
  /no.inline.secrets/i.test(g.gate_id) || g.spec.substrings?.some(s => s.startsWith("ghp_") || s.startsWith("AKIA")),
);
if (hasInlineSecretsGate) ok("rule table contains a no-inline-secrets gate (baseline)");
else fail("rule table lacks a no-inline-secrets gate — every framework needs this baseline");

const everyGateIdFormatOk = cfg.gates.every(g => /^SG-[A-Z0-9-]+$/.test(g.gate_id));
if (everyGateIdFormatOk) ok("every gate_id matches the SG-<UPPER-KEBAB> pattern");
else fail("at least one gate_id violates the SG-<UPPER-KEBAB> pattern");

// ----------------------------------------------------------------------
// 3. SkillFrontmatter declares security_gates: optional.
// ----------------------------------------------------------------------

interface SkillSchemaDoc {
  properties?: { security_gates?: { type?: string; items?: { type?: string; pattern?: string } } };
}
const skillSchema = yaml.load(readFileSync(SKILL_SCHEMA, "utf-8")) as SkillSchemaDoc;
const sg = skillSchema.properties?.security_gates;
if (!sg || sg.type !== "array" || sg.items?.type !== "string" || !sg.items.pattern?.includes("SG-")) {
  fail("SkillFrontmatter.schema.yaml: security_gates not declared correctly (array<string> with SG- pattern)");
} else {
  ok("SkillFrontmatter.schema.yaml declares security_gates: array<string> with SG- pattern");
}

// ----------------------------------------------------------------------
// 4. Orchestrator cites the runner and rule table.
// ----------------------------------------------------------------------

const meta = readFileSync(META, "utf-8");
for (const token of [
  "per-artifact-security-gate.ts",
  "artifact-gates.yaml",
  "block-severity gate failure",
  "security_gates",
]) {
  if (meta.includes(token)) ok(`orchestrator.md cites '${token}'`);
  else fail(`orchestrator.md does not cite '${token}'`);
}

// ----------------------------------------------------------------------
// 5. End-to-end: exercise each check-type with synthetic artifacts.
//
// Strategy: write a synthetic rule table in tmp covering all 4 check-types,
// emit synthetic artifacts that exercise each gate's pass + fail paths,
// run the runner with --rules pointing at the synthetic table.
// ----------------------------------------------------------------------

const tmp = mkdtempSync(join(tmpdir(), "artifact-gates-"));
try {
  const synthGates: GatesConfig = {
    version: "1",
    gates: [
      {
        gate_id: "SG-TEST-JSONPATH-REQ",
        description: "Test: jsonpath-required",
        severity: "block",
        applies_to: ["**/test-jpr.json"],
        check_type: "jsonpath-required",
        spec: { jsonpaths: ["required_field"] },
        rationale: "Test of jsonpath-required gate type",
      },
      {
        gate_id: "SG-TEST-JSONPATH-FORBID",
        description: "Test: jsonpath-forbidden",
        severity: "block",
        applies_to: ["**/test-jpf.json"],
        check_type: "jsonpath-forbidden",
        spec: { jsonpaths: ["forbidden_field"] },
        rationale: "Test of jsonpath-forbidden gate type",
      },
      {
        gate_id: "SG-TEST-TEXT-REQ",
        description: "Test: text-required",
        severity: "block",
        applies_to: ["**/test-tr.txt"],
        check_type: "text-required",
        spec: { substrings: ["MUST_APPEAR"] },
        rationale: "Test of text-required gate type",
      },
      {
        gate_id: "SG-TEST-TEXT-FORBID",
        description: "Test: text-forbidden",
        severity: "block",
        applies_to: ["**/test-tf.txt"],
        check_type: "text-forbidden",
        spec: { substrings: ["MUST_NOT_APPEAR"] },
        rationale: "Test of text-forbidden gate type",
      },
      {
        gate_id: "SG-TEST-FILTER",
        description: "Test: jsonpath with filter syntax",
        severity: "block",
        applies_to: ["**/test-filter.json"],
        check_type: "jsonpath-required",
        spec: { jsonpaths: ["items[?(@.flagged==true)].evidence"] },
        rationale: "Test of jsonpath filter syntax (used by SG-PII-AT-REST-ENCRYPTION)",
      },
    ],
  };
  const synthRulesPath = join(tmp, "synth-gates.yaml");
  writeFileSync(synthRulesPath, yaml.dump(synthGates));

  function runRunner(
    artifact: string,
    rulesPath: string = synthRulesPath,
    extra = "",
  ): { exit: number; out: string } {
    let exit = 0;
    let out = "";
    try {
      out = execSync(`npx tsx ${RUNNER} ${artifact} --rules ${rulesPath} ${extra}`.trim(), {
        cwd: REPO_ROOT, encoding: "utf-8",
      });
    } catch (err) {
      const e = err as { status?: number; stdout?: string };
      exit = e.status ?? 1;
      out = (e.stdout ?? "").toString();
    }
    return { exit, out };
  }

  // jsonpath-required: pass and fail.
  writeFileSync(join(tmp, "test-jpr.json"), JSON.stringify({ required_field: "present" }));
  const jprPass = runRunner(join(tmp, "test-jpr.json"));
  if (jprPass.exit === 0 && jprPass.out.includes("✓ SG-TEST-JSONPATH-REQ")) ok("jsonpath-required: pass case → exit 0");
  else fail(`jsonpath-required pass case failed: exit=${jprPass.exit}, out=${jprPass.out.slice(0, 200)}`);

  writeFileSync(join(tmp, "test-jpr.json"), JSON.stringify({ other_field: "x" }));
  const jprFail = runRunner(join(tmp, "test-jpr.json"));
  if (jprFail.exit === 1 && jprFail.out.includes("SG-TEST-JSONPATH-REQ")) ok("jsonpath-required: fail case → exit 1");
  else fail(`jsonpath-required fail case did not fire: exit=${jprFail.exit}`);

  // jsonpath-forbidden: pass and fail.
  writeFileSync(join(tmp, "test-jpf.json"), JSON.stringify({ other_field: "x" }));
  const jpfPass = runRunner(join(tmp, "test-jpf.json"));
  if (jpfPass.exit === 0) ok("jsonpath-forbidden: pass case → exit 0");
  else fail("jsonpath-forbidden pass case failed");

  writeFileSync(join(tmp, "test-jpf.json"), JSON.stringify({ forbidden_field: "present" }));
  const jpfFail = runRunner(join(tmp, "test-jpf.json"));
  if (jpfFail.exit === 1) ok("jsonpath-forbidden: fail case → exit 1");
  else fail("jsonpath-forbidden fail case did not fire");

  // text-required: pass and fail.
  writeFileSync(join(tmp, "test-tr.txt"), "This file MUST_APPEAR somewhere.\n");
  const trPass = runRunner(join(tmp, "test-tr.txt"));
  if (trPass.exit === 0) ok("text-required: pass case → exit 0");
  else fail("text-required pass case failed");

  writeFileSync(join(tmp, "test-tr.txt"), "no marker here\n");
  const trFail = runRunner(join(tmp, "test-tr.txt"));
  if (trFail.exit === 1) ok("text-required: fail case → exit 1");
  else fail("text-required fail case did not fire");

  // text-forbidden: pass and fail.
  writeFileSync(join(tmp, "test-tf.txt"), "no forbidden marker\n");
  const tfPass = runRunner(join(tmp, "test-tf.txt"));
  if (tfPass.exit === 0) ok("text-forbidden: pass case → exit 0");
  else fail("text-forbidden pass case failed");

  writeFileSync(join(tmp, "test-tf.txt"), "this file says MUST_NOT_APPEAR\n");
  const tfFail = runRunner(join(tmp, "test-tf.txt"));
  if (tfFail.exit === 1) ok("text-forbidden: fail case → exit 1");
  else fail("text-forbidden fail case did not fire");

  // Filter-syntax jsonpath (used by the PII-encryption gate).
  writeFileSync(join(tmp, "test-filter.json"), JSON.stringify({
    items: [
      { flagged: true, evidence: "good" },
      { flagged: false },
    ],
  }));
  const filterPass = runRunner(join(tmp, "test-filter.json"));
  if (filterPass.exit === 0) ok("jsonpath filter syntax: pass case → exit 0");
  else fail(`jsonpath filter syntax pass case failed: ${filterPass.out.slice(0, 200)}`);

  writeFileSync(join(tmp, "test-filter.json"), JSON.stringify({
    items: [
      { flagged: true /* no evidence */ },
      { flagged: false, evidence: "irrelevant" },
    ],
  }));
  const filterFail = runRunner(join(tmp, "test-filter.json"));
  if (filterFail.exit === 1) ok("jsonpath filter syntax: fail case (flagged item missing evidence) → exit 1");
  else fail("jsonpath filter syntax fail case did not fire");

  // 6. Smoke against the real rule table — exercise the SG-NO-INLINE-SECRETS gate.
  writeFileSync(join(tmp, "leaky.json"), JSON.stringify({ note: "test", token: "ghp_aaaabbbbccccddddeeeeffffgggghhhhiiii" }));
  const realFail = runRunner(join(tmp, "leaky.json"), GATES_CONFIG);
  if (realFail.exit === 1 && /SG-NO-INLINE-SECRETS/.test(realFail.out)) {
    ok("real rule table catches an inlined GitHub PAT (ghp_ prefix)");
  } else {
    fail(`real rule table missed the inline GitHub PAT: exit=${realFail.exit}, out=${realFail.out.slice(0, 300)}`);
  }

  // ------------------------------------------------------------------
  // WP-R2: absence of checking must not render as checking.
  //
  // The framework's own run executed this gate over a security artifact and printed
  // "✓ SG-NO-INLINE-SECRETS (block) — 1 gate(s) applied, 1 pass, 0 block", exit 0,
  // without examining a single claim the artifact made. The line was accurate and read
  // as coverage. A catch-all gate (applies_to "**/…") matches every artifact in the repo
  // and therefore says nothing about THIS artifact's class.
  // ------------------------------------------------------------------
  const catchAllOnly = {
    version: "1",
    gates: [
      {
        gate_id: "SG-SYNTH-CATCHALL",
        description: "catch-all, matches everything",
        severity: "block",
        applies_to: ["**/*.json"],
        check_type: "text-forbidden",
        spec: { substrings: ["nonexistent-marker-xyz"] },
        rationale: "fixture",
      },
    ],
  };
  const catchAllPath = join(tmp, "catchall-gates.yaml");
  writeFileSync(catchAllPath, yaml.dump(catchAllOnly));
  writeFileSync(join(tmp, "uncovered.json"), JSON.stringify({ anything: true }));

  const uncovered = runRunner(join(tmp, "uncovered.json"), catchAllPath);
  if (/NOT COVERED/.test(uncovered.out)) {
    ok("catch-all-only match reports NOT COVERED, not a clean pass");
  } else {
    fail(`catch-all-only match still reads as coverage: ${uncovered.out.slice(0, 220)}`);
  }

  const strict = runRunner(join(tmp, "uncovered.json"), catchAllPath, "--require-coverage");
  if (strict.exit === 1) ok("--require-coverage fails an artifact class no rule covers");
  else fail(`--require-coverage returned ${strict.exit}, expected 1`);

  // And the gate must still be able to FAIL on content — the property that makes a pass
  // mean anything. Without this assertion the two above could be satisfied by a runner
  // that never inspects anything.
  writeFileSync(join(tmp, "covered-bad.json"), JSON.stringify({ leaked: "nonexistent-marker-xyz" }));
  const canFail = runRunner(join(tmp, "covered-bad.json"), catchAllPath);
  if (canFail.exit === 1) ok("the gate can fail on content (a pass is therefore informative)");
  else fail(`gate did not fail on violating content: exit=${canFail.exit}`);


  // ------------------------------------------------------------------
  // Reachability: a rule that can never match is not a rule.
  //
  // SG-INTERFACE-AUTH-DECLARED is severity: block and NEVER FIRED. Its applies_to was
  // written run-relative ("arch/interface-contract/interfaces.json") while the runner
  // matches repo-relative paths (".specorigin/state/runs/<id>/arch/..."). Both
  // class-specific gates in the original table were unreachable, which is why the runner
  // only ever reported the catch-all secret scan — the coverage gap WP-R2 surfaced was
  // partly this, not merely missing rules.
  //
  // Constructing the probe path from the pattern's own tail is deliberate: the defect was
  // that patterns assumed the wrong path ROOT, so a probe carrying the real root is
  // exactly what detects it.
  // ------------------------------------------------------------------
  {
    const liveRules = yaml.load(readFileSync(join(REPO_ROOT, "specorigin", "configs", "sec", "artifact-gates.yaml"), "utf-8")) as {
      gates: { gate_id: string; applies_to: string[] }[];
    };
    const isCatchAll = (pattern: string): boolean => {
      const tail = pattern.replace(/^\*\*\//, "");
      return !tail.includes("/") && tail.startsWith("*");
    };
    let unreachable = 0;
    let classSpecific = 0;
    for (const g of liveRules.gates) {
      for (const pattern of g.applies_to) {
        if (isCatchAll(pattern)) continue;
        classSpecific++;
        const tail = pattern.replace(/^\*\*\//, "").replace(/\*/g, "x");
        const probe = `.specorigin/state/runs/20260101-000000-probe/${tail}`;
        if (!minimatch(probe, pattern, { dot: true })) {
          fail(`${g.gate_id}: pattern "${pattern}" cannot match a real run path (${probe})`);
          unreachable++;
        }
      }
    }
    if (classSpecific === 0) {
      fail("no class-specific gates in the rule table — every artifact would report NOT COVERED");
    } else if (unreachable === 0) {
      ok(`all ${classSpecific} class-specific gate pattern(s) can match a real run path`);
    }
  }

} finally {
  rmSync(tmp, { recursive: true, force: true });
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
