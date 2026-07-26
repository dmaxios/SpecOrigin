#!/usr/bin/env node
/**
 * Pin WP-R5: one usage block per API response, and the attribution gap stated.
 *
 * Streaming emits several assistant records per API response, each carrying an
 * IDENTICAL copy of that response's usage block — verified against this repo's session
 * files: the same input/output/cache figures repeated 2–3× under one `requestId`, not
 * cumulative partials. Both tallies counted every record, inflating totals by a measured
 * **104–162%** (2–2.6× over-report) across every figure the framework has ever recorded.
 *
 * That matters beyond tidiness: ADR-005's ≥30% savings claim is computed from these
 * numbers, and if baseline and framework runs stream at different rates the comparison is
 * not merely inflated but skewed — the direction of the error is not knowable from the
 * inflated figures alone.
 *
 * Fixture-based on purpose: a synthetic transcript, not the author's ~/.claude session
 * files, so the assertion is deterministic and runs anywhere.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }

process.stderr.write("\nWP-R5: telemetry de-duplication\n");

const sandbox = mkdtempSync(join(tmpdir(), "wp-r5-"));
try {
  // Two API responses. The first streamed three identical usage blocks, the second one.
  // Real consumption: 2 turns, 300 output. Naive counting: 4 turns, 700 output.
  const usage = (out: number) => ({
    input_tokens: 10,
    output_tokens: out,
    cache_creation_input_tokens: 100,
    cache_read_input_tokens: 1000,
  });
  const rec = (reqId: string, out: number, skill?: string) =>
    JSON.stringify({
      type: "assistant",
      timestamp: "2026-07-26T12:00:00.000Z",
      requestId: reqId,
      ...(skill ? { attributionSkill: skill } : {}),
      message: { id: `msg_${reqId}`, usage: usage(out) },
    });

  const transcript = join(sandbox, "session.jsonl");
  writeFileSync(
    transcript,
    [
      rec("req_A", 200, "spor:plan"),
      rec("req_A", 200, "spor:plan"),
      rec("req_A", 200, "spor:plan"),
      rec("req_B", 100, "spor:execute"),
    ].join("\n") + "\n",
  );

  const out = execFileSync(
    "npx",
    ["tsx", join(REPO_ROOT, "measurement", "tally-transcript.ts"), transcript, "--label", "dedup-fixture"],
    { cwd: REPO_ROOT, encoding: "utf-8" },
  );
  // The script prints the report followed by a human summary; take the leading JSON object.
  const parsed = JSON.parse(out.slice(0, out.indexOf("\n}") + 2)) as {
    turn_count: number;
    duplicate_records_skipped: number;
    totals: { outputTokens: number };
  };

  if (parsed.turn_count === 2) ok("tally counts API responses, not streamed records (2, not 4)");
  else fail(`turn_count ${parsed.turn_count}, expected 2 — de-dup by requestId is not applied`);

  if (parsed.duplicate_records_skipped === 2) ok("duplicates are counted and reported (2)");
  else fail(`duplicate_records_skipped ${parsed.duplicate_records_skipped}, expected 2`);

  if (parsed.totals.outputTokens === 300) {
    ok("output totals reflect real consumption (300, not the inflated 700)");
  } else {
    fail(`outputTokens ${parsed.totals.outputTokens}, expected 300 — totals are inflated`);
  }
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

// The collector must state the attribution gap rather than let a reader assume the
// figures are complete. Verified 2026-07-26: the transcript format carries no
// parent→child session link, so subagent turns are simply not reachable.
const collector = readFileSync(join(REPO_ROOT, "specorigin", "scripts", "collect-run-telemetry.ts"), "utf-8");
if (/subagent_turns_attributable/.test(collector)) {
  ok("collector declares whether subagent turns are attributable");
} else {
  fail("collector no longer reports subagent_turns_attributable — a run's figures would read as complete when they are a lower bound");
}
if (/attributionSkill/.test(collector)) {
  ok("collector uses the transcript's attributionSkill field for per-skill attribution");
} else {
  fail("collector ignores attributionSkill — the one per-skill signal the format actually carries");
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
