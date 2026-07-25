#!/usr/bin/env node
/**
 * Pin ADR-010 Phase A: three-roots resolution, .specorigin/ target anchor,
 * consent-gated bootstrap, and the promotion mechanism (D7).
 *
 * End-to-end against a synthetic separated target:
 *   1. resolve-roots falls back to embedded mode at the framework repo.
 *   2. bootstrap-anchor REFUSES without --yes and creates nothing.
 *   3. With --yes it creates the D2 placement map incl. framework pin.
 *   4. resolve-roots discovers the anchor by walk-up from a nested subdir.
 *   5. promote-artifacts copies byte-identically, writes the provenance
 *      sidecar bound to the run-lock root hash, appends the audit record,
 *      archives a differing predecessor, and no-ops on identical content.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const RESOLVE = join(REPO_ROOT, "specorigin", "scripts", "resolve-roots.ts");
const BOOTSTRAP = join(REPO_ROOT, "specorigin", "scripts", "bootstrap-anchor.ts");
const PROMOTE = join(REPO_ROOT, "specorigin", "scripts", "promote-artifacts.ts");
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

process.stderr.write("\nADR-010 Phase A: anchor, roots, promotion\n");

// ---- 1. Self-anchor: the framework repo is its own anchored target ----
const emb = run(`npx tsx ${RESOLVE} ${REPO_ROOT}`);
const self = emb.code === 0 ? JSON.parse(emb.out) : null;
if (self?.mode === "anchored" && self.workspace_root === REPO_ROOT) ok("framework repo self-resolves as an anchored target (ADR-010 dogfooding)");
else fail(`self-anchor resolution failed: ${JSON.stringify(self)}`);

const sandbox = mkdtempSync(join(tmpdir(), "wp2-target-"));
try {
  const target = join(sandbox, "client-project");
  mkdirSync(join(target, "src"), { recursive: true });

  // ---- 2. Consent gate ----
  const refused = run(`npx tsx ${BOOTSTRAP} ${target}`);
  if (refused.code !== 0 && !existsSync(join(target, ".specorigin")))
    ok("bootstrap without --yes refuses and creates nothing");
  else fail("bootstrap must refuse without --yes and touch nothing");

  // ---- 3. Consented bootstrap creates the placement map ----
  const created = run(`npx tsx ${BOOTSTRAP} ${target} --yes`);
  const anchorOk =
    created.code === 0 &&
    existsSync(join(target, ".specorigin", "project.yaml")) &&
    existsSync(join(target, ".specorigin", "audit")) &&
    existsSync(join(target, ".specorigin", "state", "runs")) &&
    existsSync(join(target, ".specorigin", "state", "archive")) &&
    existsSync(join(target, "docs", "specorigin", "sources"));
  if (anchorOk) ok("bootstrap --yes creates the D2 placement map");
  else fail(`bootstrap --yes incomplete (code ${created.code})`);

  const decl = readFileSync(join(target, ".specorigin", "project.yaml"), "utf-8");
  if (/framework:\n  version: "/.test(decl) && /root_hash: "[0-9a-f]{64}"/.test(decl))
    ok("anchor carries the framework pin (version + root_hash)");
  else fail("framework pin missing from anchor declaration");
  if (readFileSync(join(target, ".specorigin", ".gitignore"), "utf-8").includes("state/runs/"))
    ok("state/runs/ gitignored via the anchor's one-line .gitignore");
  else fail("anchor .gitignore missing state/runs/ line");

  // ---- 4. Walk-up discovery from a nested subdir ----
  const disc = run(`npx tsx ${RESOLVE} ${join(target, "src")}`);
  const roots = disc.code === 0 ? JSON.parse(disc.out) : null;
  if (roots?.mode === "anchored" && roots.workspace_root === target && roots.framework_root === REPO_ROOT)
    ok("walk-up discovery: anchored mode, workspace=target, framework=repo");
  else fail(`walk-up discovery failed: ${JSON.stringify(roots)}`);

  // ---- 5. Promotion ----
  const runDir = join(target, ".specorigin", "state", "runs", "20260719-000000-probe");
  mkdirSync(join(runDir, "re", "render-requirements-doc"), { recursive: true });
  const artifact = join(runDir, "re", "render-requirements-doc", "requirements.md");
  writeFileSync(artifact, "# Requirements v1\n");
  writeFileSync(join(runDir, "run.lock.json"), JSON.stringify({ root_hash: "b".repeat(64) }));

  const p1 = run(`npx tsx ${PROMOTE} ${artifact}`);
  const destPath = join(target, "docs", "specorigin", "re", "requirements", "requirements.md");
  if (p1.code === 0 && existsSync(destPath) && readFileSync(destPath, "utf-8") === "# Requirements v1\n")
    ok("promotion: byte-identical copy landed via the skill's promotes_to");
  else fail(`promotion failed (code ${p1.code}): ${p1.out.slice(0, 200)}`);

  const prov = JSON.parse(readFileSync(`${destPath}.provenance.json`, "utf-8"));
  if (prov.run_id === "20260719-000000-probe" && prov.run_lock_root_hash === "b".repeat(64))
    ok("provenance sidecar binds run id + run-lock root hash");
  else fail(`provenance sidecar wrong: ${JSON.stringify(prov)}`);

  const log1 = readFileSync(join(target, ".specorigin", "audit", "promotion-log.jsonl"), "utf-8").trim().split("\n");
  if (log1.length === 1) ok("audit promotion-log carries one record");
  else fail(`promotion-log should have 1 record, has ${log1.length}`);

  // no-op on identical content
  const p2 = run(`npx tsx ${PROMOTE} ${artifact}`);
  if (p2.code === 0 && p2.out.includes("no-op")) ok("identical re-promotion is a no-op");
  else fail("identical re-promotion should no-op");

  // supersession archives the predecessor
  writeFileSync(artifact, "# Requirements v2\n");
  const p3 = run(`npx tsx ${PROMOTE} ${artifact}`);
  const archiveHit = p3.code === 0 && p3.out.includes("superseded");
  if (archiveHit && readFileSync(destPath, "utf-8") === "# Requirements v2\n")
    ok("changed content supersedes: new version promoted, predecessor archived");
  else fail(`supersession failed: ${p3.out.slice(0, 200)}`);
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

// ----------------------------------------------------------------------
if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
