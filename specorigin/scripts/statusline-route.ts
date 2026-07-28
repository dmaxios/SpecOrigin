#!/usr/bin/env node
/**
 * Statusline renderer — the route indicator the model cannot forget.
 *
 * WHY THIS EXISTS. WP-A8 first tried to put the indicator in the response by
 * injecting an instruction on every turn. Live testing killed that: on Claude
 * Code the indicator arrived after tool calls or not at all, on a `spor:*`
 * command it never appeared despite the command file carrying the instruction,
 * and on Copilot nothing appeared. The instruction was delivered and ignored.
 *
 * ADR-019 D3 had already said why: *"A banner is a claim by a model. Bind
 * attribution to a file instead."* A statusline is the visible counterpart of
 * that principle — the HARNESS renders it from a file, every turn, with no model
 * involvement and therefore no compliance to fail.
 *
 * The trade, stated plainly: this sits in the UI chrome rather than inside the
 * reply text. It is per-turn and unmissable; it is not the first line of the
 * response. That is the compromise the live tests forced.
 *
 * ASYMMETRY. Claude Code has a statusline; VS Code agent mode does not expose
 * an equivalent to promptware. So the dependable indicator is Claude-only, and
 * Copilot keeps the best-effort injected instruction. Per ADR-001
 * §Runtime-Neutrality the asymmetry is exposed rather than papered over —
 * see the GitHub issue tracking the Copilot side.
 *
 * Usage (wired into .claude/settings.json `statusLine` by the build):
 *   npx tsx <framework-root>/specorigin/scripts/statusline-route.ts
 *
 * Reads the statusline payload as JSON on stdin, prints one line on stdout.
 * Exits 0 unconditionally: a statusline that errors is a statusline that
 * disappears, and a disappearing indicator reads as "nothing to report" —
 * exactly the false negative this whole ADR exists to remove.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { auditDir } from "./append-routing-ledger";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");

interface Record_ {
  route?: string;
  session_id?: string;
  turn_id?: string;
  reason?: string;
  planner?: string;
  command?: string;
  skill?: string;
  run_id?: string;
}

/**
 * The most recent record for this session, if any. Session-filtered so a
 * statusline never shows another session's route — the file is shared across
 * every session in the workspace.
 */
function latest(sessionId?: string): Record_ | null {
  const dir = auditDir(undefined, FRAMEWORK_ROOT);
  if (!dir) return null;
  const path = join(dir, "routing.jsonl");
  if (!existsSync(path)) return null;
  const lines = readFileSync(path, "utf-8").split("\n").filter(l => l.length > 0);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const rec = JSON.parse(lines[i]) as Record_;
      if (!sessionId || !rec.session_id || rec.session_id === sessionId) return rec;
    } catch {
      // A corrupt line is skipped rather than fatal: one bad row must not
      // blank the indicator for every subsequent turn.
    }
  }
  return null;
}

export function render(rec: Record_ | null): string {
  if (!rec || !rec.route) return "[Native AI] · no route recorded";

  // `unclassified-at-submit` is the hook's pre-turn presumption, not a verdict.
  // Rendering it as a plain native claim would overstate what is known; saying
  // "unrouted so far" is the honest reading, and it is also the common case —
  // most turns never reach the framework.
  if (rec.reason === "unclassified-at-submit") {
    return "[Native AI] · unrouted";
  }

  const detail =
    rec.planner ?? rec.command ?? rec.skill ?? rec.run_id ?? rec.reason ?? rec.route;

  if (rec.route === "native") return `[Native AI] · ${detail}`;
  return `[SpecOrigin] · ${rec.route} · ${detail}`;
}

function main(): number {
  let sessionId: string | undefined;
  try {
    const raw = readFileSync(0, "utf-8");
    if (raw.trim().length > 0) {
      const payload = JSON.parse(raw) as { session_id?: string };
      sessionId = payload.session_id;
    }
  } catch {
    // No payload, or an unreadable one. Fall back to the env probe below.
  }
  sessionId ??= process.env.CLAUDE_CODE_SESSION_ID?.trim() || undefined;

  process.stdout.write(render(latest(sessionId)) + "\n");
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("statusline-route.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch {
    // See the header: never disappear.
    process.stdout.write("[Native AI] · no route recorded\n");
    process.exit(0);
  }
}
