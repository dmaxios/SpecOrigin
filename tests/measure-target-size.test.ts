#!/usr/bin/env node
/**
 * Target-size measurement (WP-E8).
 *
 * The load-bearing assertions are about EXCLUSIONS, not about the token count.
 * A size metric fails silently: swallow real source and every derived budget is
 * too small; count generated output and every estimate is inflated. Neither
 * shows up as an error — only as budgets that are quietly wrong.
 *
 * On this repo specifically the trap is sharp: the emitted `.claude/` and
 * `.github/` trees are 39 % of tracked bytes and are literal duplicates of the
 * `specorigin/` sources they are built from. Counting them would size the job at
 * roughly twice the work that exists.
 */
import { measureTargetSize } from "../specorigin/scripts/measure-target-size.js";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import yaml from "js-yaml";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const failures: string[] = [];
function fail(m: string): void {
  failures.push(m);
  process.stderr.write(`  ✗ ${m}\n`);
}
function ok(m: string): void {
  process.stderr.write(`  ✓ ${m}\n`);
}
function assertEq<T>(actual: T, expected: T, label: string): void {
  if (actual === expected) ok(label);
  else fail(`${label} — expected ${String(expected)}, got ${String(actual)}`);
}

process.stderr.write("\ntarget-size measurement (WP-E8)\n");

// --- 1. This repo: the generated trees must be excluded ---------------------
const self = measureTargetSize(REPO_ROOT);

assertEq(self.in_scope_files < self.tracked_files, true, "in-scope is a strict subset of tracked");
assertEq(self.estimated_tokens > 0, true, "produces a non-zero token estimate");
assertEq(BANDS_CONTAIN(self.band), true, `band is one of the declared bands (got ${self.band})`);

const genRule = self.excluded.find(e => e.reason.startsWith("generated runtime surfaces"));
if (!genRule) {
  fail("emitted .claude/.github trees were NOT excluded — every estimate would be ~2x too large");
} else if (genRule.files < 100) {
  fail(`only ${genRule.files} generated files excluded; expected the full emitted tree (~360)`);
} else {
  ok(`generated runtime surfaces excluded (${genRule.files} files, ${genRule.bytes} bytes)`);
}

// Every exclusion must be reported. A silent one is indistinguishable from a bug.
const excludedBytes = self.excluded.reduce((n, e) => n + e.bytes, 0);
assertEq(
  self.tracked_bytes - self.in_scope_bytes,
  excludedBytes,
  "every excluded byte is accounted for by a reported rule",
);

// --- 2. Synthetic target: exclusions and banding, controlled ----------------
const tmp = mkdtempSync(join(tmpdir(), "target-size-"));
try {
  spawnSync("git", ["-C", tmp, "init", "-q"], { encoding: "utf-8" });
  spawnSync("git", ["-C", tmp, "config", "user.email", "t@t"], { encoding: "utf-8" });
  spawnSync("git", ["-C", tmp, "config", "user.name", "t"], { encoding: "utf-8" });

  writeFileSync(join(tmp, "src.ts"), "x".repeat(40_000));      // in scope
  mkdirSync(join(tmp, "dist"), { recursive: true });
  writeFileSync(join(tmp, "dist", "out.js"), "y".repeat(400_000)); // excluded: build output
  writeFileSync(join(tmp, "package-lock.json"), "z".repeat(80_000)); // excluded: lockfile
  writeFileSync(join(tmp, "logo.png"), "b".repeat(200_000));    // excluded: binary
  spawnSync("git", ["-C", tmp, "add", "-A"], { encoding: "utf-8" });
  spawnSync("git", ["-C", tmp, "commit", "-qm", "t"], { encoding: "utf-8" });

  const r = measureTargetSize(tmp);
  assertEq(r.in_scope_files, 1, "only the source file is in scope");
  assertEq(r.in_scope_bytes, 40_000, "in-scope bytes exclude build output, lockfile and binary");
  assertEq(r.estimated_tokens, 10_000, "token estimate is in-scope bytes / 4");
  assertEq(r.band, "XS", "10k tokens lands in band XS");

  // 84 % of bytes excluded — the metric must say so rather than quietly proceed.
  assertEq(r.notes.length > 0, true, "warns when most tracked bytes were excluded");

  const reasons = r.excluded.map(e => e.reason);
  for (const kind of ["build output", "lockfile", "binary or media"]) {
    assertEq(reasons.some(x => x.includes(kind)), true, `reports the '${kind}' exclusion`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

function BANDS_CONTAIN(b: string): boolean {
  // Read the declared bands rather than duplicating them: the policy lives in
  // specorigin.yaml (WP-E8), and a test that hardcodes it would keep passing
  // after the config changed.
  const cfg = yaml.load(
    readFileSync(join(REPO_ROOT, "specorigin", "configs", "specorigin.yaml"), "utf-8"),
  ) as { sizing?: { bands?: Record<string, unknown> } };
  return Object.keys(cfg.sizing?.bands ?? {}).includes(b);
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) process.exit(1);
