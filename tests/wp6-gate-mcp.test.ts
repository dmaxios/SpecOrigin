#!/usr/bin/env node
/**
 * Pin WP6 (ADR-010 M4/M5): target gate + MCP adapter.
 *
 *   Gate: passes on a healthy anchored target; detects a promoted artifact
 *   edited after promotion (attestation break); strict mode fails on a
 *   framework-pin mismatch.
 *   MCP: initialize handshake; prompts/list exposes standalone + planning
 *   skills (spor- prefixed); tools/list exposes the deterministic trio;
 *   tools/call executes resolve_roots.
 */
import { execSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const S = (n: string) => join(REPO_ROOT, "specorigin", "scripts", n);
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

process.stderr.write("\nWP6: target gate + MCP adapter\n");

const sandbox = mkdtempSync(join(tmpdir(), "wp6-"));
try {
  // ---- Gate on a healthy target ----
  const target = join(sandbox, "t");
  mkdirSync(target);
  run(`npx tsx ${S("bootstrap-anchor.ts")} ${target} --yes`);
  const runDir = join(target, ".specorigin", "state", "runs", "20260719-000002-g");
  mkdirSync(join(runDir, "re", "render-requirements-doc"), { recursive: true });
  const artifact = join(runDir, "re", "render-requirements-doc", "requirements.md");
  writeFileSync(artifact, "# R\n");
  run(`npx tsx ${S("promote-artifacts.ts")} ${artifact}`);

  const g1 = run(`npx tsx ${S("target-gate.ts")} ${target} 2>&1`);
  if (g1.code === 0 && g1.out.includes("promotion intact")) ok("gate passes on a healthy anchored target");
  else fail(`healthy gate failed (code ${g1.code}): ${g1.out.slice(-300)}`);

  // ---- Attestation break detected ----
  const promoted = join(target, "docs", "specorigin", "re", "requirements", "requirements.md");
  writeFileSync(promoted, "# R (tampered)\n");
  const g2 = run(`npx tsx ${S("target-gate.ts")} ${target} 2>&1`);
  if (g2.code !== 0 && g2.out.includes("attestation broken")) ok("gate detects a promoted artifact edited after promotion");
  else fail("gate must fail on post-promotion edits");
  writeFileSync(promoted, "# R\n"); // restore

  // ---- Strict pin mismatch ----
  const decl = join(target, ".specorigin", "project.yaml");
  writeFileSync(decl, readFileSync(decl, "utf-8").replace(/root_hash: ".*"/, `root_hash: "${"0".repeat(64)}"`));
  const g3 = run(`npx tsx ${S("target-gate.ts")} ${target} --strict 2>&1`);
  const g4 = run(`npx tsx ${S("target-gate.ts")} ${target} 2>&1`);
  if (g3.code !== 0 && g4.code === 0) ok("pin mismatch: failure in strict mode, warning otherwise");
  else fail(`pin-mismatch semantics wrong: strict=${g3.code} lax=${g4.code}`);

  // ---- MCP handshake + listings + one tool call ----
  const requests = [
    { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
    { jsonrpc: "2.0", id: 2, method: "prompts/list", params: {} },
    { jsonrpc: "2.0", id: 3, method: "tools/list", params: {} },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "spor_resolve_roots", arguments: { start_dir: target } } },
  ].map(r => JSON.stringify(r)).join("\n") + "\n";
  const proc = spawnSync("npx", ["tsx", S("mcp-server.ts")], { input: requests, cwd: REPO_ROOT, encoding: "utf-8", timeout: 60000 });
  const responses = proc.stdout.trim().split("\n").filter(Boolean).map(l => JSON.parse(l));
  const byId = new Map(responses.map(r => [r.id, r]));

  if (byId.get(1)?.result?.serverInfo?.name === "specorigin") ok("MCP initialize handshake");
  else fail("MCP initialize failed");

  const promptNames: string[] = (byId.get(2)?.result?.prompts ?? []).map((p: { name: string }) => p.name);
  if (promptNames.includes("spor-re-plan") && promptNames.includes("spor-sec-secret-scan") && promptNames.every(n => n.startsWith("spor-")))
    ok(`MCP prompts expose planning + standalone skills (${promptNames.length}, spor- prefixed)`);
  else fail(`MCP prompts wrong: ${promptNames.join(",")}`);

  const toolNames: string[] = (byId.get(3)?.result?.tools ?? []).map((t: { name: string }) => t.name);
  if (["spor_resolve_roots", "spor_validate_run_layout", "spor_target_gate"].every(t => toolNames.includes(t)))
    ok("MCP tools expose the deterministic trio");
  else fail(`MCP tools wrong: ${toolNames.join(",")}`);

  const callText = byId.get(4)?.result?.content?.[0]?.text ?? "";
  if (callText.includes('"mode": "anchored"')) ok("MCP tools/call executes resolve_roots against the sandbox target");
  else fail(`tools/call wrong: ${String(callText).slice(0, 120)}`);
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
