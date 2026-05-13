#!/usr/bin/env node
/**
 * Clean-room IP-boundary guard.
 *
 * The pre-commit hook at `.githooks/pre-commit` blocks staging anything under
 * `docs/decisions/drafts/`. Hooks are opt-in, though — a contributor who hasn't
 * run `npm install`, or anyone with `--no-verify`, can still push forbidden
 * paths. This test runs in CI on the checked-out tree (no hook involvement)
 * and fails if any forbidden path is tracked in the repo.
 *
 * Sourced from ADR-001 §Clean-Room-Scope + the 2026-05-13 security assessment §2.
 */
import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const FORBIDDEN_PREFIXES = ["docs/decisions/drafts/"];

const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}

function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nclean-room IP-boundary guard\n");

let tracked: string[] = [];
try {
  const stdout = execSync("git ls-files", { cwd: REPO_ROOT, encoding: "utf-8" });
  tracked = stdout.split("\n").filter(Boolean);
} catch (err) {
  fail(`could not list tracked files via 'git ls-files': ${(err as Error).message}`);
  process.exit(1);
}

ok(`enumerated ${tracked.length} tracked file(s)`);

for (const prefix of FORBIDDEN_PREFIXES) {
  const hits = tracked.filter(p => p.startsWith(prefix));
  if (hits.length === 0) {
    ok(`no tracked paths under '${prefix}' (clean-room boundary intact)`);
  } else {
    fail(`forbidden paths tracked under '${prefix}':`);
    for (const h of hits) fail(`    ${h}`);
  }
}

// Also assert the .gitignore rule is present, so it doesn't drift independently
// of the hook.
import { readFileSync } from "node:fs";
const gitignore = readFileSync(`${REPO_ROOT}/.gitignore`, "utf-8");
if (/^docs\/decisions\/drafts\/\s*$/m.test(gitignore)) {
  ok(".gitignore still excludes docs/decisions/drafts/");
} else {
  fail(".gitignore missing 'docs/decisions/drafts/' rule");
}

// Also assert the pre-commit hook is present and executable-shaped.
import { statSync, readFileSync as fsRead } from "node:fs";
try {
  const hookPath = `${REPO_ROOT}/.githooks/pre-commit`;
  const st = statSync(hookPath);
  const body = fsRead(hookPath, "utf-8");
  if (!body.startsWith("#!")) {
    fail(".githooks/pre-commit has no shebang");
  } else if (!body.includes("docs/decisions/drafts/")) {
    fail(".githooks/pre-commit no longer references docs/decisions/drafts/");
  } else if ((st.mode & 0o111) === 0) {
    fail(".githooks/pre-commit is not executable (chmod +x .githooks/pre-commit)");
  } else {
    ok(".githooks/pre-commit present, executable, references docs/decisions/drafts/");
  }
} catch (err) {
  fail(`.githooks/pre-commit missing or unreadable: ${(err as Error).message}`);
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
