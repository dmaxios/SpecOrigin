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
 * ASYMMETRY — NARROWER THAN "CLAUDE CODE". Verified 2026-07-28: the terminal CLI
 * renders `statusLine`; **the VS Code extension does not**
 * (anthropics/claude-code#55643, feature request open). VS Code agent mode
 * (Copilot) has no equivalent either. So the line does not fall between Claude
 * Code and Copilot as this file first claimed — it runs THROUGH Claude Code,
 * between terminal and IDE, and the indicator is invisible in an IDE session.
 *
 * That is uncomfortable rather than incidental: it means the dependable display
 * is absent on a surface where development actually happens, and a blank
 * indicator reads as "nothing to report" — the exact false negative ADR-019
 * exists to remove. The RECORD layer is unaffected and complete everywhere; only
 * the live display is surface-bound. Stated in
 * docs/methodology/route-attribution.md so no reader infers parity.
 *
 * Usage (wired into .claude/settings.json `statusLine` by the build):
 *   npx tsx <framework-root>/specorigin/scripts/statusline-route.ts
 *
 * Reads the statusline payload as JSON on stdin, prints one line on stdout.
 * Exits 0 unconditionally: a statusline that errors is a statusline that
 * disappears, and a disappearing indicator reads as "nothing to report" —
 * exactly the false negative this whole ADR exists to remove.
 *
 * The "never disappear" guarantee starts only once this module is LOADED. If the
 * configured command cannot resolve the module at all — a relative path invoked
 * from another CWD — nothing here runs and the catch below cannot fire. That is
 * why the build anchors every emitted command to the project dir rather than
 * relying on this fallback.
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
  agent?: string;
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
    rec.planner ?? rec.agent ?? rec.command ?? rec.skill ?? rec.run_id ?? rec.reason ?? rec.route;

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
