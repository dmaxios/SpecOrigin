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

function validate(doc: unknown, dir: string, name: string): number {
  const p = join(dir, `${name}.json`);
  writeFileSync(p, JSON.stringify(doc));
  try {
    execFileSync("npx", ["tsx", VALIDATOR, p, "--schema", "FitnessSpecs"], {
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

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
