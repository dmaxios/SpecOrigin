#!/usr/bin/env node
/**
 * UserPromptSubmit hook — put a route indicator on EVERY response.
 *
 * The problem this closes: `orchestrator.md` and the `spor:*` commands can only
 * announce their own route, so they announce nothing on turns where the
 * framework was never in the loop — which is most turns. ADR-019 D2 calls that
 * case 3 and defers it to a harness hook. This is that hook.
 *
 * Runtime coverage: `UserPromptSubmit` exists under the same name in Claude Code
 * and in VS Code agent mode (Copilot), so this is declared `runtime: both` in
 * specorigin/hooks.yaml and needs no name translation. Runtimes without a hook
 * surface degrade to framework-turn-only attribution — exposed, not hidden, per
 * ADR-001 §Runtime-Neutrality.
 *
 * WHAT THIS CAN AND CANNOT GUARANTEE — read before trusting it:
 *   `UserPromptSubmit` is observational. Only `PreToolUse` can make
 *   access-control decisions; every other event can inject context and observe,
 *   and cannot compel. So this hook GUARANTEES that the instruction reaches
 *   every turn, and does NOT guarantee the model obeys it on every turn.
 *
 *   That asymmetry is why the injected text below states the default as
 *   `native` rather than asking the model to work out which class applies:
 *   the framework announces itself when it acts, so the only judgement left is
 *   "did SpecOrigin handle this", and the safe failure direction is to
 *   under-claim. A missed indicator reads as an ordinary answer. A wrongly
 *   claimed `specorigin` would be the vacuous-gate failure ADR-014 found —
 *   absence of governance rendered as presence of it.
 *
 * Observational also means this can never block a turn, which is ADR-019's
 * §Design-constraints requirement: attribution records, it does not gate.
 *
 * Usage (wired by the build into both runtimes' hook settings):
 *   npx tsx <framework-root>/specorigin/scripts/hook-turn-indicator.ts
 *
 * Reads the hook payload as JSON on stdin; writes the context to inject on
 * stdout. Exits 0 unconditionally — a hook that fails a turn because it could
 * not describe the turn would be worse than the gap it closes.
 *
 * TWO JOBS, and only one of them depends on the model:
 *
 *   1. INJECT the instruction (best-effort — see the caveat above).
 *   2. WRITE a record, unconditionally and mechanically. This is the half that
 *      cannot be ignored, and it is what makes turn coverage COMPLETE rather
 *      than framework-only: every turn leaves a row, whether or not the
 *      framework touched it and whether or not the model obeyed the
 *      instruction. The record is written with `reason:
 *      unclassified-at-submit`, because at submit time nothing knows yet what
 *      will answer; a framework record for the same `turn_id` supersedes it.
 */
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const LEDGER_WRITER = join(FRAMEWORK_ROOT, "specorigin", "scripts", "append-routing-ledger.ts");

const INSTRUCTION = `<specorigin-route-attribution>
Begin your reply with one line naming what is answering this request:

  ▸ [SpecOrigin] · <planner-or-command>  — a SpecOrigin planner, skill or spor:* command handled it
  ▸ [Native AI] · ungoverned             — you answered directly; no SpecOrigin skill covers this

Default to \`[Native AI]\`. Claim \`[SpecOrigin]\` only when a planner, skill or
command actually ran this turn — not when you merely read framework files, and
not when you are discussing SpecOrigin. Talking about the framework is a native
turn.

One line, once, at the very top. Nothing else changes about your reply.
</specorigin-route-attribution>`;

function readStdin(): string {
  try {
    return readFileSync(0, "utf-8");
  } catch {
    return "";
  }
}

/**
 * Derive a turn id. The payload may carry one under any of several names
 * depending on runtime and version; falling back to a timestamp keeps the
 * reconciliation key present rather than absent, which matters more than it
 * being pretty — a record with no turn_id cannot be superseded.
 */
function turnId(payload: Record<string, unknown>): string {
  for (const k of ["turn_id", "message_id", "request_id", "prompt_id"]) {
    const v = payload[k];
    if (typeof v === "string" && v.length > 0) return v;
  }
  return `t-${Date.now()}-${process.pid}`;
}

/**
 * Write the turn's record. Failure here is swallowed on purpose: a missing row
 * is a gap in the ledger, whereas a thrown error is a broken turn, and the
 * whole point of an observational hook is that it cannot break the turn.
 */
function writeRecord(payload: Record<string, unknown>): void {
  const dir = mkdtempSync(join(tmpdir(), "spor-turn-"));
  const file = join(dir, "record.json");
  try {
    writeFileSync(
      file,
      JSON.stringify({
        route: "native",
        reason: "unclassified-at-submit",
        turn_id: turnId(payload),
      }),
    );
    // SPECORIGIN_AUDIT_DIR exists so tests can sandbox this unconditional
    // write. It is honoured in production too: a caller that knows its audit
    // dir should be able to say so without the hook re-resolving it.
    const override = process.env.SPECORIGIN_AUDIT_DIR?.trim();
    const args = override
      ? [LEDGER_WRITER, file, "--audit-dir", override]
      : [LEDGER_WRITER, file];
    execFileSync("npx", ["tsx", ...args], { stdio: "ignore" });
  } catch {
    // Deliberate. See above.
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function main(): number {
  // The payload is read but deliberately not echoed into context: it carries the
  // operator's prompt, and reflecting it would duplicate every prompt in the
  // transcript for no gain.
  const raw = readStdin();
  let payload: Record<string, unknown> = {};
  if (raw.trim().length > 0) {
    try {
      payload = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      // A payload we cannot parse is not a reason to skip attribution: neither
      // job below depends on anything in it.
    }
  }
  writeRecord(payload);
  process.stdout.write(INSTRUCTION + "\n");
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("hook-turn-indicator.ts");
if (isMain) {
  // Never non-zero. See the header: a hook that fails the turn it was meant to
  // describe trades a missing label for a broken session.
  try {
    process.exit(main());
  } catch {
    process.exit(0);
  }
}

export { INSTRUCTION };
