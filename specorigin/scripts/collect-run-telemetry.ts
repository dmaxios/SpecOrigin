#!/usr/bin/env node
/**
 * Collect run telemetry for one SpecOrigin run → run-telemetry.json.
 *
 * Deterministic, script-first (ADR-001): every number is read from persisted
 * sources — the session transcript's API-reported usage counters, plan.json,
 * run.lock.json. Nothing is model-estimated. Absent ≠ zero: when a source is
 * unavailable the corresponding fields are null and tokens.available is false.
 *
 * Sources, in order of authority:
 *   - run.lock.json   → run_lock_root_hash, started_at/finished_at
 *   - transcript      → token counts (same tally rules as
 *                       measurement/tally-transcript.ts), fallback timing
 *   - plan.json       → actions_planned
 *
 * Usage:
 *   npx tsx specorigin/scripts/collect-run-telemetry.ts <run-dir> \
 *       [--transcript <session.jsonl>] [--since <ISO>] [--until <ISO>] \
 *       [--runtime claude|copilot|other] [--output <path>]
 *
 * Default output: <run-dir>/run-telemetry.json. Exits nonzero if the emitted
 * document fails RunTelemetry.schema.yaml validation.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SCHEMA_PATH = join(REPO_ROOT, "specorigin", "schemas", "RunTelemetry.schema.yaml");
const COLLECTOR_ID = "specorigin/scripts/collect-run-telemetry.ts";

/**
 * Price ratios normalised to one fresh input token (ITE).
 *
 * WHY RATIOS AND NOT PRICES. The ratios hold across Claude tiers while absolute
 * prices do not, so a figure denominated this way survives a price change and
 * converts to money by one multiplication. They are emitted with every telemetry
 * document (`tokens.weights`) because they are a DATED EXTERNAL FACT: a file that
 * reports only a total cannot be re-checked afterwards.
 *
 * WHY OUTPUT IS 5 AND NOT 1. `billable_steady_state` weights output at 1.0, which
 * is wrong by 4x on the most expensive token category there is. Measured on run
 * 20260725-200734: output is 1.2 % of token VOLUME and 31 % of COST, so the older
 * figure runs 33 % low. That field is left alone anyway — it is a declared ADR-005
 * gate figure, and moving a gate is a decision, not a bugfix (2026-07-30 study).
 *
 * cache_creation assumes the 5-minute TTL (1.25); the 1-hour TTL is 2.0. The
 * runtime does not report which applied, so `cache_ttl: "unknown"` travels with
 * the number instead of the assumption being buried in it.
 */
const ITE_WEIGHTS = {
  input: 1.0,
  output: 5.0,
  cache_read: 0.1,
  cache_creation: 1.25,
  cache_ttl: "unknown" as const,
};

interface UsageBlock {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

interface Tally {
  turnCount: number;
  input: number;
  output: number;
  cacheCreation: number;
  cacheRead: number;
  firstTurnAt: string | null;
  lastTurnAt: string | null;
  /** Streaming duplicates skipped (see tallyTranscript). Reported, never silent. */
  duplicateRecordsSkipped: number;
  /** Records with neither requestId nor message.id — counted, but not de-dupable. */
  recordsWithoutResponseKey: number;
  /** Per-skill attribution from the transcript's `attributionSkill` field. */
  bySkill: Record<string, { turns: number; output: number }>;
}

/** Same counting rules as measurement/tally-transcript.ts. */
/**
 * Streaming emits SEVERAL assistant records per API response, each carrying an
 * IDENTICAL copy of that response's usage block (verified: same input/output/cache
 * figures repeated 2-3x under one requestId, not cumulative partials). Counting every
 * record therefore multiplies real consumption — measured at 104-162% inflation across
 * this repo's session files, i.e. 2-2.6x over-report.
 *
 * The unit of consumption is the API REQUEST, so tally one usage block per requestId
 * (falling back to message.id, then to the record itself when neither is present, which
 * is the pre-2.x transcript shape). Records skipped as duplicates are counted and
 * reported, so a future format change that breaks the key shows up as a suspicious
 * duplicate count rather than as silence.
 */
function tallyTranscript(path: string, since: string | null, until: string | null): Tally {
  const tally: Tally = {
    turnCount: 0,
    input: 0,
    output: 0,
    cacheCreation: 0,
    cacheRead: 0,
    firstTurnAt: null,
    lastTurnAt: null,
    duplicateRecordsSkipped: 0,
    recordsWithoutResponseKey: 0,
    bySkill: {},
  };
  const seenResponses = new Set<string>();
  for (const line of readFileSync(path, "utf-8").split("\n")) {
    if (!line.trim()) continue;
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as {
      type?: string;
      timestamp?: string;
      requestId?: string;
      message?: { id?: string; usage?: UsageBlock };
      attributionSkill?: string;
    };
    if (e.type !== "assistant") continue;
    const usage = e.message?.usage;
    if (!usage) continue;
    const ts = e.timestamp ?? "";
    if (since && ts && ts < since) continue;
    if (until && ts && ts > until) continue;
    const responseKey = e.requestId ?? e.message?.id ?? null;
    if (responseKey !== null) {
      if (seenResponses.has(responseKey)) {
        tally.duplicateRecordsSkipped += 1;
        continue;
      }
      seenResponses.add(responseKey);
    } else {
      tally.recordsWithoutResponseKey += 1;
    }
    if (e.attributionSkill) {
      const cur = tally.bySkill[e.attributionSkill] ?? { turns: 0, output: 0 };
      cur.turns += 1;
      cur.output += usage.output_tokens ?? 0;
      tally.bySkill[e.attributionSkill] = cur;
    }
    tally.turnCount += 1;
    tally.input += usage.input_tokens ?? 0;
    tally.output += usage.output_tokens ?? 0;
    tally.cacheCreation += usage.cache_creation_input_tokens ?? 0;
    tally.cacheRead += usage.cache_read_input_tokens ?? 0;
    if (ts) {
      if (!tally.firstTurnAt || ts < tally.firstTurnAt) tally.firstTurnAt = ts;
      if (!tally.lastTurnAt || ts > tally.lastTurnAt) tally.lastTurnAt = ts;
    }
  }
  return tally;
}

function readJsonIfPresent(path: string): unknown | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf-8"));
  } catch {
    return null;
  }
}

function wallClockSeconds(startedAt: string | null, finishedAt: string | null): number | null {
  if (!startedAt || !finishedAt) return null;
  const ms = Date.parse(finishedAt) - Date.parse(startedAt);
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 100) / 10 : null;
}

function main(): number {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      transcript: { type: "string" },
      since: { type: "string" },
      until: { type: "string" },
      runtime: { type: "string", default: "claude" },
      output: { type: "string" },
    },
  });
  if (positionals.length !== 1) {
    process.stderr.write(
      "usage: collect-run-telemetry.ts <run-dir> [--transcript <session.jsonl>] " +
        "[--since <ISO>] [--until <ISO>] [--runtime claude|copilot|other] [--output <path>]\n",
    );
    return 2;
  }
  const runDir = resolve(positionals[0]);
  if (!existsSync(runDir)) {
    process.stderr.write(`ERROR: run dir not found: ${runDir}\n`);
    return 1;
  }
  const runtime = values.runtime ?? "claude";
  const since = values.since ?? null;
  const until = values.until ?? null;
  const notes: string[] = [];

  // ---- run.lock.json (authoritative timing + chain binding) ----
  const lock = readJsonIfPresent(join(runDir, "run.lock.json")) as {
    root_hash?: string;
    started_at?: string;
    finished_at?: string;
  } | null;
  const runLockRootHash = lock?.root_hash ?? null;
  if (!lock) notes.push("run.lock.json absent — telemetry is not bound to a tamper-evident chain.");

  // ---- transcript tally (token figures) ----
  let tally: Tally | null = null;
  const transcriptPath = values.transcript ? resolve(values.transcript) : null;
  if (transcriptPath) {
    if (!existsSync(transcriptPath)) {
      process.stderr.write(`ERROR: transcript not found: ${transcriptPath}\n`);
      return 1;
    }
    tally = tallyTranscript(transcriptPath, since, until);
    if (tally.turnCount === 0) {
      notes.push("transcript contained no assistant turns with usage in the window — tokens reported as unavailable, not zero.");
      tally = null;
    }
  } else {
    notes.push("no transcript supplied — token consumption not observable in this collection.");
  }

  const startedAt = lock?.started_at ?? tally?.firstTurnAt ?? null;
  const finishedAt = lock?.finished_at ?? tally?.lastTurnAt ?? null;

  // ---- plan.json (control-flow counts) ----
  const plan = readJsonIfPresent(join(runDir, "plan.json")) as { actions?: unknown[] } | null;
  const actionsPlanned = Array.isArray(plan?.actions) ? plan.actions.length : null;

  const billableRaw = tally
    ? tally.input + tally.output + tally.cacheCreation + tally.cacheRead
    : null;
  const cacheableSurface = tally ? tally.cacheCreation + tally.cacheRead : 0;

  const telemetry = {
    schema_version: "1",
    run_id: basename(runDir),
    collected_at: new Date().toISOString(),
    run_lock_root_hash: runLockRootHash,
    source: {
      runtime,
      collector: COLLECTOR_ID,
      transcript: transcriptPath,
      window: { since, until },
    },
    timing: {
      started_at: startedAt,
      finished_at: finishedAt,
      wall_clock_seconds: wallClockSeconds(startedAt, finishedAt),
    },
    tokens: tally
      ? {
          available: true,
          turn_count: tally.turnCount,
          input: tally.input,
          output: tally.output,
          cache_creation: tally.cacheCreation,
          cache_read: tally.cacheRead,
          billable_raw: billableRaw,
          // Retained UNCHANGED though it under-weights output 5x — it is a
          // declared gate figure (ADR-005 Phase 1), so correcting it in place
          // would move that gate silently. billable_ite is the cost figure.
          billable_steady_state:
            tally.input +
            tally.output +
            Math.round(tally.cacheRead * 0.1) +
            Math.round(tally.cacheCreation * 1.25),
          billable_ite:
            Math.round(tally.input * ITE_WEIGHTS.input) +
            Math.round(tally.output * ITE_WEIGHTS.output) +
            Math.round(tally.cacheRead * ITE_WEIGHTS.cache_read) +
            Math.round(tally.cacheCreation * ITE_WEIGHTS.cache_creation),
          weights: { ...ITE_WEIGHTS },
          cache_hit_rate:
            cacheableSurface > 0 ? Number((tally.cacheRead / cacheableSurface).toFixed(4)) : null,
          // Reported so a format change that breaks the de-dup key surfaces as a
          // suspicious count rather than as a silently inflated total.
          duplicate_records_skipped: tally.duplicateRecordsSkipped,
          records_without_response_key: tally.recordsWithoutResponseKey,
          by_skill: tally.bySkill,
          // Verified 2026-07-26: the transcript format carries NO parent->child session
          // link (no parentSessionId/agentId/taskId; sourceToolAssistantUUID resolves
          // within its own file; isSidechain is uniformly false; promptSource: "sdk"
          // appears in interactive sessions too). Subagent turns therefore live in
          // session files this collector cannot attribute, and the figures above cover
          // the supplied transcript only. Stated rather than left for a reader to assume
          // completeness.
          subagent_turns_attributable: false,
        }
      : {
          available: false,
          turn_count: null,
          input: null,
          output: null,
          cache_creation: null,
          cache_read: null,
          billable_raw: null,
          billable_steady_state: null,
          // null, not the weight table: absent counters mean no figure was
          // computed, and emitting weights for a number that does not exist
          // would suggest one was.
          billable_ite: null,
          weights: null,
          cache_hit_rate: null,
        },
    control_flow: {
      actions_planned: actionsPlanned,
    },
    notes,
  };

  // ---- validate against the schema before writing ----
  const schema = yaml.load(readFileSync(SCHEMA_PATH, "utf-8"));
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(schema as object);
  if (!validate(telemetry)) {
    process.stderr.write("ERROR: emitted telemetry failed RunTelemetry schema validation:\n");
    for (const e of validate.errors ?? []) {
      process.stderr.write(`  - ${e.instancePath || "/"}: ${e.message}\n`);
    }
    return 1;
  }

  const outPath = values.output ? resolve(values.output) : join(runDir, "run-telemetry.json");
  writeFileSync(outPath, JSON.stringify(telemetry, null, 2) + "\n");
  process.stderr.write(
    `wrote ${outPath}\n` +
      `  tokens: ${telemetry.tokens.available ? `input=${telemetry.tokens.input} output=${telemetry.tokens.output} billable_steady_state=${telemetry.tokens.billable_steady_state}` : "unavailable"}\n` +
      `  lock: ${runLockRootHash ? "bound" : "absent"}\n`,
  );
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("collect-run-telemetry.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
