#!/usr/bin/env node
/**
 * Pin WP-R3: a blocking condition must be detectable, enforced structurally.
 *
 * The framework's analysis of itself emitted 93 fitness functions, of which **11 declare
 * `severity: block` with `method_status: absent`** — eleven conditions that should stop a
 * run and that nothing can observe. A further 10 are `block` + `pending`. Every gate
 * passed, because nothing validated the artifact: the twelve pre-existing schemas all
 * cover framework machinery, and no scope artifact had one.
 *
 * `FitnessSpecs.schema.yaml` makes the rule a schema constraint rather than a sentence in
 * a skill body, and `validate-artifact.ts` is the step that applies it.
 *
 * The third assertion below is the one that matters. A schema that rejects
 * `method_status: absent` but accepts the field being OMITTED would just relocate the
 * escape hatch — which is precisely the mistake the security gate made by treating
 * "no applicable rule" as a pass (WP-R2). Absence must not be the way out.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const VALIDATOR = join(REPO_ROOT, "specorigin", "scripts", "validate-artifact.ts");
const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }

function validate(doc: unknown, dir: string, name: string, schema = "FitnessSpecs"): number {
  const p = join(dir, `${name}.json`);
  writeFileSync(p, JSON.stringify(doc));
  try {
    execFileSync("npx", ["tsx", VALIDATOR, p, "--schema", schema], {
      cwd: REPO_ROOT, stdio: "pipe",
    });
    return 0;
  } catch (e) {
    return (e as { status?: number }).status ?? 1;
  }
}

process.stderr.write("\nWP-R3: blocking conditions must be detectable\n");

const tmp = mkdtempSync(join(tmpdir(), "wp-r3-"));
try {
  const fn = (extra: Record<string, unknown>) => ({
    fitness_functions: [
      { id: "FF-0001", measurable: "p99 screen load", threshold: "<= 2000ms", ...extra },
    ],
  });

  if (validate(fn({ severity: "block", method_status: "wired" }), tmp, "wired") === 0) {
    ok("block + wired is valid (a detectable blocking condition)");
  } else {
    fail("block + wired was rejected — the constraint is too strict");
  }

  if (validate(fn({ severity: "block", method_status: "pending" }), tmp, "pending") === 0) {
    ok("block + pending is valid (instrument exists; wiring is tracked work)");
  } else {
    fail("block + pending was rejected — pending is deliberately permitted");
  }

  if (validate(fn({ severity: "block", method_status: "absent" }), tmp, "absent") === 1) {
    ok("block + absent is REJECTED (a gate nothing can observe is not a gate)");
  } else {
    fail("block + absent passed — the constraint does not bind");
  }

  // The escape hatch. Omitting the field must not be a way past the rule.
  if (validate(fn({ severity: "block" }), tmp, "omitted") === 1) {
    ok("block with method_status OMITTED is REJECTED (absence is not an escape hatch)");
  } else {
    fail("block with no method_status passed — absence relocates the hole rather than closing it");
  }

  // `manual` is a real method, not a placeholder. The framework's provenance rule
  // (FF-0073) is deliberately block-severity human review — the earlier binary
  // wired/pending/absent could not express that without misrepresenting it as absent.
  if (validate(fn({ severity: "block", method_status: "manual", method_ref: "per-release review, ADR-001 §Provenance" }), tmp, "manual-ok") === 0) {
    ok("block + manual + method_ref is valid (a manual gate still stops a release)");
  } else {
    fail("block + manual was rejected — some properties are not automatable");
  }

  // …but naming who reviews and when is what stops `manual` becoming the new hiding place.
  if (validate(fn({ severity: "block", method_status: "manual" }), tmp, "manual-bare") === 1) {
    ok("block + manual WITHOUT method_ref is REJECTED (manual is not a hiding place)");
  } else {
    fail("bare `manual` passed — it would absorb everything inconvenient to check");
  }

  // Lower severities are unconstrained: a warn-level measurable with no method is an
  // honest statement of an unmeasured concern, not a false claim of enforcement.
  if (validate(fn({ severity: "warn", method_status: "absent" }), tmp, "warn-absent") === 0) {
    ok("warn + absent is valid (an unmeasured concern, honestly labelled)");
  } else {
    fail("warn + absent was rejected — the constraint should bind only at block severity");
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// The other scope-artifact schemas. Each encodes a hard fail its skill already mandates,
// so the assertion that matters is that the constraint CAN fail — a schema which only
// ever passes is shape documentation wearing a validator's costume.
// ---------------------------------------------------------------------------
const tmp2 = mkdtempSync(join(tmpdir(), "wp-r3-scope-"));
try {
  // RequirementsSet — provenance is the scope's claim to be extraction, not generation.
  const req = (extra: Record<string, unknown>) => ({
    requirements: [{ id: "RE-0001", text: "The system shall do a thing", kind: "functional", ...extra }],
  });
  if (validate(req({ source_ref: { path: "docs/x.md", locator: "L1-2" } }), tmp2, "req-ok", "RequirementsSet") === 0) {
    ok("RequirementsSet: a cited requirement is valid");
  } else fail("RequirementsSet rejected a properly cited requirement");

  if (validate(req({}), tmp2, "req-nosrc", "RequirementsSet") === 1) {
    ok("RequirementsSet: a requirement with NO source_ref is rejected (extraction vs generation)");
  } else fail("RequirementsSet accepted an uncited requirement — the anti-hallucination property is unenforced");

  if (validate(req({ source_ref: { locator: "L1" } }), tmp2, "req-nopath", "RequirementsSet") === 1) {
    ok("RequirementsSet: source_ref without a path is rejected (a locator into nothing)");
  } else fail("RequirementsSet accepted a source_ref with no path");

  // ContextArchitecture — an unstated eviction policy means "whatever falls off the end".
  const surf = (extra: Record<string, unknown>) => ({
    context_surfaces: [{ id: "CS-01", budget: { resident_cap_tokens: 1000 }, separation: "by_construction", ...extra }],
  });
  if (validate(surf({ eviction: { policy: "never-evict-fail-loudly" } }), tmp2, "ctx-ok", "ContextArchitecture") === 0) {
    ok("ContextArchitecture: a surface with an eviction policy is valid");
  } else fail("ContextArchitecture rejected a surface with a stated policy");

  if (validate(surf({}), tmp2, "ctx-noevict", "ContextArchitecture") === 1) {
    ok("ContextArchitecture: a surface with NO eviction policy is rejected");
  } else fail("ContextArchitecture accepted an unbudgeted-at-the-limit surface");

  // ADR-arch-006 retargeted. It proposed realising untrusted-content delimiting
  // assembler-side; the same run's adversarial pass established there is no assembler.
  // The declaration therefore lives in the artifact and is checked at the boundary that
  // does exist — a smaller change than the ADR proposed, and one that can actually run.
  const noSeparation = {
    context_surfaces: [{ id: "CS-01", budget: { resident_cap_tokens: 1000 }, eviction: { policy: "never-evict" } }],
  };
  if (validate(noSeparation, tmp2, "ctx-nosep", "ContextArchitecture") === 1) {
    ok("ContextArchitecture: a surface with no declared separation is rejected (the control the threat model rests on)");
  } else {
    fail("ContextArchitecture accepted a surface leaving the instruction/data boundary unstated");
  }

  // EvalDesign — a threshold VALUE needs its n; a PENDING threshold is the honest shape.
  const met = (threshold: unknown, corpus: unknown) => ({
    metrics: [{ id: "MET-1", checker: { type: "deterministic" }, threshold, corpus }],
  });
  if (validate(met({ value: 1.0 }, { n: 170 }), tmp2, "eval-ok", "EvalDesign") === 0) {
    ok("EvalDesign: a threshold value with its sample is valid");
  } else fail("EvalDesign rejected a calibrated threshold");

  if (validate(met({ value: 0.9 }, { n_intended: 25 }), tmp2, "eval-non", "EvalDesign") === 1) {
    ok("EvalDesign: a threshold VALUE with no n is rejected (the bogus-gate shape)");
  } else fail("EvalDesign accepted a threshold with no sample size");

  // The case the first draft of this schema got wrong: declining to state a number is
  // the behaviour the rule exists to produce, and must not be punished.
  if (validate(met({ value: null, status: "PENDING" }, { n_intended: 25 }), tmp2, "eval-pending", "EvalDesign") === 0) {
    ok("EvalDesign: a PENDING threshold with no n is valid (honest absence, not a gap)");
  } else {
    fail("EvalDesign rejected a PENDING threshold — that punishes the honest shape and rewards inventing a figure");
  }
} finally {
  rmSync(tmp2, { recursive: true, force: true });
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
