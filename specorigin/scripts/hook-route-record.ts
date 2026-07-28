#!/usr/bin/env node
/**
 * Route-recording hooks — attribution by observation, not by asking the model.
 *
 * WHY THIS SHAPE. WP-A8 first injected an instruction on every turn asking the
 * model to announce its own route. Live testing killed it: three tests across
 * two runtimes, zero dependable indicators, while the instruction was verifiably
 * delivered in at least two of them. Delivery was never the problem; compliance
 * was. ADR-019 D3 had already said why — *"a banner is a claim by a model"* —
 * and the fix is to stop asking:
 *
 *   UserPromptSubmit  → a turn opened. Presumed unrouted.
 *   PreToolUse        → a SpecOrigin surface was actually invoked. Upgrade it.
 *
 * Both are observations of things the harness already knows. Neither costs a
 * token: they write to the ledger and print nothing, so nothing enters model
 * context. The earlier injection cost ~165 tokens per turn and accumulated in
 * the transcript for the life of a session.
 *
 * SLASH COMMANDS ARE NOT TOOL CALLS. Verified against a real session transcript:
 * typing `/spor:show` produces NO `Skill` or `SlashCommand` tool_use at all. The
 * harness EXPANDS the command into the user prompt, and the only tool that then
 * runs is whatever the body invokes (`Bash`, here). So `PreToolUse` never sees
 * the most common way an operator reaches the framework, and an earlier revision
 * of this file recorded every `/spor:*` turn as unrouted.
 *
 * The expansion leaves a structural marker in the prompt —
 * `<command-name>/spor:show</command-name>` — emitted by the harness, not typed
 * by the user, so matching it is precise rather than a prose heuristic. That
 * detection therefore belongs at UserPromptSubmit, where the prompt is.
 *
 * WHAT THIS CANNOT SEE. `PreToolUse` fires before a run exists, so it can never
 * establish `governed`, which is meaningless without the `run_id` it points at.
 * A framework dispatch is therefore recorded as `operational` — the framework
 * was engaged, no envelope asserted — and the orchestrator upgrades it to
 * `governed` from its own bootstrap once the run id exists. That upgrade is a
 * script call in a list of script calls it already makes, which is a different
 * reliability class from remembering to print a line.
 *
 * Usage (wired by the build into both runtimes' hook settings):
 *   npx tsx <framework-root>/specorigin/scripts/hook-route-record.ts --turn-open
 *   npx tsx <framework-root>/specorigin/scripts/hook-route-record.ts --tool
 *
 * Reads the hook payload as JSON on stdin. Prints NOTHING on stdout — a
 * PreToolUse hook that printed would be read as a decision, and attribution
 * must never gate (ADR-019 §Design-constraints). Exits 0 unconditionally: a
 * hook that fails the turn it was meant to describe is worse than the gap.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const LEDGER_WRITER = join(FRAMEWORK_ROOT, "specorigin", "scripts", "append-routing-ledger.ts");

/** Agents that mean "the framework is running", as opposed to any subagent. */
const FRAMEWORK_AGENTS = /^(orchestrator|[a-z][a-z0-9-]*\/plan)$/;

export interface Detection {
  route: "operational";
  command?: string;
  agent?: string;
}

/**
 * Detect a `/spor:*` invocation from the expanded prompt. The `<command-name>`
 * tag is written by the harness during expansion, so this is a structural match,
 * not a guess at what the operator meant. Talking *about* a command in prose
 * produces no tag and is correctly ignored.
 */
export function detectCommand(raw: string, payload: Record<string, unknown> = {}): Detection | null {
  // Form 1 — the EXPANDED prompt, as the model receives it. Written by the
  // harness, so matching it is structural rather than a prose heuristic.
  const tag = /<command-name>\s*\/?(spor:[a-z][a-z0-9-]*)\s*<\/command-name>/.exec(raw);
  if (tag) return { route: "operational", command: tag[1] };

  // Form 2 — the RAW prompt, as typed, and CONFIRMED to be what actually
  // arrives. A captured UserPromptSubmit payload reads:
  //
  //   {"session_id":"…","prompt_id":"…","hook_event_name":"UserPromptSubmit",
  //    "prompt":"/spor:show routing"}
  //
  // No expansion, no tag: the hook fires at submit, before the command is
  // expanded for the model. Form 1 is retained because the expanded text is
  // what a PreToolUse or transcript-side reader would see, and costs nothing.
  //
  // Anchored at the start on purpose: a prompt that merely mentions a command
  // mid-sentence is a question about the framework, not an invocation of it.
  for (const key of ["prompt", "user_prompt", "message", "text", "input"]) {
    const v = payload[key];
    if (typeof v !== "string") continue;
    const m = /^\s*\/(spor:[a-z][a-z0-9-]*)\b/.exec(v);
    if (m) return { route: "operational", command: m[1] };
  }
  return null;
}

/**
 * Decide whether a tool call is SpecOrigin doing something. Deliberately
 * narrow: reading a framework file is not the framework running, and neither is
 * discussing it. Only an actual invocation of a `spor:*` surface or a dispatch
 * to the conductor or a planner counts.
 */
export function detect(payload: Record<string, unknown>): Detection | null {
  const tool = String(payload.tool_name ?? "");
  const input = (payload.tool_input ?? {}) as Record<string, unknown>;

  if (tool === "Skill" || tool === "SlashCommand") {
    const name = String(input.skill ?? input.command ?? "").replace(/^\//, "");
    if (/^spor:[a-z][a-z0-9-]*$/.test(name)) return { route: "operational", command: name };
    return null;
  }

  if (tool === "Agent" || tool === "Task") {
    const agent = String(input.subagent_type ?? input.agent ?? "");
    if (FRAMEWORK_AGENTS.test(agent)) return { route: "operational", agent };
    return null;
  }

  return null;
}

function turnId(payload: Record<string, unknown>): string {
  for (const k of ["turn_id", "message_id", "request_id", "prompt_id"]) {
    const v = payload[k];
    if (typeof v === "string" && v.length > 0) return v;
  }
  // Session-scoped fallback. Coarser than a real turn id, but a record with no
  // reconciliation key cannot be superseded, and that is worse than a coarse one.
  return `t-${payload.session_id ?? "anon"}`;
}

/**
 * Append a record. Failure is swallowed on purpose: a missing row is a gap in
 * the ledger, a thrown error is a broken turn, and an observational hook must
 * never be able to cause the second.
 */
function append(record: Record<string, unknown>): void {
  const dir = mkdtempSync(join(tmpdir(), "spor-route-"));
  try {
    const file = join(dir, "record.json");
    writeFileSync(file, JSON.stringify(record));
    const override = process.env.SPECORIGIN_AUDIT_DIR?.trim();
    const args = override ? [LEDGER_WRITER, file, "--audit-dir", override] : [LEDGER_WRITER, file];
    execFileSync("npx", ["tsx", ...args], { stdio: "ignore" });
  } catch {
    // Deliberate. See above.
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let rawPayload = "";

function readPayload(): Record<string, unknown> {
  try {
    rawPayload = readFileSync(0, "utf-8");
    if (rawPayload.trim().length === 0) return {};
    return JSON.parse(rawPayload) as Record<string, unknown>;
  } catch {
    // The raw text is retained even when it is not valid JSON: the command
    // marker is findable either way, and losing detection to a parse failure
    // would be the silent-gap failure this ledger exists to prevent.
    return {};
  }
}

function main(argv: string[]): number {
  const payload = readPayload();

  // Diagnostic. Two assumptions about where a slash command becomes visible
  // have now been wrong, so the payload shape is captured rather than guessed
  // at a third time. Writes the most recent payload only; delete the file (or
  // this block) once the shape is settled.
  if (process.env.SPECORIGIN_HOOK_DEBUG) {
    try {
      const dir = process.env.SPECORIGIN_AUDIT_DIR?.trim() ?? process.env.SPECORIGIN_HOOK_DEBUG;
      // Per EVENT, not one shared file. The first attempt wrote a single path
      // from every hook, so PreToolUse overwrote UserPromptSubmit and the
      // capture answered a question nobody had asked.
      const ev = String(payload.hook_event_name ?? (argv.includes("--tool") ? "PreToolUse" : "UserPromptSubmit"));
      writeFileSync(join(dir, `hook-payload.${ev}.debug.json`), rawPayload || "{}");
    } catch {
      // A diagnostic must never break the thing it is diagnosing.
    }
  }

  if (argv.includes("--turn-open")) {
    const turn = turnId(payload);
    // A slash command is visible HERE and nowhere else — the harness expands it
    // into the prompt rather than issuing a tool call, so PreToolUse never sees
    // it. Record it as the invocation it is; otherwise record the presumption.
    const cmd = detectCommand(rawPayload, payload);
    if (cmd) {
      append({ ...cmd, turn_id: turn });
      return 0;
    }
    // Every turn leaves a row, whether or not the framework ever touches it.
    // This is what makes turn coverage complete rather than framework-only.
    append({ route: "native", reason: "unclassified-at-submit", turn_id: turn });
    return 0;
  }

  if (argv.includes("--tool")) {
    const hit = detect(payload);
    if (hit) append({ ...hit, turn_id: turnId(payload) });
    return 0;
  }

  // No mode flag: do nothing rather than guess. Guessing here would write
  // records nobody asked for, into a file whose value is that it is truthful.
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("hook-route-record.ts");
if (isMain) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch {
    process.exit(0);
  }
}
