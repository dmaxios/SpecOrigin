#!/usr/bin/env node
/**
 * Pin the artifact-write choke-point (WP3.5): validate-before-write, root
 * discipline, attestation registration.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const BOOTSTRAP = join(REPO_ROOT, "specorigin", "scripts", "bootstrap-anchor.ts");
const WRITE = join(REPO_ROOT, "specorigin", "scripts", "write-artifact.ts");
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}
function run(cmd: string): { code: number; out: string } {
  try {
    return { code: 0, out: execSync(cmd, { cwd: REPO_ROOT, stdio: "pipe" }).toString() };
  } catch (err) {
    const e = err as { status?: number; stdout?: Buffer; stderr?: Buffer };
    return { code: e.status ?? 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

process.stderr.write("\nartifact-write choke-point pinning\n");

const sandbox = mkdtempSync(join(tmpdir(), "wp35-write-"));
try {
  const target = join(sandbox, "t");
  mkdirSync(target, { recursive: true });
  run(`npx tsx ${BOOTSTRAP} ${target} --yes`);
  const runDir = join(target, ".specorigin", "state", "runs", "20260719-000001-w");
  mkdirSync(runDir, { recursive: true });

  // 1. Root discipline: destination outside the run root is refused.
  const outside = join(target, "src-file.json");
  const good = join(sandbox, "content.json");
  writeFileSync(good, JSON.stringify({ schema_version: "1", run_id: "x", collected_at: "2026-07-19T00:00:00Z", source: { runtime: "claude", collector: "c", transcript: null }, timing: { started_at: null, finished_at: null, wall_clock_seconds: null }, tokens: { available: false, turn_count: null, input: null, output: null, cache_creation: null, cache_read: null, billable_raw: null, billable_steady_state: null, cache_hit_rate: null } }));
  const r1 = run(`npx tsx ${WRITE} ${outside} --from ${good}`);
  if (r1.code !== 0 && !existsSync(outside) && r1.out.includes("outside the run root"))
    ok("write outside the run root is refused, nothing lands");
  else fail(`root-discipline refusal failed (code ${r1.code})`);

  // 2. Schema-invalid content never lands.
  const bad = join(sandbox, "bad.json");
  writeFileSync(bad, JSON.stringify({ nope: true }));
  const destA = join(runDir, "re", "extract-requirements", "requirements.json");
  const r2 = run(`npx tsx ${WRITE} ${destA} --from ${bad} --schema RunTelemetry.schema.yaml`);
  if (r2.code !== 0 && !existsSync(destA)) ok("schema-invalid content is refused before the write");
  else fail("schema-invalid content must never land");

  // 3. Valid write lands + registers for attestation.
  const r3 = run(`npx tsx ${WRITE} ${destA} --from ${good} --schema RunTelemetry.schema.yaml`);
  const reg = join(runDir, "_context", "artifacts.jsonl");
  if (r3.code === 0 && existsSync(destA) && existsSync(reg)) {
    const rec = JSON.parse(readFileSync(reg, "utf-8").trim());
    if (rec.path === "re/extract-requirements/requirements.json" && /^[0-9a-f]{64}$/.test(rec.sha256))
      ok("valid write lands and registers sha256 in _context/artifacts.jsonl");
    else fail(`registration record wrong: ${JSON.stringify(rec)}`);
  } else fail(`valid write failed (code ${r3.code}): ${r3.out.slice(0, 200)}`);
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
