#!/usr/bin/env node
/**
 * Routing view (WP-A3).
 *
 * A3 was demoted once and promoted twice, and the reasons matter for what this
 * test guards:
 *
 *   - Demoted because a grouped session view over PARTIAL turn coverage asserts
 *     a completeness it does not have. WP-A8's unconditional hook write removed
 *     that objection.
 *   - Promoted again because the live statusline renders only in the Claude Code
 *     terminal CLI — not in the VS Code extension, not in Copilot. On those
 *     surfaces this view is the ONLY attribution an operator ever sees.
 *
 * So the properties under test are the ones that would make it lie:
 *   1. Reconciliation picks the most specific record per turn. Getting this
 *      backwards would render a governed run as unrouted, or worse, an unrouted
 *      turn as governed.
 *   2. No record is silently dropped, including rows with no turn_id.
 *   3. A stream with no session ids is not presented as a session view — that
 *      would assert a container the data does not have.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { reconcile, specificity, label, renderText, type RoutingRow } from "../specorigin/scripts/show-routing";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SCRIPT = join(REPO_ROOT, "specorigin", "scripts", "show-routing.ts");

const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }
function check(c: boolean, m: string): void { c ? ok(m) : fail(m); }

const OPEN = (t: string, ts: string): RoutingRow =>
  ({ ts, route: "native", reason: "unclassified-at-submit", turn_id: t, session_id: "s1", session_id_source: "harness" });

process.stderr.write("\nWP-A3: routing view\n");

// --- specificity ordering -------------------------------------------------
{
  check(specificity({ route: "native", reason: "unclassified-at-submit" }) === 0,
    "the pre-turn presumption ranks below every verdict");
  const order = ["native", "operational", "standalone", "governed"].map(r => specificity({ route: r }));
  check(order.every((v, i) => i === 0 || v > order[i - 1]),
    "governed > standalone > operational > native");
}

// --- reconciliation: the upgrade path -------------------------------------
{
  const turns = reconcile([
    OPEN("t1", "2026-07-28T10:00:00Z"),
    { ts: "2026-07-28T10:00:05Z", route: "operational", agent: "orchestrator", turn_id: "t1", session_id: "s1" },
    { ts: "2026-07-28T10:00:09Z", route: "governed", planner: "re/plan", run_id: "r1", turn_id: "t1", session_id: "s1" },
  ]);
  check(turns.length === 1, "three records for one turn collapse to one row");
  check(turns[0].route === "governed", "the most specific record wins");
  check(label(turns[0]) === "[SpecOrigin] · governed · re/plan", "and renders as governed");
}

// --- reconciliation must not downgrade ------------------------------------
{
  // Order matters: a late-arriving presumption must not overwrite a verdict.
  // Getting this backwards would render a governed run as unrouted.
  const turns = reconcile([
    { ts: "2026-07-28T10:00:05Z", route: "governed", planner: "re/plan", run_id: "r1", turn_id: "t2" },
    OPEN("t2", "2026-07-28T10:00:00Z"),
  ]);
  check(turns[0].route === "governed", "a later, less specific record does not overwrite a verdict");
}

// --- an untouched turn stays untouched ------------------------------------
{
  const turns = reconcile([OPEN("t3", "2026-07-28T10:00:00Z")]);
  check(label(turns[0]) === "[Native AI] · unrouted",
    "a turn holding only the hook's presumption renders as unrouted, not as a native verdict");
}

// --- nothing is dropped ---------------------------------------------------
{
  // Rows with no turn_id cannot be grouped. Dropping them to tidy the output
  // would be the ledger lying by omission.
  const turns = reconcile([
    { ts: "2026-07-28T10:00:00Z", route: "native", reason: "no-scope-match" },
    { ts: "2026-07-28T10:00:01Z", route: "native", reason: "framework-question" },
  ]);
  check(turns.length === 2, "records with no turn_id each keep their own row");
}

// --- the view does not overclaim grouping ---------------------------------
{
  const noSession = renderText(
    [{ ts: "2026-07-28T10:00:00Z", route: "operational", command: "spor:show", session_id_source: "none" }],
    "ungrouped records",
  );
  check(/time-ordered stream, not a session view/.test(noSession),
    "records without a session id are labelled a stream, not presented as a session");

  const actions = renderText(
    [{ ts: "2026-07-28T10:00:00Z", route: "operational", command: "spor:show", session_id_source: "actions-run" }],
    "session x",
  );
  check(/session grouping: actions-run/.test(actions),
    "a non-harness grouping source is named rather than passed off as a session");
}

// --- counts ---------------------------------------------------------------
{
  const out = renderText(
    [
      OPEN("a", "2026-07-28T10:00:00Z"),
      { ts: "2026-07-28T10:01:00Z", route: "operational", command: "spor:build" },
      { ts: "2026-07-28T10:02:00Z", route: "governed", planner: "re/plan", run_id: "r1" },
    ],
    "session s1",
  );
  check(/3 turn\(s\) — 2 SpecOrigin, 1 native/.test(out), "the summary counts SpecOrigin vs native turns");
}

// --- end to end over a real ledger file -----------------------------------
{
  const sb = mkdtempSync(join(tmpdir(), "spor-show-"));
  writeFileSync(
    join(sb, "routing.jsonl"),
    [
      JSON.stringify(OPEN("t1", "2026-07-28T10:00:00Z")),
      JSON.stringify({ ts: "2026-07-28T10:00:05Z", route: "operational", command: "spor:build", turn_id: "t1", session_id: "s1" }),
      "{ this line is corrupt",
      JSON.stringify(OPEN("t2", "2026-07-28T10:01:00Z")),
    ].join("\n") + "\n",
  );
  const out = execFileSync("npx", ["tsx", SCRIPT, "--all", "--audit-dir", sb], { encoding: "utf-8" });
  check(/spor:build/.test(out), "renders the reconciled turn from a real file");
  check(/2 turn\(s\)/.test(out), "a corrupt line is skipped without losing the rows around it");

  const json = JSON.parse(execFileSync("npx", ["tsx", SCRIPT, "--all", "--audit-dir", sb, "--format", "json"], { encoding: "utf-8" }));
  check(Array.isArray(json.turns) && json.turns[0].label, "--format json emits turns with their rendered label");
  rmSync(sb, { recursive: true, force: true });
}

// --- empty ledger ---------------------------------------------------------
{
  const sb = mkdtempSync(join(tmpdir(), "spor-empty-"));
  const out = execFileSync("npx", ["tsx", SCRIPT, "--all", "--audit-dir", sb], { encoding: "utf-8" });
  check(/no routing records/.test(out), "an empty ledger says so rather than rendering an empty session");
  rmSync(sb, { recursive: true, force: true });
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
