#!/usr/bin/env node
/**
 * Render the routing ledger — attribution you can read after the fact.
 *
 * WHY THIS MATTERS MORE THAN PLANNED. WP-A3 was originally the auditor's
 * convenience: a session view over records the operator would already have seen
 * live. Two things changed that. The hooks now record every turn, so the view is
 * backed by complete coverage rather than the governed subset; and the live
 * statusline turned out to render only in the Claude Code terminal CLI, not in
 * the VS Code extension (anthropics/claude-code#55643) and not in Copilot. On
 * those surfaces THIS IS THE ONLY ATTRIBUTION AN OPERATOR EVER SEES.
 *
 * It is after-the-fact rather than live, which is a real downgrade from the
 * requirement and is said plainly rather than dressed up.
 *
 * RECONCILIATION. A turn may leave several records: the UserPromptSubmit hook
 * writes `unclassified-at-submit` before anything is known, PreToolUse adds
 * `operational` when a SpecOrigin surface is actually invoked, and the conductor
 * adds `governed` once a run id exists. Records sharing a `turn_id` describe ONE
 * turn, and the most specific wins:
 *
 *     governed > standalone > operational > native
 *
 * with `unclassified-at-submit` the least specific of all. A turn holding only
 * the hook's presumption is a turn the framework never touched — which is the
 * fact the whole ledger exists to establish.
 *
 * Usage:
 *   npx tsx specorigin/scripts/show-routing.ts [--session <id>] [--all]
 *                                              [--format text|json] [--limit N]
 *
 * Default: the current session (CLAUDE_CODE_SESSION_ID), most recent 50 turns.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { auditDir } from "./append-routing-ledger";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");

export interface RoutingRow {
  ts?: string;
  route?: string;
  reason?: string;
  session_id?: string;
  session_id_source?: string;
  turn_id?: string;
  planner?: string;
  agent?: string;
  command?: string;
  skill?: string;
  run_id?: string;
  intent_summary?: string;
}

/** Higher wins. `unclassified-at-submit` is deliberately below every verdict. */
export function specificity(r: RoutingRow): number {
  if (r.reason === "unclassified-at-submit") return 0;
  switch (r.route) {
    case "native": return 1;
    case "operational": return 2;
    case "standalone": return 3;
    case "governed": return 4;
    default: return 0;
  }
}

/** Collapse multi-record turns to one row each, most specific record winning. */
export function reconcile(rows: RoutingRow[]): RoutingRow[] {
  const byTurn = new Map<string, RoutingRow>();
  for (const r of rows) {
    // A row with no turn_id cannot be reconciled with anything; give it a key of
    // its own rather than dropping it. Losing a record to tidy grouping would
    // be the ledger lying by omission.
    const key = r.turn_id ?? `#${byTurn.size}-${r.ts ?? ""}`;
    const prev = byTurn.get(key);
    if (!prev || specificity(r) >= specificity(prev)) byTurn.set(key, r);
  }
  return [...byTurn.values()].sort((a, b) => (a.ts ?? "").localeCompare(b.ts ?? ""));
}

export function label(r: RoutingRow): string {
  if (specificity(r) === 0) return "[Native AI] · unrouted";
  const detail = r.planner ?? r.agent ?? r.command ?? r.skill ?? r.run_id ?? r.reason ?? "";
  if (r.route === "native") return `[Native AI] · ${detail}`;
  return `[SpecOrigin] · ${r.route}${detail ? ` · ${detail}` : ""}`;
}

export function readLedger(dir?: string): RoutingRow[] {
  const root = dir ?? auditDir(undefined, FRAMEWORK_ROOT);
  if (!root) return [];
  const path = join(root, "routing.jsonl");
  if (!existsSync(path)) return [];
  const out: RoutingRow[] = [];
  for (const line of readFileSync(path, "utf-8").split("\n")) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line) as RoutingRow);
    } catch {
      // One corrupt line must not blank the history after it.
    }
  }
  return out;
}

export function renderText(turns: RoutingRow[], sessionLabel: string): string {
  if (turns.length === 0) {
    return `no routing records for ${sessionLabel}\n`;
  }
  const lines: string[] = [`routing — ${sessionLabel}`, ""];
  for (const t of turns) {
    const time = (t.ts ?? "").replace("T", " ").replace(/\.\d+Z$/, "");
    lines.push(`  ${time}  ${label(t)}`);
    if (t.intent_summary) lines.push(`                       ↳ ${t.intent_summary}`);
  }
  const spor = turns.filter(t => specificity(t) >= 2).length;
  const native = turns.length - spor;
  lines.push("", `  ${turns.length} turn(s) — ${spor} SpecOrigin, ${native} native`);

  // Say where the grouping came from. A Copilot session has no session id, so
  // its rows are a time-ordered stream rather than a session; presenting that as
  // a session would assert a container the data does not have.
  // Order matters: `none` must be caught before the generic non-harness branch,
  // or it renders as "session grouping: none" — which reads like a named
  // grouping source rather than the absence of one.
  const src = turns.find(t => t.session_id_source)?.session_id_source;
  if (!src || src === "none") {
    lines.push("  session grouping: none — time-ordered stream, not a session view");
  } else if (src !== "harness") {
    lines.push(`  session grouping: ${src}`);
  }
  return lines.join("\n") + "\n";
}

function main(argv: string[]): number {
  const arg = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const all = argv.includes("--all");
  const format = arg("--format") ?? "text";
  const limit = Number(arg("--limit") ?? 50);
  const session =
    arg("--session") ?? (all ? undefined : process.env.CLAUDE_CODE_SESSION_ID?.trim() || undefined);

  let rows = readLedger(arg("--audit-dir"));
  if (session) rows = rows.filter(r => r.session_id === session);

  const turns = reconcile(rows).slice(-Math.max(1, limit));
  const scope = all ? "all sessions" : session ? `session ${session}` : "ungrouped records";

  if (format === "json") {
    process.stdout.write(JSON.stringify({ scope, turns: turns.map(t => ({ ...t, label: label(t) })) }, null, 2) + "\n");
  } else {
    process.stdout.write(renderText(turns, scope));
  }
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("show-routing.ts");
if (isMain) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
