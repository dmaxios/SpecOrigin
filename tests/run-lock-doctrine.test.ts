#!/usr/bin/env node
/**
 * Pin the run.lock.json hash-chained audit doctrine.
 *
 * Per security assessment §1, the framework's audit story was previously a
 * single editable `summary.md` per run. The run-lock raises that to a
 * tamper-evident hash chain across planner outputs + PLAN & APPROVE record +
 * artifacts. This test verifies the contract stays load-bearing:
 *
 *   - RunLock.schema.yaml exists with the required fields.
 *   - compute-run-lock.ts is present and exercises compute/verify.
 *   - The meta-orchestrator's step 5 (Summarize) cites the lock + root_hash.
 *
 * Out of scope: per-run lock generation (that's a runtime test against a
 * fixture). This is the *static* CI gate that catches doctrine drift.
 */
import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nrun.lock.json hash-chain doctrine pinning\n");

// ----------------------------------------------------------------------
// 1. Schema present with required fields.
// ----------------------------------------------------------------------

const SCHEMA_PATH = join(REPO_ROOT, ".specorigin", "schemas", "RunLock.schema.yaml");
const schemaDoc = yaml.load(readFileSync(SCHEMA_PATH, "utf-8")) as {
  required?: string[];
  properties?: Record<string, unknown>;
};

for (const field of [
  "run_id",
  "meta_orchestrator_hash",
  "planner_outputs",
  "approval",
  "artifacts",
  "root_hash",
]) {
  if ((schemaDoc.required ?? []).includes(field)) {
    ok(`RunLock.schema.yaml requires '${field}'`);
  } else {
    fail(`RunLock.schema.yaml does not require '${field}'`);
  }
}

// ----------------------------------------------------------------------
// 2. compute-run-lock.ts exists.
// ----------------------------------------------------------------------

const SCRIPT_PATH = join(REPO_ROOT, ".specorigin", "scripts", "compute-run-lock.ts");
let scriptBody: string;
try {
  scriptBody = readFileSync(SCRIPT_PATH, "utf-8");
  ok("compute-run-lock.ts present");
} catch {
  fail("compute-run-lock.ts missing");
  scriptBody = "";
}
for (const token of ["canonicalJson", "computeRootHash", "cmdCompute", "cmdVerify"]) {
  if (scriptBody.includes(token)) {
    ok(`compute-run-lock.ts defines ${token}`);
  } else {
    fail(`compute-run-lock.ts missing ${token}`);
  }
}

// ----------------------------------------------------------------------
// 3. Meta-orchestrator step 5 cites the lock + root_hash.
// ----------------------------------------------------------------------

const meta = readFileSync(join(REPO_ROOT, ".specorigin", "meta", "meta-orchestrator.md"), "utf-8");
for (const token of ["run.lock.json", "RunLock.schema.yaml", "root_hash", "approved_plan_hash"]) {
  if (meta.includes(token)) {
    ok(`meta-orchestrator.md cites '${token}'`);
  } else {
    fail(`meta-orchestrator.md does not cite '${token}'`);
  }
}

// ----------------------------------------------------------------------
// §1.2 closure — meta Dispatch step recomputes approved_plan_hash before
// each action and halts on mismatch. This protects against the case where
// the action list mutates between APPROVE and FIRE (e.g. an in-flight edit
// to a planner output that re-serializes to a different action list).
// ----------------------------------------------------------------------

const dispatchSection = meta.slice(
  meta.indexOf("4. **Dispatch**"),
  meta.indexOf("5. **Summarize**"),
);
if (
  dispatchSection.includes("recompute `approved_plan_hash`") &&
  dispatchSection.includes("approval.json") &&
  /halt and re-request approval/i.test(dispatchSection)
) {
  ok("Dispatch step recomputes approved_plan_hash before each action and halts on mismatch");
} else {
  fail("Dispatch step does not enforce approved_plan_hash re-validation against approval.json");
}

if (/spor\/runs\/<run-id>\/_context\/approval\.json/.test(meta)) {
  ok("Approve step records structured approval record at approval.json");
} else {
  fail("Approve step does not record approval.json structured approval before dispatch");
}

// ----------------------------------------------------------------------
// §1.4 closure — Wave B subagent transcripts are enumerated in run.lock
// with kind:transcript + sha256. Without this, transcripts can be deleted
// or edited post-hoc without invalidating root_hash (the lock attests the
// brief.md + manifest, not the transcript).
// ----------------------------------------------------------------------

const summarizeSection = meta.slice(meta.indexOf("5. **Summarize**"));
if (
  /subagent-transcript\.jsonl/i.test(summarizeSection) &&
  /kind:\s*transcript/i.test(summarizeSection) &&
  /SHA-256/i.test(summarizeSection)
) {
  ok("Summarize step requires subagent transcripts enumerated in run.lock with kind:transcript + sha256");
} else {
  fail("Summarize step does not anchor subagent transcripts in run.lock");
}

// The RunLock schema must already support kind:transcript (sanity check
// that the doctrine and the schema agree on the enum value). The schema
// declares this under artifacts[].kind via an enum list.
const schemaBody = readFileSync(SCHEMA_PATH, "utf-8");
const kindEnumMatch = schemaBody.match(/kind:[\s\S]{0,200}?enum:\s*\[([^\]]+)\]/);
if (kindEnumMatch && kindEnumMatch[1].split(",").map(s => s.trim()).includes("transcript")) {
  ok("RunLock.schema.yaml accepts kind:transcript in artifacts[]");
} else {
  fail("RunLock.schema.yaml does not declare kind:transcript — schema/doctrine drift");
}

// ----------------------------------------------------------------------
// 4. End-to-end smoke: compute a minimal lock, verify it, then tamper
//    one byte and ensure verify fails. This proves the chain is actually
//    load-bearing (not just decorative).
// ----------------------------------------------------------------------

const tmp = mkdtempSync(join(tmpdir(), "runlock-"));
try {
  const partial = {
    schema_version: "1",
    run_id: "20260513-130000-doctrine-pin",
    started_at: "2026-05-13T13:00:00Z",
    finished_at: "2026-05-13T13:01:00Z",
    meta_orchestrator_hash: "0".repeat(64),
    planner_outputs: [
      {
        planner: "re/planner",
        invocation_id: "inv-1",
        output_path: "re/planner-output.json",
        output_hash: "a".repeat(64),
        invoked_at: "2026-05-13T13:00:01Z",
      },
    ],
    approval: {
      approved_plan_hash: "b".repeat(64),
      approver: "test@example.com",
      approved_at: "2026-05-13T13:00:30Z",
      action_count: 1,
    },
    artifacts: [
      {
        path: "re/extract-requirements/requirements.json",
        sha256: "c".repeat(64),
        produced_by: "re/extract-requirements",
        kind: "spec",
      },
    ],
  };

  const partialPath = join(tmp, "partial.json");
  const outPath = join(tmp, "lock.json");
  writeFileSync(partialPath, JSON.stringify(partial));

  execSync(
    `npx tsx ${SCRIPT_PATH} compute ${partialPath} ${outPath}`,
    { cwd: REPO_ROOT, stdio: "pipe" },
  );
  ok("compute mode produces a finalized lock");

  execSync(
    `npx tsx ${SCRIPT_PATH} verify ${outPath}`,
    { cwd: REPO_ROOT, stdio: "pipe" },
  );
  ok("verify mode accepts an untampered lock");

  // Tamper: flip one byte in an artifact hash. Re-verify must fail.
  const lock = JSON.parse(readFileSync(outPath, "utf-8")) as {
    artifacts: Array<{ sha256: string }>;
  };
  const orig = lock.artifacts[0].sha256;
  lock.artifacts[0].sha256 = orig[0] === "c" ? "d".repeat(64) : "c".repeat(64);
  writeFileSync(outPath, JSON.stringify(lock, null, 2) + "\n");

  let verifyExit = 0;
  try {
    execSync(
      `npx tsx ${SCRIPT_PATH} verify ${outPath}`,
      { cwd: REPO_ROOT, stdio: "pipe" },
    );
  } catch (err) {
    verifyExit = (err as { status?: number }).status ?? 1;
  }
  if (verifyExit !== 0) {
    ok("verify mode rejects a lock with a tampered artifact hash");
  } else {
    fail("verify mode FAILED TO DETECT a tampered artifact hash — hash chain is decorative");
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
