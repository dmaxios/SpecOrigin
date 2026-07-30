#!/usr/bin/env node
/**
 * Tally token usage from a Claude Code session transcript.
 *
 * Phase 1 measurement (Max-Pro / Claude-Code-resident path): both arms run
 * inside Claude Code, and per-turn token usage is recorded in the session
 * JSONL transcript at `~/.claude/projects/<sanitized-cwd>/<session-id>.jsonl`.
 * This script reads one such file, aggregates the API-reported usage counters
 * across all assistant turns, and emits a tokens.json compatible with the
 * shape produced by `measurement/baseline/run.ts` so downstream analysis
 * tooling works for both paths.
 *
 * What it counts
 *   - For every JSONL entry of `type: "assistant"` whose
 *     `message.usage` is present, sum `input_tokens`, `output_tokens`,
 *     `cache_creation_input_tokens`, `cache_read_input_tokens`.
 *   - Per-turn detail (one row per assistant message) preserved for
 *     debugging cache locality.
 *
 * Cache modeling
 *   - Claude Code uses 1-hour ephemeral cache by default
 *     (`cache_creation.ephemeral_1h_input_tokens`). The tallier still treats
 *     all cache reads the same (rate is identical regardless of TTL bucket).
 *
 * Steady-state billable
 *   - Same formula as run.ts:
 *       input + output + 0.10 × cache_read + 1.25 × cache_creation
 *     reflecting Anthropic's published cache rates.
 *
 * Usage
 *   npx tsx measurement/tally-transcript.ts \
 *       ~/.claude/projects/<dir>/<session>.jsonl \
 *       [--label baseline|specorigin] \
 *       [--output measurement/runs/<run-id>/<arm>/tokens.json] \
 *       [--since <ISO-8601>] [--until <ISO-8601>]
 *
 *   --since / --until restrict the tally to a time window (assistant turns'
 *   `timestamp` field). Useful when one transcript contains multiple measurement
 *   runs back-to-back: bracket each run with timestamps.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";

interface UsageBlock {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

interface TurnRecord {
  timestamp: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
}

interface TalliedReport {
  source_transcript: string;
  /** SHA-256 of the transcript this tally was computed from.
   *
   * The path alone is not evidence: ~/.claude session files are rotated and deleted, and
   * every one of the six historical tallies in measurement/runs/ now points at a file
   * that no longer exists — so those figures can be trusted or re-run, but never
   * re-verified. Recording the digest does not rescue them; it stops the next corpus
   * evaporating the same way, and lets a reader tell "same transcript, re-tallied" from
   * "different transcript, similar numbers". */
  source_transcript_sha256: string;
  /** Streaming duplicates skipped; see tallyTranscript. Reported, never silent. */
  duplicate_records_skipped: number;
  label: string;
  turn_count: number;
  window: { since: string | null; until: string | null };
  turns: TurnRecord[];
  totals: {
    inputTokens: number;
    outputTokens: number;
    cacheCreationTokens: number;
    cacheReadTokens: number;
    /** Raw billable: input + output + cache_creation + cache_read. Cold-cache figure. */
    billable: number;
    /**
     * Steady-state billable: input + output + 0.10 × cache_read + 1.25 × cache_creation.
     * NOT a cost figure — it weights output at 1.0 where output is priced 5× input,
     * so it runs ~33 % low (measured, run 20260725-200734). Retained unchanged
     * because it is a declared ADR-005 Phase-1 gate figure; use `billableITE`.
     */
    billableSteadyState: number;
    /** Cost in input-token-equivalents: input×1 + output×5 + cache_read×0.1 + cache_creation×1.25. */
    billableITE: number;
  };
  cache_stats: {
    cache_hit_rate: number;
    note: string;
  };
  notes: string[];
}

function tallyTranscript(
  transcriptPath: string,
  label: string,
  since: string | null,
  until: string | null,
): TalliedReport {
  if (!existsSync(transcriptPath)) {
    throw new Error(`transcript not found: ${transcriptPath}`);
  }
  const raw = readFileSync(transcriptPath, "utf-8");

  const turns: TurnRecord[] = [];
  const seenResponses = new Set<string>();
  let duplicateRecordsSkipped = 0;
  let totalIn = 0;
  let totalOut = 0;
  let totalCreate = 0;
  let totalRead = 0;

  for (const line of raw.split("\n")) {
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
    };
    if (e.type !== "assistant") continue;
    const usage = e.message?.usage;
    if (!usage) continue;
    const ts = e.timestamp ?? "";
    if (since && ts && ts < since) continue;
    if (until && ts && ts > until) continue;
    // One usage block per API RESPONSE. Streaming repeats an identical block 2-3x per
    // response under one requestId; counting each inflated this corpus by 104-162%.
    // Keep the same rule as specorigin/scripts/collect-run-telemetry.ts.
    const responseKey = e.requestId ?? e.message?.id ?? null;
    if (responseKey !== null) {
      if (seenResponses.has(responseKey)) {
        duplicateRecordsSkipped += 1;
        continue;
      }
      seenResponses.add(responseKey);
    }
    const inT = usage.input_tokens ?? 0;
    const outT = usage.output_tokens ?? 0;
    const ccT = usage.cache_creation_input_tokens ?? 0;
    const crT = usage.cache_read_input_tokens ?? 0;
    turns.push({
      timestamp: ts,
      inputTokens: inT,
      outputTokens: outT,
      cacheCreationTokens: ccT,
      cacheReadTokens: crT,
    });
    totalIn += inT;
    totalOut += outT;
    totalCreate += ccT;
    totalRead += crT;
  }

  const cacheableSurface = totalCreate + totalRead;
  const cacheHitRate = cacheableSurface > 0 ? totalRead / cacheableSurface : 0;
  const billable = totalIn + totalOut + totalCreate + totalRead;
  const billableSteadyState =
    totalIn + totalOut + Math.round(totalRead * 0.1) + Math.round(totalCreate * 1.25);
  // Output at 5× is the correction billableSteadyState does not make; see the
  // field doc above and the 2026-07-30 token-ceiling study.
  const billableITE =
    totalIn + totalOut * 5 + Math.round(totalRead * 0.1) + Math.round(totalCreate * 1.25);

  return {
    source_transcript: transcriptPath,
    source_transcript_sha256: createHash("sha256").update(raw).digest("hex"),
    label,
    turn_count: turns.length,
    duplicate_records_skipped: duplicateRecordsSkipped,
    window: { since, until },
    turns,
    totals: {
      inputTokens: totalIn,
      outputTokens: totalOut,
      cacheCreationTokens: totalCreate,
      cacheReadTokens: totalRead,
      billable,
      billableSteadyState,
      billableITE,
    },
    cache_stats: {
      cache_hit_rate: Number(cacheHitRate.toFixed(4)),
      note: "cache_hit_rate = cache_read / (cache_read + cache_creation); 1.0 = perfectly warm, 0 = always cold.",
    },
    notes: [
      "Tokens are API-reported usage counters from Claude Code session transcripts (same schema as direct API responses).",
      "billable is the raw cold-cache figure (input + output + cache_creation + cache_read summed).",
      "billableSteadyState applies Anthropic's published cache rates (0.10× for reads, 1.25× for creation); use for the Phase 1 architecture comparison gate per ADR-005 §Measurement.",
      "Claude Code uses 1-hour ephemeral cache by default; warm-cache reuse spans much longer windows than the raw API's 5-minute default.",
      "When comparing baseline vs SpecOrigin runs, ensure both transcripts were captured under similar cache conditions (cold or warm) so the comparison isn't dominated by cache-window asymmetry.",
    ],
  };
}

function parseArguments(): {
  transcript: string;
  label: string;
  output: string | null;
  since: string | null;
  until: string | null;
} {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      label: { type: "string", default: "session" },
      output: { type: "string" },
      since: { type: "string" },
      until: { type: "string" },
    },
  });
  if (positionals.length !== 1) {
    process.stderr.write(
      "usage: tally-transcript.ts <transcript.jsonl> [--label <name>] [--output <path>] [--since <ISO>] [--until <ISO>]\n",
    );
    process.exit(2);
  }
  return {
    transcript: resolve(positionals[0]),
    label: values.label ?? "session",
    output: values.output ? resolve(values.output) : null,
    since: values.since ?? null,
    until: values.until ?? null,
  };
}

function main(): number {
  const args = parseArguments();
  const report = tallyTranscript(args.transcript, args.label, args.since, args.until);

  if (args.output) {
    mkdirSync(dirname(args.output), { recursive: true });
    writeFileSync(args.output, JSON.stringify(report, null, 2) + "\n");
    process.stderr.write(`wrote ${args.output}\n`);
  } else {
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  }

  process.stderr.write(
    `transcript: ${args.transcript}\n` +
      `label: ${args.label}\n` +
      `turns: ${report.turn_count}\n` +
      `window: ${args.since ?? "(start)"} .. ${args.until ?? "(end)"}\n` +
      `input=${report.totals.inputTokens} output=${report.totals.outputTokens}` +
      ` cache_create=${report.totals.cacheCreationTokens} cache_read=${report.totals.cacheReadTokens}\n` +
      `billable (raw)          = ${report.totals.billable}\n` +
      `billable (steady state) = ${report.totals.billableSteadyState}\n` +
      `billable (ITE, cost)    = ${report.totals.billableITE}\n` +
      `cache hit rate          = ${(report.cache_stats.cache_hit_rate * 100).toFixed(1)}%\n`,
  );

  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("tally-transcript.ts");
if (isMain) {
  process.exit(main());
}
