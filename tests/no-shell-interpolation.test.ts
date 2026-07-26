#!/usr/bin/env node
/**
 * Pin WP-R1: no shipped script builds a shell command line by interpolation.
 *
 * `execSync` runs its argument through a shell, so any interpolated value is a command
 * line, not an argument. Five sites did this. Three of them interpolated **MCP tool
 * arguments** (`start_dir`, `run_dir`, `target_dir`) — values supplied by whatever client
 * connects to the server, which is the one input class in this framework that an
 * attacker most plausibly controls.
 *
 * `execFileSync(cmd, [args])` passes arguments to the process directly, with no shell to
 * reinterpret them.
 *
 * SCOPE: `specorigin/scripts/` only — the shipped code that processes external input.
 * `tests/` interpolates too (`npx tsx ${SCRIPT} ${tmpdir}`), and is deliberately excluded:
 * its inputs are test-controlled constants and temp paths, never external. Stated here
 * rather than left as an unexplained narrow glob, because a scope nobody wrote down is
 * the shape of defect this whole sweep keeps finding.
 *
 * HONESTY: this assertion is syntactic. It proves no `execSync` interpolates; it does not
 * prove the arguments reaching `execFileSync` are validated. Argument validation is a
 * separate concern (see the `--help/` directory finding, C10) and a separate fix.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SCRIPTS = join(REPO_ROOT, "specorigin", "scripts");
const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }

process.stderr.write("\nWP-R1: no shell interpolation in shipped scripts\n");

const files = readdirSync(SCRIPTS).filter(f => f.endsWith(".ts")).sort();
let offenders = 0;

for (const f of files) {
  const text = readFileSync(join(SCRIPTS, f), "utf-8");
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    // Skip comment lines: prose describing the old pattern is not the old pattern.
    const code = line.trim();
    if (code.startsWith("//") || code.startsWith("*")) return;
    if (!/\bexecSync\s*\(/.test(code)) return;
    if (/\$\{/.test(code)) {
      fail(`${f}:${i + 1} — execSync with an interpolated value: a command line, not an argument`);
      offenders++;
    }
  });
}

if (offenders === 0) {
  ok(`no execSync interpolation across ${files.length} shipped script(s)`);
}

// The MCP server is the sharpest case: its arguments come from whatever client connects.
const mcp = readFileSync(join(SCRIPTS, "mcp-server.ts"), "utf-8");
if (!/\bexecSync\s*\(/.test(mcp) && /execFileSync\(/.test(mcp)) {
  ok("mcp-server dispatches via execFileSync (tool arguments never reach a shell)");
} else {
  fail("mcp-server still uses execSync — MCP tool arguments are client-supplied input");
}

// The ledger needs no child process at all; mkdirSync has been recursive since Node 10.
const ledger = readFileSync(join(SCRIPTS, "append-integration-ledger.ts"), "utf-8");
if (!/from "node:child_process"/.test(ledger)) {
  ok("append-integration-ledger spawns no child process (mkdirSync, not mkdir -p)");
} else {
  fail("append-integration-ledger imports child_process again — it needs no subprocess");
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
