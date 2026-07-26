#!/usr/bin/env node
/**
 * Pin the bootstrap-check signed-manifest doctrine.
 *
 * Per security assessment §2, the framework had no signed manifest of "as of
 * commit X, these files are the trusted bootstrap state." Without it, local
 * edits to schemas / SKILL.md frontmatter / configs could change semantics
 * silently between CI runs.
 *
 * This test verifies:
 *   1. `specorigin/bootstrap.lock.json` exists, is schema-shaped, and is
 *      consistent with the live working tree (i.e. CI runs `verify` and it
 *      passes — but this test asserts that fact independently so a missing
 *      CI wiring doesn't go unnoticed).
 *   2. The orchestrator's Project-data bootstrap step 1 cites the
 *      verify invocation and the refusal doctrine.
 *   3. End-to-end: tampering one entry breaks `verify` (proves the lock is
 *      load-bearing, not decorative).
 */
import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const LOCK_PATH = join(REPO_ROOT, "specorigin", "bootstrap.lock.json");
const SCRIPT_PATH = join(REPO_ROOT, "specorigin", "scripts", "bootstrap-check.ts");

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nbootstrap-check signed-manifest doctrine pinning\n");

// ----------------------------------------------------------------------
// 1. Lock file present and schema-shaped.
// ----------------------------------------------------------------------

interface BootstrapLock {
  schema_version: string;
  computed_at: string;
  framework_root_hash: string;
  entries: Array<{ path: string; sha256: string; scope: string }>;
}

let lock: BootstrapLock;
try {
  lock = JSON.parse(readFileSync(LOCK_PATH, "utf-8"));
  ok("specorigin/bootstrap.lock.json present");
} catch (err) {
  fail(`specorigin/bootstrap.lock.json missing or unreadable: ${(err as Error).message}`);
  process.exit(1);
}

assertEq(lock.schema_version, "1", "bootstrap.lock.json schema_version is '1'");
assertTrue(/^[0-9a-f]{64}$/.test(lock.framework_root_hash), "framework_root_hash is 64 hex chars");
assertTrue(Array.isArray(lock.entries) && lock.entries.length > 0, "lock has at least one entry");

// Spot-check scope coverage.
const scopes = new Set(lock.entries.map(e => e.scope));
for (const required of ["schema", "skill", "profile", "config", "orchestrator", "script"]) {
  if (scopes.has(required)) {
    ok(`lock covers scope '${required}'`);
  } else {
    fail(`lock does not cover scope '${required}'`);
  }
}

// ----------------------------------------------------------------------
// 2. Live verify against the working tree passes — the lock is in sync.
// ----------------------------------------------------------------------

try {
  execSync(`npx tsx ${SCRIPT_PATH} verify`, { cwd: REPO_ROOT, stdio: "pipe" });
  ok("bootstrap-check verify passes against current working tree");
} catch {
  fail("bootstrap-check verify FAILED against current tree — run `npm run bootstrap-check:compute` and commit");
}

// ----------------------------------------------------------------------
// 3. Orchestrator step 1 cites bootstrap-check + refusal doctrine.
// ----------------------------------------------------------------------

const meta = readFileSync(join(REPO_ROOT, "specorigin", "orchestrator", "orchestrator.md"), "utf-8");
for (const token of [
  "bootstrap-check.ts verify",
  "bootstrap.lock.json",
  "REFUSE to dispatch",
]) {
  if (meta.includes(token)) {
    ok(`orchestrator.md cites '${token}'`);
  } else {
    fail(`orchestrator.md does not cite '${token}'`);
  }
}

// ----------------------------------------------------------------------
// 4. End-to-end tamper detection: copy the lock to a temp file, tamper
//    one entry, run verify against that file (via env override), assert
//    exit != 0. To keep this hermetic we copy the script-rooted lock and
//    temporarily move the real one aside.
// ----------------------------------------------------------------------

const tmp = mkdtempSync(join(tmpdir(), "bootstrap-tamper-"));
const tamperedLockPath = LOCK_PATH; // we overwrite & restore
const backupPath = join(tmp, "bootstrap.lock.json.backup");

try {
  copyFileSync(tamperedLockPath, backupPath);

  // Flip the framework_root_hash to a clearly-wrong value.
  const tampered = { ...lock, framework_root_hash: "f".repeat(64) };
  writeFileSync(tamperedLockPath, JSON.stringify(tampered, null, 2) + "\n");

  let verifyExit = 0;
  try {
    execSync(`npx tsx ${SCRIPT_PATH} verify`, { cwd: REPO_ROOT, stdio: "pipe" });
  } catch (err) {
    verifyExit = (err as { status?: number }).status ?? 1;
  }
  if (verifyExit !== 0) {
    ok("verify rejects a lock with a tampered framework_root_hash");
  } else {
    fail("verify FAILED TO DETECT a tampered framework_root_hash — manifest is decorative");
  }
} finally {
  // Always restore — even on failure — so we don't leave the repo's
  // bootstrap lock corrupted for subsequent test runs / commits.
  copyFileSync(backupPath, tamperedLockPath);
  rmSync(tmp, { recursive: true, force: true });
}

function assertEq<T>(actual: T, expected: T, msg: string): void {
  if (actual === expected) ok(msg);
  else fail(`${msg}\n      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}
function assertTrue(cond: boolean, msg: string): void {
  if (cond) ok(msg);
  else fail(msg);
}

// --------------------------------------------------------------------------
// Coverage: every config .yaml is inside the tamper-evidence envelope.
//
// The lock globbed `configs/*.yaml` non-recursively, so
// configs/sec/artifact-gates.yaml — the rule table deciding which security gates are
// `block` vs `warn` — was never hashed. Downgrading a gate tripped no drift check.
// Found by the framework's own run against itself (20260725-200734) and verified: 0
// occurrences in the lock. A glob that silently under-collects is the same defect
// class as the empty tier-2 cache boundaries; both passed every gate by producing
// less rather than by producing something wrong.
// --------------------------------------------------------------------------
{
  const lockPaths = new Set(
    (JSON.parse(readFileSync(join(REPO_ROOT, "specorigin", "bootstrap.lock.json"), "utf-8"))
      .entries as { path: string }[]).map(e => e.path),
  );
  const onDisk = execSync("find specorigin/configs -name '*.yaml'", { cwd: REPO_ROOT, encoding: "utf-8" })
    .trim().split("\n").filter(Boolean).sort();
  const missing = onDisk.filter(p => !lockPaths.has(p));
  assertTrue(
    onDisk.length > 0 && missing.length === 0,
    missing.length === 0
      ? `every config yaml is hashed (${onDisk.length} file(s), incl. nested)`
      : `config yaml OUTSIDE the tamper-evidence envelope: ${missing.join(", ")} — the glob under-collects`,
  );
  assertTrue(
    lockPaths.has("specorigin/configs/sec/artifact-gates.yaml"),
    "the security-gate rule table specifically is hashed (regression guard)",
  );

  // FF-0043 (share of security-relevant files inside the lock's coverage) also names the
  // shared-block glob at bootstrap-check.ts:111 (`*.md`, non-recursive). templates/ is
  // flat today so coverage is complete — but unasserted, which is the same fragility the
  // configs glob had before it broke.
  const sharedFiles = execSync("find specorigin/templates -name '*.md'", { cwd: REPO_ROOT, encoding: "utf-8" })
    .trim().split("\n").filter(Boolean).sort();
  const unhashedShared = sharedFiles.filter(p => !lockPaths.has(p));
  assertTrue(
    sharedFiles.length > 0 && unhashedShared.length === 0,
    unhashedShared.length === 0
      ? `every shared block is hashed (${sharedFiles.length}, incl. any nested)`
      : `shared block outside the tamper-evidence envelope: ${unhashedShared.join(", ")}`,
  );
}

// --------------------------------------------------------------------------
// Coverage: the depth-coded skill glob pair covers every skill on disk.
//
// Five sites discover skills with the SAME hardcoded pair — `*/*/SKILL.md` plus
// `*/*/*/SKILL.md`: bootstrap-check (this lock), validate-schemas, produces-rubric,
// shared-blocks, subagent-caps. Both existing depths are covered today, so all five
// agree. A skill authored at any other depth would be skipped by ALL FIVE at once,
// silently — including the tamper-evidence lock, which would then attest a subset of
// the catalog while reporting success.
//
// Rather than duplicate a count in five places, pin the shared PRECONDITION here: no
// skill sits outside the globbed depths. This is the same defect class as the
// non-recursive configs glob above and the empty tier-2 cache boundaries (PR #28):
// each passed by collecting less, and nothing was asserting on completeness.
// --------------------------------------------------------------------------
{
  const skillFiles = execSync("find specorigin/skills -name SKILL.md", { cwd: REPO_ROOT, encoding: "utf-8" })
    .trim().split("\n").filter(Boolean).sort();
  // Depth = path segments below specorigin/skills/, excluding the filename.
  const depths = new Set(
    skillFiles.map(p => p.replace(/^specorigin\/skills\//, "").split("/").length - 1),
  );
  const unexpected = [...depths].filter(d => d !== 2 && d !== 3);
  assertTrue(
    unexpected.length === 0,
    unexpected.length === 0
      ? `every skill sits at a globbed depth (${skillFiles.length} skills at depths ${[...depths].sort().join(", ")})`
      : `skill(s) at unglobbed depth ${unexpected.join(", ")} — five discovery sites would skip them silently`,
  );

  const lockPaths = new Set(
    (JSON.parse(readFileSync(join(REPO_ROOT, "specorigin", "bootstrap.lock.json"), "utf-8"))
      .entries as { path: string }[]).map(e => e.path),
  );
  const unhashed = skillFiles.filter(p => !lockPaths.has(p));
  assertTrue(
    unhashed.length === 0,
    unhashed.length === 0
      ? `every SKILL.md on disk is hashed (${skillFiles.length})`
      : `SKILL.md outside the tamper-evidence envelope: ${unhashed.slice(0, 5).join(", ")}`,
  );
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
