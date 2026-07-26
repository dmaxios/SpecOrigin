#!/usr/bin/env node
/**
 * Pin the integration/git target (WP4, ADR-010 D3): frontmatter safety
 * contract + deterministic client behavior against a sandbox repo.
 *
 *   1. All three write skills declare the full ADR-007 contract
 *      (layer/target_system/emits_external/idempotency/audit_trail) and
 *      are never standalone.
 *   2. Client: branch-namespace enforcement (out-of-namespace refused),
 *      ensure-branch idempotency (created → skipped), dry-run touches
 *      nothing, commit-paths content idempotency (identical → skipped),
 *      base branch never written directly.
 */
import { execSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const CLIENT = join(REPO_ROOT, "specorigin", "skills", "integration", "git", "client", "git-client.ts");
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}
function run(cmd: string, cwd = REPO_ROOT): { code: number; out: string } {
  try {
    return { code: 0, out: execSync(cmd, { cwd, stdio: "pipe" }).toString() };
  } catch (err) {
    const e = err as { status?: number; stdout?: Buffer; stderr?: Buffer };
    return { code: e.status ?? 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}
function lastRecord(out: string): Record<string, unknown> {
  const lines = out.trim().split("\n").filter(l => l.startsWith("{"));
  return JSON.parse(lines[lines.length - 1]);
}

process.stderr.write("\nintegration/git target pinning\n");

// ---- 1. Frontmatter safety contract ----
for (const skill of ["create-branch", "commit-artifacts", "open-pr"]) {
  const text = readFileSync(join(REPO_ROOT, "specorigin", "skills", "integration", "git", skill, "SKILL.md"), "utf-8");
  const fm = (yaml.load(/^---\s*\n([\s\S]*?)\n---/.exec(text)![1]) ?? {}) as Record<string, unknown>;
  const okContract =
    fm.layer === "integration" &&
    fm.target_system === "git" &&
    fm.emits_external === true &&
    typeof fm.idempotency === "string" &&
    fm.audit_trail === "required" &&
    fm.standalone !== true;
  if (okContract) ok(`integration/git/${skill}: full ADR-007 contract, never standalone`);
  else fail(`integration/git/${skill}: contract violation (${JSON.stringify(fm)})`);
}

// ---- 2. Client behavior against a sandbox repo ----
const sandbox = mkdtempSync(join(tmpdir(), "wp4-git-"));
try {
  const target = join(sandbox, "t");
  mkdirSync(target);
  run("git init -q -b main .", target);
  // Configure identity ON THE SANDBOX REPO rather than per-command. The product code
  // commits without -c flags, so a per-command identity here made the test pass on a
  // machine with a global git identity and fail on one without — which is exactly what
  // happened the first time this test ran in CI, after the FF-0064 parity fix added it to
  // the merge gate. Self-contained now.
  run("git config user.email t@t", target);
  run("git config user.name t", target);
  run("git commit -q --allow-empty -m init", target);

  // namespace enforcement
  const r0 = run(`npx tsx ${CLIENT} ensure-branch --target ${target} --branch feature/x`);
  if (r0.code !== 0 && String(lastRecord(r0.out).outcome) === "failed")
    ok("out-of-namespace branch refused with failed record");
  else fail("namespace enforcement missing");

  // dry-run touches nothing
  const r1 = run(`npx tsx ${CLIENT} ensure-branch --target ${target} --branch specorigin/r1 --dry-run`);
  const branchesAfterDry = run("git branch --list specorigin/r1", target).out.trim();
  if (r1.code === 0 && lastRecord(r1.out).outcome === "planned" && branchesAfterDry === "")
    ok("dry-run plans without touching the repo");
  else fail("dry-run must not create the branch");

  // create → skip idempotency
  const r2 = run(`npx tsx ${CLIENT} ensure-branch --target ${target} --branch specorigin/r1`);
  const r3 = run(`npx tsx ${CLIENT} ensure-branch --target ${target} --branch specorigin/r1`);
  if (lastRecord(r2.out).outcome === "created" && lastRecord(r3.out).outcome === "skipped")
    ok("ensure-branch: created then skipped (source-id idempotency)");
  else fail(`ensure-branch idempotency broken: ${lastRecord(r2.out).outcome}/${lastRecord(r3.out).outcome}`);

  // commit-paths: content idempotency + base untouched
  mkdirSync(join(target, "docs", "specorigin"), { recursive: true });
  writeFileSync(join(target, "docs", "specorigin", "req.md"), "# v1\n");
  const c1 = run(`npx tsx ${CLIENT} commit-paths --target ${target} --branch specorigin/r1 --paths docs/specorigin --message m -c`.replace(" -c", ""));
  const c2 = run(`npx tsx ${CLIENT} commit-paths --target ${target} --branch specorigin/r1 --paths docs/specorigin --message m`);
  if (lastRecord(c1.out).outcome === "created" && lastRecord(c2.out).outcome === "skipped")
    ok("commit-paths: created then skipped (content idempotency)");
  else fail(`commit idempotency broken: ${JSON.stringify([lastRecord(c1.out), lastRecord(c2.out)])}`);

  const mainLog = run("git log --oneline main", target).out.trim().split("\n").length;
  const branchLog = run("git log --oneline specorigin/r1", target).out.trim().split("\n").length;
  if (branchLog === mainLog + 1) ok("commit landed on the specorigin/ branch; base branch untouched");
  else fail(`base-branch protection: main=${mainLog} specorigin/r1=${branchLog}`);
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
