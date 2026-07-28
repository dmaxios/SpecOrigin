#!/usr/bin/env node
/**
 * Turn-indicator hook test (WP-A8 / ADR-019 D2 case 3).
 *
 * The hook's job is to reach EVERY turn, including the ones the framework never
 * touches. Two properties therefore matter more than its output:
 *
 *   1. It never fails a turn. UserPromptSubmit is observational; a hook that
 *      exits non-zero on a payload it dislikes would trade a missing label for
 *      a broken session. Exit 0 is asserted against malformed and empty input,
 *      not just the happy path.
 *   2. Its default is `native`. The instruction must bias toward under-claiming,
 *      because a wrongly claimed `specorigin` is the vacuous-gate failure
 *      ADR-014 found — absence of governance rendered as presence of it.
 *
 * Also pins the emission contract, whose failure mode is silent and expensive:
 * .claude/settings.json is shared with a hand-managed `permissions` block, and
 * a build that generated the whole file would delete an operator's allowlist.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const HOOK = join(REPO_ROOT, "specorigin", "scripts", "hook-turn-indicator.ts");
const HOOKS_YAML = join(REPO_ROOT, "specorigin", "hooks.yaml");
const HOOKS_SCHEMA = join(REPO_ROOT, "specorigin", "schemas", "Hooks.schema.yaml");
const CLAUDE_SETTINGS = join(REPO_ROOT, ".claude", "settings.json");
const COPILOT_HOOKS = join(REPO_ROOT, ".github", "hooks", "specorigin.json");

const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }
function check(c: boolean, m: string): void { c ? ok(m) : fail(m); }

function runHook(stdin: string): { status: number; stdout: string } {
  try {
    const stdout = execFileSync("npx", ["tsx", HOOK], { input: stdin, encoding: "utf-8" });
    return { status: 0, stdout };
  } catch (err) {
    const e = err as { status?: number; stdout?: string };
    return { status: e.status ?? 1, stdout: e.stdout ?? "" };
  }
}

process.stderr.write("\nWP-A8: turn-indicator hook\n");

// --- never fails a turn ---------------------------------------------------
for (const [label, payload] of [
  ["a well-formed payload", JSON.stringify({ session_id: "abc", prompt: "explain this file" })],
  ["a malformed payload", "{not json at all"],
  ["empty stdin", ""],
] as const) {
  const r = runHook(payload);
  check(r.status === 0, `exits 0 on ${label} — observational hooks must not break the turn`);
  check(r.stdout.includes("specorigin-route-attribution"),
    `emits the instruction on ${label}`);
}

// --- the instruction says the right thing ---------------------------------
{
  const { stdout } = runHook("{}");
  check(stdout.includes("▸ specorigin") && stdout.includes("▸ native"),
    "offers both indicator forms");
  check(/Default to .native./.test(stdout),
    "defaults to native — the safe failure direction is under-claiming");
  check(/Talking about the framework is a native turn/.test(stdout),
    "excludes discussing SpecOrigin from claiming specorigin — the likeliest false positive");
  check(!/block|refuse|do not answer/i.test(stdout),
    "never instructs the model to withhold an answer — attribution records, it does not gate");
}

// --- the payload is not echoed back into context --------------------------
{
  const secret = "PROMPT-BODY-SHOULD-NOT-APPEAR";
  const { stdout } = runHook(JSON.stringify({ prompt: secret }));
  check(!stdout.includes(secret),
    "does not reflect the operator's prompt into injected context");
}

// --- canonical declaration validates --------------------------------------
{
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(yaml.load(readFileSync(HOOKS_SCHEMA, "utf-8")) as object);
  const doc = yaml.load(readFileSync(HOOKS_YAML, "utf-8"));
  check(validate(doc) === true,
    `hooks.yaml validates against Hooks.schema.yaml${validate.errors ? " — " + JSON.stringify(validate.errors[0]) : ""}`);
  const hooks = (doc as { hooks: { id: string; event: string; runtime?: string }[] }).hooks;
  const attribution = hooks.find(h => h.id === "route-attribution");
  check(!!attribution, "route-attribution hook is declared");
  check(attribution?.event === "UserPromptSubmit", "declared on UserPromptSubmit");
  check((attribution?.runtime ?? "both") === "both",
    "declared runtime: both — the event name is identical in Claude Code and VS Code agent mode");
}

// --- emission into BOTH runtimes ------------------------------------------
{
  check(existsSync(COPILOT_HOOKS), ".github/hooks/specorigin.json emitted for Copilot");
  if (existsSync(COPILOT_HOOKS)) {
    const c = JSON.parse(readFileSync(COPILOT_HOOKS, "utf-8"));
    // Regression: the first revision emitted { version, hooks: [{name, event,
    // command}] }, which is not the documented shape. VS Code silently ignored
    // it — a wrong-shaped hook config is an error nowhere, it is just never
    // invoked, which is the worst way for this to fail.
    check(!Array.isArray(c.hooks),
      "Copilot hooks is an event map, not a list — the shape VS Code actually reads");
    check(
      Array.isArray(c.hooks?.UserPromptSubmit) &&
        c.hooks.UserPromptSubmit.some(
          (h: { type: string; command: string }) => h.type === "command" && h.command.includes("hook-turn-indicator"),
        ),
      "Copilot surface carries UserPromptSubmit → { type: command } for the indicator",
    );
  }
  const s = JSON.parse(readFileSync(CLAUDE_SETTINGS, "utf-8"));
  check(!!s.hooks?.UserPromptSubmit, ".claude/settings.json carries the UserPromptSubmit hook");

  // The regression that would be silent and expensive: settings.json is shared
  // with a hand-managed permissions block. A build that generated the whole
  // file would delete an operator's allowlist on the next run.
  check(Array.isArray(s.permissions?.allow) && s.permissions.allow.length > 0,
    "hand-managed `permissions` survives hook emission — settings.json is merged, not generated");
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
