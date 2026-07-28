#!/usr/bin/env node
/**
 * Routing-ledger test (WP-A1 / ADR-019 D3).
 *
 * The ledger's whole value is absence-as-evidence: a turn with no record was
 * not routed by the framework. That inference only holds if the writer refuses
 * malformed records loudly and never no-ops quietly, so this test exercises
 * BOTH directions — every rejection is negative-tested, not just the happy
 * path. A validator that has only ever been shown valid input is the vacuous
 * gate ADR-014 found, in a new file.
 *
 * Covers:
 *   - each route class round-trips
 *   - each class's required companion field is enforced (governed→run_id,
 *     standalone→skill, operational→command, native→reason)
 *   - `degraded` is rejected — reserved, not admitted (DEC-1)
 *   - the reason vocabulary is closed to orchestrator.md's three cases
 *   - the session probe: harness → actions-run → none
 *   - session_id_source is resolved by the writer, never accepted from input
 *   - claiming a source without an id is rejected
 *   - appends accumulate rather than truncate
 *   - resolution never yields a silent null; the embedded fallback and its
 *     ADR-010 hazard are pinned, and exit 2 remains the broken-install guard
 *   - the record path survives arg parsing when --audit-dir is absent
 *   - no hash-chain field leaks in from the integration-ledger model
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { auditDir as resolveAuditDir } from "../specorigin/scripts/append-routing-ledger";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SCRIPT = join(REPO_ROOT, "specorigin", "scripts", "append-routing-ledger.ts");

const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }
function check(cond: boolean, m: string): void { cond ? ok(m) : fail(m); }

const sandbox = mkdtempSync(join(tmpdir(), "spor-routing-"));
const auditDir = join(sandbox, "audit");
const ledger = join(auditDir, "routing.jsonl");
let recordSeq = 0;

interface RunResult { status: number; stdout: string; stderr: string }

function run(record: unknown, opts: { env?: Record<string, string>; auditDir?: string | null } = {}): RunResult {
  const file = join(sandbox, `record-${recordSeq++}.json`);
  writeFileSync(file, JSON.stringify(record));
  const args = [SCRIPT, file];
  const dir = opts.auditDir === undefined ? auditDir : opts.auditDir;
  if (dir) args.push("--audit-dir", dir);
  // Start from a clean env: the ambient CLAUDE_CODE_SESSION_ID of whoever runs
  // the suite would otherwise decide the probe's answer, making the session
  // assertions pass or fail based on the harness rather than the code.
  const base: Record<string, string> = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" };
  try {
    const stdout = execFileSync("npx", ["tsx", ...args], {
      encoding: "utf-8",
      env: { ...base, ...(opts.env ?? {}) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return { status: e.status ?? 1, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

const GOVERNED = { route: "governed", run_id: "20260727-141203-inventory-api", planner: "re/plan", action_count: 6 };
const STANDALONE = { route: "standalone", skill: "arch/architecture-recovery" };
const OPERATIONAL = { route: "operational", command: "spor:show" };
const NATIVE = { route: "native", reason: "not-artifact-work", intent_summary: "convert the OpenAPI spec to a Postman collection" };

process.stderr.write("\nWP-A1: routing ledger\n");

// --- every class round-trips ---------------------------------------------
for (const [label, rec] of [["governed", GOVERNED], ["standalone", STANDALONE], ["operational", OPERATIONAL], ["native", NATIVE]] as const) {
  const r = run(rec);
  check(r.status === 0, `${label} record appends (exit 0)`);
  if (r.status === 0) {
    const parsed = JSON.parse(r.stdout);
    check(parsed.route === label, `${label}: route round-trips`);
    check(parsed.schema_version === "1", `${label}: schema_version filled by the writer`);
    check(typeof parsed.ts === "string" && parsed.ts.length > 0, `${label}: ts filled by the writer`);
  }
}

// --- `agent` is the OTHER operational companion, and it must reach the line -
// Regression: `detect()` emits `agent` for a dispatch to the conductor or a
// planner, the schema accepts it, and canonicalize() had no slot for it — so
// the writer threw and hook-route-record's deliberately-swallowing append()
// dropped every framework dispatch silently. detect() was unit-tested and the
// writer was unit-tested; the seam between them was not. Test the seam.
for (const agent of ["orchestrator", "re/plan"]) {
  const r = run({ route: "operational", agent });
  check(r.status === 0, `operational-by-agent (${agent}) appends (exit 0)`);
  if (r.status === 0) {
    check(JSON.parse(r.stdout).agent === agent, `${agent}: agent survives canonicalize()`);
  }
}

// --- each class's companion field is required -----------------------------
const missing: [string, Record<string, unknown>][] = [
  ["governed without run_id", { route: "governed", planner: "re/plan" }],
  ["standalone without skill", { route: "standalone" }],
  ["operational without command", { route: "operational" }],
  ["native without reason", { route: "native" }],
];
for (const [label, rec] of missing) {
  check(run(rec).status === 1, `rejects ${label}`);
}

// --- degraded is reserved, not admitted (DEC-1) ---------------------------
check(
  run({ route: "degraded", run_id: "r1" }).status === 1,
  "rejects route: degraded — reserved until ADR-014 lands (DEC-1)",
);

// --- the reason vocabulary is closed --------------------------------------
check(
  run({ route: "native", reason: "no-coverage" }).status === 1,
  "rejects a reason outside orchestrator.md's three cases",
);
for (const reason of ["no-scope-match", "not-artifact-work", "framework-question"]) {
  check(run({ route: "native", reason }).status === 0, `accepts reason: ${reason}`);
}

// --- session probe: harness → actions-run → none --------------------------
{
  const r = run(NATIVE, { env: { CLAUDE_CODE_SESSION_ID: "sess-abc", GITHUB_RUN_ID: "999" } });
  const p = JSON.parse(r.stdout);
  check(p.session_id_source === "harness" && p.session_id === "sess-abc",
    "probe prefers CLAUDE_CODE_SESSION_ID → harness");
}
{
  const r = run(NATIVE, { env: { GITHUB_RUN_ID: "17654321" } });
  const p = JSON.parse(r.stdout);
  check(p.session_id_source === "actions-run" && p.session_id === "17654321",
    "probe falls back to GITHUB_RUN_ID → actions-run");
}
{
  const r = run(NATIVE);
  const p = JSON.parse(r.stdout);
  check(p.session_id_source === "none" && p.session_id === undefined,
    "probe with neither → none, and no session_id is invented");
}
{
  // Empty-string env vars are absent, not present-but-blank. A blank id would
  // claim a source that produced nothing.
  const r = run(NATIVE, { env: { CLAUDE_CODE_SESSION_ID: "   " } });
  check(JSON.parse(r.stdout).session_id_source === "none", "blank CLAUDE_CODE_SESSION_ID is treated as absent");
}

// --- provenance cannot be self-asserted -----------------------------------
{
  const r = run({ ...NATIVE, session_id: "forged", session_id_source: "harness" });
  const p = JSON.parse(r.stdout);
  check(p.session_id_source === "none" && p.session_id === undefined,
    "caller-supplied session identity is overwritten by the writer's own probe");
}

// --- accumulation, not truncation -----------------------------------------
{
  const before = existsSync(ledger) ? readFileSync(ledger, "utf-8").split("\n").filter(Boolean).length : 0;
  run(GOVERNED); run(NATIVE);
  const after = readFileSync(ledger, "utf-8").split("\n").filter(Boolean).length;
  check(after === before + 2, `appends accumulate (${before} → ${after})`);
}

// --- no hash chain leaked in from the integration-ledger model ------------
{
  const body = readFileSync(ledger, "utf-8");
  check(!body.includes("prev_entry_hash"),
    "no prev_entry_hash — this ledger attests dispatch decisions, not external writes");
}

// --- the record path survives arg parsing without --audit-dir -------------
{
  // Regression: with the flag absent, indexOf returns -1 and a naive
  // `i !== dirFlag + 1` filter drops index 0 — the record path itself. The
  // script then reported a usage error for a perfectly good invocation.
  //
  // Asserted with a record that fails validation, so the run stops BEFORE the
  // write. Omitting --audit-dir resolves to this repo's own anchor, and an
  // earlier revision of this test wrote fixtures into the project's real audit
  // ledger — which then got committed. A test must not be able to do that.
  const r = run({ route: "native" }, { auditDir: null });
  check(!r.stderr.includes("usage:"),
    "no --audit-dir: the record path is not eaten by arg parsing");
  check(r.stderr.includes("schema validation"),
    "...and the run reaches validation, proving the path was parsed, without reaching a write");
}

// --- resolution never silently drops a record ----------------------------
{
  // resolveRoots() does NOT return null for an unanchored workspace: it falls
  // back to embedded mode with the FRAMEWORK repo as the workspace. So a
  // separated target that does not pass --audit-dir writes into the framework
  // repo — which ADR-010 §Consequences forbids ("no project data ever
  // accumulates in the framework repo"). That is a resolver-wide issue, not a
  // ledger one; pinned here because this ledger is a new caller of it.
  const anchorless = mkdtempSync(join(tmpdir(), "spor-anchorless-"));
  const resolved = resolveAuditDir(undefined, anchorless);
  check(resolved !== null,
    "auditDir() resolves even from an anchorless dir — embedded fallback, never a silent null");
  check(resolved !== null && resolved.startsWith(REPO_ROOT),
    "the fallback lands inside the framework repo — the ADR-010 hazard, pinned so a fix is visible here");
  check(resolveAuditDir("/explicit/path", anchorless) === "/explicit/path",
    "an explicit --audit-dir overrides resolution — how a separated target avoids the hazard");
  check(/if \(!dir\)[\s\S]{0,400}return 2;/.test(readFileSync(SCRIPT, "utf-8")),
    "a null audit dir still maps to exit 2 rather than a silent no-op (broken-install guard)");
  rmSync(anchorless, { recursive: true, force: true });
}

rmSync(sandbox, { recursive: true, force: true });

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
