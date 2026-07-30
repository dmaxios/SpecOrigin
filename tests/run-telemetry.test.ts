#!/usr/bin/env node
/**
 * Pin the run-telemetry doctrine.
 *
 * Telemetry is the per-run instrumentation for the token-savings claim
 * (ADR-005 §Measurement): script-collected, schema-validated, bound to the
 * run-lock chain, with the absent≠zero invariant. This test verifies:
 *
 *   - RunTelemetry.schema.yaml exists with the required fields.
 *   - collect-run-telemetry.ts emits schema-valid output against a
 *     synthetic run fixture (transcript + plan.json + run.lock.json).
 *   - Token figures match the transcript's API-reported usage counters.
 *   - Without a transcript, tokens.available is false and counts are
 *     null — never zero.
 *   - The execute command's procedure cites the collector (script-first;
 *     the model never narrates its own token usage).
 */
import { execSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SCHEMA_PATH = join(REPO_ROOT, "specorigin", "schemas", "RunTelemetry.schema.yaml");
const COLLECTOR = join(REPO_ROOT, "specorigin", "scripts", "collect-run-telemetry.ts");
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nrun-telemetry doctrine pinning\n");

// ----------------------------------------------------------------------
// 1. Schema present with the doctrine-bearing fields.
// ----------------------------------------------------------------------
const schema = yaml.load(readFileSync(SCHEMA_PATH, "utf-8")) as {
  required?: string[];
  properties?: Record<string, unknown>;
};
for (const field of ["schema_version", "run_id", "collected_at", "source", "timing", "tokens"]) {
  if (schema.required?.includes(field)) ok(`schema requires '${field}'`);
  else fail(`schema missing required field '${field}'`);
}
if (schema.properties?.run_lock_root_hash) ok("schema binds telemetry to run-lock chain (run_lock_root_hash)");
else fail("schema has no run_lock_root_hash — telemetry unbound from audit chain");

// ----------------------------------------------------------------------
// 2. Collector emits schema-valid output from a synthetic run fixture.
// ----------------------------------------------------------------------
const sandbox = mkdtempSync(join(tmpdir(), "run-telemetry-"));
try {
  const runDir = join(sandbox, "20260717-000000-telemetry-probe");
  mkdirSync(runDir, { recursive: true });

  writeFileSync(
    join(runDir, "plan.json"),
    JSON.stringify({ planner: "re/planner", actions: [{ id: "a" }, { id: "b" }, { id: "c" }] }),
  );
  const rootHash = "a".repeat(64);
  writeFileSync(
    join(runDir, "run.lock.json"),
    JSON.stringify({
      root_hash: rootHash,
      started_at: "2026-07-17T00:00:00.000Z",
      finished_at: "2026-07-17T00:10:00.000Z",
    }),
  );
  const transcript = join(sandbox, "session.jsonl");
  writeFileSync(
    transcript,
    [
      JSON.stringify({
        type: "assistant",
        timestamp: "2026-07-17T00:01:00.000Z",
        message: { usage: { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 1000, cache_read_input_tokens: 0 } },
      }),
      JSON.stringify({
        type: "assistant",
        timestamp: "2026-07-17T00:05:00.000Z",
        message: { usage: { input_tokens: 20, output_tokens: 30, cache_creation_input_tokens: 0, cache_read_input_tokens: 1000 } },
      }),
      JSON.stringify({ type: "user", timestamp: "2026-07-17T00:02:00.000Z" }),
      "not-json",
    ].join("\n"),
  );

  execSync(`npx tsx ${COLLECTOR} ${runDir} --transcript ${transcript}`, {
    cwd: REPO_ROOT,
    stdio: "pipe",
  });
  const emitted = JSON.parse(readFileSync(join(runDir, "run-telemetry.json"), "utf-8"));

  if (emitted.run_lock_root_hash === rootHash) ok("telemetry cites the run-lock root_hash");
  else fail(`run_lock_root_hash mismatch: ${emitted.run_lock_root_hash}`);

  if (emitted.tokens.available === true) ok("tokens.available true when usage observed");
  else fail("tokens.available should be true with a usage-bearing transcript");

  if (emitted.tokens.input === 120 && emitted.tokens.output === 80) ok("input/output match API-reported counters (120/80)");
  else fail(`token totals wrong: input=${emitted.tokens.input} output=${emitted.tokens.output}`);

  if (emitted.tokens.turn_count === 2) ok("non-assistant and malformed lines excluded from tally");
  else fail(`turn_count should be 2, got ${emitted.tokens.turn_count}`);

  if (emitted.tokens.billable_steady_state === 120 + 80 + 100 + 1250)
    ok("billable_steady_state applies published cache rates (0.10 read / 1.25 create)");
  else fail(`billable_steady_state wrong: ${emitted.tokens.billable_steady_state}`);

  // --- the cost figure, and the gap it exists to close ---------------------
  // billable_steady_state weights output at 1.0. Output is priced 5x input across
  // Claude tiers, so that field is not a cost figure and is left alone anyway: it
  // is a declared ADR-005 Phase-1 gate figure, and moving a gate is a decision.
  // billable_ite is the corrected number. These two assertions are what stop the
  // pair silently converging again — either by "fixing" steady_state in place or
  // by copying its formula into ite.
  if (emitted.tokens.billable_ite === 120 + 80 * 5 + 100 + 1250)
    ok("billable_ite prices output at 5x — the cost figure");
  else fail(`billable_ite wrong: ${emitted.tokens.billable_ite}`);

  if (emitted.tokens.billable_ite - emitted.tokens.billable_steady_state === 4 * emitted.tokens.output)
    ok("the two figures differ by exactly 4x output — the whole of the correction");
  else fail("billable_ite and billable_steady_state must differ by 4 x output, and only by that");

  // The ratios are a DATED EXTERNAL FACT (Copilot's own billing model changed on
  // 2026-06-01). A file reporting a total without its multipliers cannot be
  // re-checked after a price change, so the weights travel with the number.
  const w = emitted.tokens.weights;
  if (w && w.input === 1 && w.output === 5 && w.cache_read === 0.1 && w.cache_creation === 1.25)
    ok("weights are emitted, so the figure is re-checkable after a pricing change");
  else fail(`weights missing or wrong: ${JSON.stringify(w)}`);

  if (w?.cache_ttl === "unknown")
    ok("cache TTL is recorded as unknown rather than the 1.25 assumption being buried");
  else fail(`cache_ttl should be "unknown" — the runtime does not report it (got ${w?.cache_ttl})`);

  if (emitted.timing.started_at === "2026-07-17T00:00:00.000Z" && emitted.timing.wall_clock_seconds === 600)
    ok("timing sourced from run.lock.json (authoritative over transcript window)");
  else fail(`timing wrong: ${emitted.timing.started_at} / ${emitted.timing.wall_clock_seconds}s`);

  if (emitted.control_flow.actions_planned === 3) ok("actions_planned read from plan.json");
  else fail(`actions_planned should be 3, got ${emitted.control_flow.actions_planned}`);

  // --------------------------------------------------------------------
  // 3. Absent ≠ zero: no transcript → available false, counts null.
  // --------------------------------------------------------------------
  execSync(`npx tsx ${COLLECTOR} ${runDir} --output ${join(runDir, "no-transcript.json")}`, {
    cwd: REPO_ROOT,
    stdio: "pipe",
  });
  const blind = JSON.parse(readFileSync(join(runDir, "no-transcript.json"), "utf-8"));
  if (blind.tokens.billable_ite === null && blind.tokens.weights === null)
    ok("no counters → no ITE and no weights; a weight table would imply a figure exists");
  else fail("billable_ite and weights must be null when usage is unavailable");

  if (blind.tokens.available === false && blind.tokens.input === null && blind.tokens.billable_steady_state === null)
    ok("absent ≠ zero: no transcript → tokens.available false, counts null");
  else fail("without a transcript, token counts must be null (not 0) and available false");
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

// ----------------------------------------------------------------------
// 4. The execute command wires collection into the run-end procedure.
// ----------------------------------------------------------------------
const executeBody = readFileSync(join(REPO_ROOT, "specorigin", "commands", "execute.md"), "utf-8");
if (executeBody.includes("collect-run-telemetry.ts")) ok("spor:execute procedure invokes the collector at run end");
else fail("spor:execute does not reference collect-run-telemetry.ts — telemetry emission unwired");
if (/never narrate token figures/i.test(executeBody)) ok("spor:execute pins the script-first admonition (no model-narrated usage)");
else fail("spor:execute missing the no-model-narrated-usage admonition");

// ----------------------------------------------------------------------
if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
