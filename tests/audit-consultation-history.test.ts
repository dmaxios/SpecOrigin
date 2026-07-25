#!/usr/bin/env node
/**
 * Cross-run consultation-graph aggregator smoke test.
 *
 * Closes the §1.3 partial in the security assessment: per-run capture
 * landed in RunLock; this test asserts the aggregation surface answers
 * the explicit assessment question ("in the last 30 days, when did
 * sec/planner timeout-default-to-warning?").
 *
 * Strategy: write 3 synthetic run.lock.json files into a temp runs/ dir,
 * point the script at it via a tmp project.yaml, run the script, parse
 * the Markdown output, assert (a) tallies are correct, (b) the
 * "Notable patterns" section flags sec/planner non-proceed verdicts
 * and any-planner timeouts.
 */
import { execSync } from "node:child_process";
import {
  mkdtempSync, mkdirSync, writeFileSync, rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SCRIPT_PATH = join(REPO_ROOT, "specorigin", "scripts", "audit-consultation-history.ts");

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nconsultation-graph cross-run aggregator\n");

function makeLock(runId: string, startedAt: string, plannerOutputs: object[]): object {
  return {
    schema_version: "1",
    run_id: runId,
    started_at: startedAt,
    finished_at: startedAt,
    meta_orchestrator_hash: "0".repeat(64),
    planner_outputs: plannerOutputs,
    approval: {
      approved_plan_hash: "b".repeat(64),
      approver: "test@example.com",
      approved_at: startedAt,
      action_count: 1,
    },
    artifacts: [
      { path: "x.json", sha256: "c".repeat(64), produced_by: "re/extract-requirements", kind: "spec" },
    ],
    root_hash: "d".repeat(64),
  };
}

const sandbox = mkdtempSync(join(tmpdir(), "audit-consult-"));
try {
  // Build a synthetic project tree the script can read via --root:
  //   <sandbox>/
  //     specorigin/configs/project.yaml  ← minimal config
  //     .specorigin/state/runs/<run-id>/run.lock.json
  // Script invokes from the real REPO_ROOT (so node_modules resolution
  // works) but reads project.yaml + .specorigin/state/runs/ from the sandbox via --root.

  const sandboxSpecorigin = join(sandbox, "specorigin");
  mkdirSync(join(sandboxSpecorigin, "configs"), { recursive: true });
  mkdirSync(join(sandbox, "spor", "runs"), { recursive: true });

  writeFileSync(
    join(sandboxSpecorigin, "configs", "project.yaml"),
    "version: \"1\"\ndata_root: spor\ndata_subdirs:\n  runs: runs\n",
  );

  // 3 synthetic runs. The aggregator should:
  //   1. Tally the 2 sec/planner consultations (1 timeout + 1 proceed).
  //   2. Flag the sec/planner timeout under "Notable patterns".
  const today = new Date().toISOString();
  const yesterday = new Date(Date.now() - 86_400_000).toISOString();
  const oldRun = new Date(Date.now() - 90 * 86_400_000).toISOString();

  mkdirSync(join(sandbox, "spor", "runs", "run-1"), { recursive: true });
  mkdirSync(join(sandbox, "spor", "runs", "run-2"), { recursive: true });
  mkdirSync(join(sandbox, "spor", "runs", "run-3"), { recursive: true });

  writeFileSync(
    join(sandbox, "spor", "runs", "run-1", "run.lock.json"),
    JSON.stringify(makeLock("run-1", today, [
      {
        planner: "re/planner",
        invocation_id: "inv-1",
        output_path: "re/planner-output.json",
        output_hash: "a".repeat(64),
        invoked_at: today,
        consulted: [
          { planner: "sec/planner", verdict: "proceed", latency_ms: 800, response_hash: "e".repeat(64) },
        ],
      },
    ]), null, 2) + "\n",
  );

  writeFileSync(
    join(sandbox, "spor", "runs", "run-2", "run.lock.json"),
    JSON.stringify(makeLock("run-2", yesterday, [
      {
        planner: "arch/planner",
        invocation_id: "inv-2",
        output_path: "arch/planner-output.json",
        output_hash: "a".repeat(64),
        invoked_at: yesterday,
        consulted: [
          { planner: "sec/planner", verdict: "timeout", latency_ms: 30_000 },
        ],
      },
    ]), null, 2) + "\n",
  );

  // Old run — outside default 30-day window. Should be skipped.
  writeFileSync(
    join(sandbox, "spor", "runs", "run-3", "run.lock.json"),
    JSON.stringify(makeLock("run-3", oldRun, [
      {
        planner: "re/planner",
        invocation_id: "inv-3",
        output_path: "re/planner-output.json",
        output_hash: "a".repeat(64),
        invoked_at: oldRun,
        consulted: [
          { planner: "sec/planner", verdict: "veto", latency_ms: 500 },
        ],
      },
    ]), null, 2) + "\n",
  );

  // Run the script.
  const stdout = execSync(
    `npx tsx ${SCRIPT_PATH} --root ${sandbox} --days 30`,
    { cwd: REPO_ROOT, encoding: "utf-8" },
  );

  // Assertions.
  if (/Runs considered:\s+2\b/.test(stdout)) ok("considers exactly the 2 in-window runs");
  else fail(`expected 2 considered runs; got:\n${stdout.slice(0, 500)}`);

  if (/Runs skipped \(stale\):\s+1\b/.test(stdout)) ok("skips the 1 out-of-window run");
  else fail("expected 1 stale skip");

  if (/sec\/planner\s*\|\s*proceed/.test(stdout)) ok("tallies the proceed verdict");
  else fail("missing proceed tally");

  if (/sec\/planner\s*\|\s*timeout/.test(stdout)) ok("tallies the timeout verdict");
  else fail("missing timeout tally");

  if (/## Notable patterns/.test(stdout)) ok("emits Notable patterns section");
  else fail("no Notable patterns section emitted for sec/planner timeout");

  if (/arch\/planner.*sec\/planner.*timeout/i.test(stdout)) ok("flags arch/planner→sec/planner timeout in Notable patterns");
  else fail("timeout not flagged in Notable patterns");

  // veto is from the stale run — should NOT be in this window's output.
  if (!/sec\/planner.*veto.*1\b/.test(stdout)) ok("excludes out-of-window veto tally");
  else fail("included stale veto tally despite 30-day window");

  // All-time mode should include it.
  const stdoutAllTime = execSync(
    `npx tsx ${SCRIPT_PATH} --root ${sandbox} --days 0`,
    { cwd: REPO_ROOT, encoding: "utf-8" },
  );
  if (/sec\/planner.*veto/.test(stdoutAllTime)) ok("--days 0 includes all-time runs");
  else fail("--days 0 did not include the old run");

  // --planner filter restricts.
  const stdoutFiltered = execSync(
    `npx tsx ${SCRIPT_PATH} --root ${sandbox} --days 30 --planner arch/planner`,
    { cwd: REPO_ROOT, encoding: "utf-8" },
  );
  if (
    /arch\/planner.*sec\/planner.*timeout/.test(stdoutFiltered) &&
    !/re\/planner\s*\|\s*sec\/planner\s*\|\s*proceed/.test(stdoutFiltered)
  ) {
    ok("--planner filter restricts to the named primary planner");
  } else {
    fail("--planner filter did not restrict output");
  }
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
