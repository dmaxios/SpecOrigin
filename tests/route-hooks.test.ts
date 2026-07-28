#!/usr/bin/env node
/**
 * Route-recording hooks + statusline (WP-A8 / ADR-019 D3, D4).
 *
 * The mechanism under test replaced an earlier one that asked the model to
 * announce its own route. That failed live on both runtimes while the
 * instruction was verifiably delivered, so the properties that matter here are
 * the ones that made the replacement worth making:
 *
 *   1. SILENCE. Both hooks print nothing. Anything on stdout would enter model
 *      context (a token cost per turn, which is what we just removed) and, on
 *      PreToolUse, would be read as a gating decision — and attribution must
 *      never gate.
 *   2. NARROWNESS. Reading a framework file is not the framework running.
 *      Over-detection would make the indicator meaningless in the direction
 *      that matters: claiming SpecOrigin when it did nothing.
 *   3. NEVER FAILING A TURN. Exit 0 against malformed and empty payloads.
 *
 * Detection is negative-tested at least as hard as it is positive-tested; a
 * detector shown only matching input is the vacuous gate ADR-014 found.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { detect, detectCommand } from "../specorigin/scripts/hook-route-record";
import { render } from "../specorigin/scripts/statusline-route";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const HOOK = join(REPO_ROOT, "specorigin", "scripts", "hook-route-record.ts");
const HOOKS_YAML = join(REPO_ROOT, "specorigin", "hooks.yaml");
const HOOKS_SCHEMA = join(REPO_ROOT, "specorigin", "schemas", "Hooks.schema.yaml");
const CLAUDE_SETTINGS = join(REPO_ROOT, ".claude", "settings.json");
const COPILOT_HOOKS = join(REPO_ROOT, ".github", "hooks", "specorigin.json");

const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }
function check(c: boolean, m: string): void { c ? ok(m) : fail(m); }

function runHook(mode: string, stdin: string, auditDir: string): { status: number; stdout: string } {
  try {
    const stdout = execFileSync("npx", ["tsx", HOOK, mode], {
      input: stdin,
      encoding: "utf-8",
      env: { ...process.env, SPECORIGIN_AUDIT_DIR: auditDir },
    });
    return { status: 0, stdout };
  } catch (err) {
    const e = err as { status?: number; stdout?: string };
    return { status: e.status ?? 1, stdout: e.stdout ?? "" };
  }
}

function rows(dir: string): Record<string, unknown>[] {
  const p = join(dir, "routing.jsonl");
  if (!existsSync(p)) return [];
  return readFileSync(p, "utf-8").split("\n").filter(Boolean).map(l => JSON.parse(l));
}

process.stderr.write("\nWP-A8: route-recording hooks\n");

// --- silence: nothing may reach model context -----------------------------
{
  const sb = mkdtempSync(join(tmpdir(), "spor-silent-"));
  for (const mode of ["--turn-open", "--tool"]) {
    const r = runHook(mode, JSON.stringify({ tool_name: "Skill", tool_input: { skill: "spor:build" } }), sb);
    check(r.stdout === "", `${mode} prints nothing — no token cost, and no output PreToolUse could read as a decision`);
    check(r.status === 0, `${mode} exits 0`);
  }
  rmSync(sb, { recursive: true, force: true });
}

// --- never fails a turn ---------------------------------------------------
{
  const sb = mkdtempSync(join(tmpdir(), "spor-robust-"));
  for (const [label, payload] of [["malformed", "{nope"], ["empty", ""]] as const) {
    check(runHook("--turn-open", payload, sb).status === 0,
      `exits 0 on a ${label} payload — an observational hook must not break the turn`);
  }
  rmSync(sb, { recursive: true, force: true });
}

// --- turn coverage is unconditional ---------------------------------------
{
  const sb = mkdtempSync(join(tmpdir(), "spor-open-"));
  runHook("--turn-open", JSON.stringify({ session_id: "s1", turn_id: "t1" }), sb);
  const [rec] = rows(sb);
  check(!!rec, "a turn the framework never touches still leaves a row");
  check(rec?.route === "native" && rec?.reason === "unclassified-at-submit",
    "recorded as a pre-turn presumption, not a verdict it cannot yet reach");
  check(rec?.turn_id === "t1", "carries turn_id so a later record can supersede it");
  rmSync(sb, { recursive: true, force: true });
}

// --- detection: positive --------------------------------------------------
{
  const cases: [string, Record<string, unknown>, string][] = [
    ["a spor:* skill", { tool_name: "Skill", tool_input: { skill: "spor:build" } }, "spor:build"],
    ["a spor:* slash command", { tool_name: "SlashCommand", tool_input: { command: "/spor:show" } }, "spor:show"],
  ];
  for (const [label, payload, expected] of cases) {
    const d = detect(payload);
    check(d?.route === "operational" && d?.command === expected, `detects ${label}`);
  }
  for (const agent of ["orchestrator", "re/plan", "arch/plan"]) {
    const d = detect({ tool_name: "Agent", tool_input: { subagent_type: agent } });
    check(d?.route === "operational" && d?.agent === agent, `detects a dispatch to ${agent}`);
  }
}

// --- slash commands are detected at prompt time, not tool time ------------
{
  // Verified against a real session transcript: typing `/spor:show` produces NO
  // Skill or SlashCommand tool_use. The harness expands the command into the
  // prompt, so PreToolUse never sees the most common route into the framework —
  // an earlier revision recorded every /spor:* turn as unrouted.
  const expanded =
    '{"prompt":"<command-message>spor:show</command-message>\\n<command-name>/spor:show</command-name>\\n<command-args>routing</command-args>"}';
  const d = detectCommand(expanded);
  check(d?.route === "operational" && d?.command === "spor:show",
    "a slash-command expansion is detected from the prompt");

  check(detectCommand('{"prompt":"<command-name>spor:build</command-name>"}')?.command === "spor:build",
    "the leading slash is optional in the marker");

  // UserPromptSubmit fires at SUBMIT time, which may precede expansion — so the
  // hook can see the command verbatim with no tag anywhere. Both forms must
  // work; assuming only one is what left every /spor:* turn unrouted twice.
  // Verbatim from a captured UserPromptSubmit payload — this is the shape that
  // actually arrives, not a reconstruction. Two guesses about it were wrong.
  const realPayload = {
    session_id: "c165bc47-77ee-4ee6-acd8-a359d2c1f77c",
    prompt_id: "c948d1ea-afcc-4ea4-b56e-c9595613cde7",
    hook_event_name: "UserPromptSubmit",
    permission_mode: "auto",
    prompt: "/spor:show routing",
  };
  check(detectCommand("{}", realPayload)?.command === "spor:show",
    "the real captured UserPromptSubmit payload is detected — raw prompt, no expansion");

  // The tag is written by the harness, never typed, so prose about a command
  // must not trigger. This is the over-claiming direction.
  for (const [label, raw] of [
    ["prose mentioning a command", '{"prompt":"what does /spor:show do?"}'],
    ["a non-framework command", '{"prompt":"<command-name>/clear</command-name>"}'],
    ["a lookalike name", '{"prompt":"<command-name>/sporadic</command-name>"}'],
    ["no prompt at all", "{}"],
  ] as const) {
    check(detectCommand(raw, JSON.parse(raw)) === null, `does NOT detect ${label}`);
  }

  // Anchoring is what keeps the raw form precise: a command named mid-sentence
  // is a question about the framework, not an invocation of it.
  check(detectCommand("{}", { prompt: "explain what /spor:build does" }) === null,
    "a command mentioned mid-prompt is not treated as an invocation");
}

// --- the turn-open hook records the command rather than a presumption -----
{
  const sb = mkdtempSync(join(tmpdir(), "spor-cmd-"));
  runHook("--turn-open",
    '{"session_id":"s9","turn_id":"t9","prompt":"<command-name>/spor:build</command-name>"}', sb);
  const [rec] = rows(sb);
  check(rec?.route === "operational" && rec?.command === "spor:build",
    "a /spor:* turn is recorded as operational at submit, not left unrouted");
  rmSync(sb, { recursive: true, force: true });
}

// --- detection: negative, and this is the half that matters ---------------
{
  // Over-detection is the dangerous direction: claiming SpecOrigin ran when it
  // did not is ADR-014's vacuous gate at the turn layer.
  const nonEvents: [string, Record<string, unknown>][] = [
    ["reading a framework file", { tool_name: "Read", tool_input: { file_path: "specorigin/orchestrator/orchestrator.md" } }],
    ["grepping the framework", { tool_name: "Grep", tool_input: { pattern: "spor:" } }],
    ["a bash command mentioning spor", { tool_name: "Bash", tool_input: { command: "echo spor:build" } }],
    ["a non-framework skill", { tool_name: "Skill", tool_input: { skill: "dataviz" } }],
    ["a non-framework subagent", { tool_name: "Agent", tool_input: { subagent_type: "general-purpose" } }],
    ["a skill merely named like one", { tool_name: "Skill", tool_input: { skill: "sporadic" } }],
    ["an empty payload", {}],
  ];
  for (const [label, payload] of nonEvents) {
    check(detect(payload) === null, `does NOT claim SpecOrigin for ${label}`);
  }
}

// --- an observed invocation is recorded -----------------------------------
{
  const sb = mkdtempSync(join(tmpdir(), "spor-tool-"));
  runHook("--turn-open", JSON.stringify({ session_id: "s2", turn_id: "t2" }), sb);
  runHook("--tool", JSON.stringify({ session_id: "s2", turn_id: "t2", tool_name: "Skill", tool_input: { skill: "spor:build" } }), sb);
  const all = rows(sb);
  check(all.length === 2, `both rows land (${all.length})`);
  check(all[1]?.route === "operational" && all[1]?.command === "spor:build",
    "the invocation is recorded as operational");
  check(all[0]?.turn_id === all[1]?.turn_id,
    "same turn_id — the later row supersedes the presumption for that turn");
  rmSync(sb, { recursive: true, force: true });
}

// --- no mode flag writes nothing ------------------------------------------
{
  const sb = mkdtempSync(join(tmpdir(), "spor-nomode-"));
  runHook("", JSON.stringify({ session_id: "s3" }), sb);
  check(rows(sb).length === 0, "without a mode flag the hook writes nothing rather than guessing");
  rmSync(sb, { recursive: true, force: true });
}

// --- statusline renders mechanically --------------------------------------
{
  check(render(null) === "[Native AI] · no route recorded",
    "never blanks — an absent indicator would read as nothing to report");
  check(render({ route: "native", reason: "unclassified-at-submit" }) === "[Native AI] · unrouted",
    "the presumption renders as `unrouted`, not as a verdict");
  check(render({ route: "operational", command: "spor:build" }) === "[SpecOrigin] · operational · spor:build",
    "an observed command renders — the case the injected instruction missed entirely");
  check(render({ route: "governed", planner: "re/plan" }) === "[SpecOrigin] · governed · re/plan",
    "a governed turn renders with its planner");
}

// --- declaration + emission ------------------------------------------------
{
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(yaml.load(readFileSync(HOOKS_SCHEMA, "utf-8")) as object);
  const doc = yaml.load(readFileSync(HOOKS_YAML, "utf-8")) as { hooks: { id: string; event: string }[] };
  check(validate(doc) === true, "hooks.yaml validates against Hooks.schema.yaml");
  check(doc.hooks.some(h => h.event === "UserPromptSubmit") && doc.hooks.some(h => h.event === "PreToolUse"),
    "both lifecycle events are declared");

  const c = JSON.parse(readFileSync(COPILOT_HOOKS, "utf-8"));
  check(!Array.isArray(c.hooks), "Copilot hooks is an event map — the shape VS Code actually reads");
  check(!!c.hooks?.UserPromptSubmit && !!c.hooks?.PreToolUse, "Copilot receives both hooks");

  const s = JSON.parse(readFileSync(CLAUDE_SETTINGS, "utf-8"));
  check(!!s.hooks?.UserPromptSubmit && !!s.hooks?.PreToolUse, "Claude Code receives both hooks");
  check(s.statusLine?.type === "command", "the statusline is wired");
  check(Array.isArray(s.permissions?.allow) && s.permissions.allow.length > 0,
    "hand-managed `permissions` survives emission — settings.json is merged, not generated");
}

// --- the model-facing surface is gone -------------------------------------
{
  // The point of this work package: attribution no longer costs tokens or
  // depends on compliance. A stray include would silently reintroduce both.
  const orch = readFileSync(join(REPO_ROOT, "specorigin", "orchestrator", "orchestrator.md"), "utf-8");
  check(!orch.includes("route-attribution.md"), "orchestrator no longer includes the banner template");
  check(orch.includes("append-routing-ledger.ts"),
    "orchestrator still records `governed` — the run_id is the one fact hooks cannot observe");
  check(!existsSync(join(REPO_ROOT, "specorigin", "templates", "route-attribution.md")),
    "the banner template is deleted, not merely unreferenced");
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
