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
 */
import { readFileSync } from "node:fs";

const INSTRUCTION = `<specorigin-route-attribution>
Begin your reply with one line naming what is answering this request:

  ▸ specorigin · <planner-or-command>   — a SpecOrigin planner, skill or spor:* command handled it
  ▸ native · ungoverned                  — you answered directly; no SpecOrigin skill covers this

Default to \`native\`. Claim \`specorigin\` only when a planner, skill or command
actually ran this turn — not when you merely read framework files, and not when
you are discussing SpecOrigin. Talking about the framework is a native turn.

One line, once, at the very top. Nothing else changes about your reply.
</specorigin-route-attribution>`;

function readStdin(): string {
  try {
    return readFileSync(0, "utf-8");
  } catch {
    return "";
  }
}

function main(): number {
  // The payload is read but deliberately not echoed: it carries the operator's
  // prompt, and a hook that reflected it into context would duplicate every
  // prompt in the transcript for no gain. Parsed only so a malformed payload
  // surfaces here rather than as a puzzling downstream failure.
  const raw = readStdin();
  if (raw.trim().length > 0) {
    try {
      JSON.parse(raw);
    } catch {
      // A payload we cannot parse is not a reason to skip attribution: the
      // instruction does not depend on anything in it.
    }
  }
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
