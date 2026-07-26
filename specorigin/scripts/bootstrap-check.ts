#!/usr/bin/env node
/**
 * Bootstrap integrity check.
 *
 * Emits `specorigin/bootstrap.lock.json` — a single signed manifest of
 * the SHA-256 of every file the orchestrator trusts at run-start:
 *
 *   schemas:            specorigin/schemas/*.schema.yaml
 *   skill_frontmatters: specorigin/skills/<...>/SKILL.md (frontmatter slice)
 *   profiles:           specorigin/profiles/<...>/profile.yaml
 *   configs:            specorigin/configs/ — every .yaml, recursively
 *   meta:               specorigin/orchestrator/orchestrator.md
 *
 * Two modes:
 *   compute  — recompute hashes, write the lock to disk (run after edits).
 *   verify   — compare hashes against the recorded lock. Non-zero exit if
 *              any tracked file differs. Used as a CI gate AND consulted
 *              by the orchestrator at run-start; the meta refuses to
 *              dispatch when the lock is stale relative to the working tree.
 *
 * Why frontmatter-only for SKILL.md: the schema-validation gate
 * (validate-schemas.ts) only inspects frontmatter; that's the surface
 * where a trust-bearing field (`emits_external`, `idempotency`, etc.)
 * could be tampered. Hashing only frontmatter avoids churn on body edits
 * that don't change the trusted contract.
 *
 * Authoritative reference:
 *   docs/assessment/2026-05-13-security-architecture-assessment.md §2 —
 *   the "no bootstrap-ok manifest" gap this script closes.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SPECORIGIN_ROOT = join(REPO_ROOT, "specorigin");
const LOCK_PATH = join(SPECORIGIN_ROOT, "bootstrap.lock.json");

interface BootstrapEntry {
  path: string;
  sha256: string;
  // `skill` covers the full SKILL.md content (frontmatter + body). Earlier
  // versions hashed frontmatter only as `skill_frontmatter`; that left
  // body-level edits (the procedural instructions the orchestrator
  // surfaces to the LLM) unverified. Per 2026-05-13 security assessment §6.5,
  // body content is equally trust-bearing and must be in the lock.
  scope: "schema" | "skill" | "profile" | "config" | "orchestrator" | "shared_block" | "script";
}

interface BootstrapLock {
  schema_version: "1";
  computed_at: string;
  framework_root_hash: string;
  entries: BootstrapEntry[];
}

function sha256(s: string): string {
  return createHash("sha256").update(s, "utf-8").digest("hex");
}

function extractFrontmatter(content: string): string | null {
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  return m ? m[1] : null;
}

async function collectEntries(): Promise<BootstrapEntry[]> {
  const entries: BootstrapEntry[] = [];

  for (const rel of (await glob("schemas/*.schema.yaml", { cwd: SPECORIGIN_ROOT })).sort()) {
    const abs = join(SPECORIGIN_ROOT, rel);
    entries.push({ path: relative(REPO_ROOT, abs), sha256: sha256(readFileSync(abs, "utf-8")), scope: "schema" });
  }

  const skillRoot = join(SPECORIGIN_ROOT, "skills");
  const skillPaths = [
    ...(await glob("*/*/SKILL.md", { cwd: skillRoot })),
    ...(await glob("*/*/*/SKILL.md", { cwd: skillRoot })),
  ].sort();
  for (const rel of skillPaths) {
    const abs = join(skillRoot, rel);
    const content = readFileSync(abs, "utf-8");
    // Require frontmatter presence as a sanity check, but hash the FULL
    // content so body edits (including any malicious bash command added to
    // the Skill Execution section) invalidate the lock.
    if (extractFrontmatter(content) === null) continue;
    entries.push({ path: relative(REPO_ROOT, abs), sha256: sha256(content), scope: "skill" });
  }

  for (const rel of (await glob("profiles/**/profile.yaml", { cwd: SPECORIGIN_ROOT })).sort()) {
    const abs = join(SPECORIGIN_ROOT, rel);
    entries.push({ path: relative(REPO_ROOT, abs), sha256: sha256(readFileSync(abs, "utf-8")), scope: "profile" });
  }

  // Recursive: configs/ has subdirectories (configs/sec/artifact-gates.yaml — the
  // rule table deciding which security gates are `block` vs `warn`). A non-recursive
  // glob left that file OUTSIDE the tamper-evidence envelope, so downgrading a gate
  // tripped no drift check. Found by the framework's own run against itself
  // (20260725-200734) and verified: 0 occurrences in the lock before this change.
  for (const rel of (await glob("configs/**/*.yaml", { cwd: SPECORIGIN_ROOT })).sort()) {
    const abs = join(SPECORIGIN_ROOT, rel);
    entries.push({ path: relative(REPO_ROOT, abs), sha256: sha256(readFileSync(abs, "utf-8")), scope: "config" });
  }

  const orchPath = join(SPECORIGIN_ROOT, "orchestrator", "orchestrator.md");
  entries.push({ path: relative(REPO_ROOT, orchPath), sha256: sha256(readFileSync(orchPath, "utf-8")), scope: "orchestrator" });


  // Shared blocks at specorigin/templates/. These are inlined into
  // 70+ SKILL.md files at build time via the include directive; tampering
  // with one of these files silently mutates the inlined contract across
  // many skills. Hashing them in the bootstrap lock catches that. Per
  // security assessment §5.
  const sharedRoot = join(REPO_ROOT, "specorigin", "templates");
  for (const rel of (await glob("*.md", { cwd: sharedRoot })).sort()) {
    const abs = join(sharedRoot, rel);
    entries.push({ path: relative(REPO_ROOT, abs), sha256: sha256(readFileSync(abs, "utf-8")), scope: "shared_block" });
  }

  // Framework scripts at specorigin/scripts/. build.ts alone rewrites every
  // generated artifact under .claude/ and .github/, and collect-run-telemetry.ts
  // produces the numbers the token-savings claim cites — the highest-leverage
  // tamper targets in the tree. Hashing them closes the envelope gap where the
  // lock attested the sources but not the machinery that transforms them.
  const scriptsRoot = join(REPO_ROOT, "specorigin", "scripts");
  for (const rel of (await glob("*.ts", { cwd: scriptsRoot })).sort()) {
    const abs = join(scriptsRoot, rel);
    entries.push({ path: relative(REPO_ROOT, abs), sha256: sha256(readFileSync(abs, "utf-8")), scope: "script" });
  }
  // Integration client helpers are framework scripts too (they perform the
  // external writes) — same tamper-target class as build.ts.
  for (const rel of (await glob("skills/integration/*/client/*.ts", { cwd: SPECORIGIN_ROOT })).sort()) {
    const abs = join(SPECORIGIN_ROOT, rel);
    entries.push({ path: relative(REPO_ROOT, abs), sha256: sha256(readFileSync(abs, "utf-8")), scope: "script" });
  }

  return entries;
}

function rollupHash(entries: BootstrapEntry[]): string {
  // Canonical input: sorted by path, "path:sha256" per line. Stable across
  // runs and across machines.
  const sorted = [...entries].sort((a, b) => a.path.localeCompare(b.path));
  const lines = sorted.map(e => `${e.path}:${e.sha256}`);
  return sha256(lines.join("\n"));
}

async function cmdCompute(): Promise<number> {
  const entries = await collectEntries();
  const lock: BootstrapLock = {
    schema_version: "1",
    computed_at: new Date().toISOString(),
    framework_root_hash: rollupHash(entries),
    entries,
  };
  writeFileSync(LOCK_PATH, JSON.stringify(lock, null, 2) + "\n");
  process.stdout.write(`bootstrap-check compute OK\n`);
  process.stdout.write(`  entries: ${entries.length}\n`);
  process.stdout.write(`  framework_root_hash: ${lock.framework_root_hash}\n`);
  return 0;
}

async function cmdVerify(): Promise<number> {
  if (!existsSync(LOCK_PATH)) {
    process.stderr.write(`ERROR: ${relative(REPO_ROOT, LOCK_PATH)} is missing. Run:\n`);
    process.stderr.write(`  npm run bootstrap-check:compute\n`);
    return 1;
  }
  const recorded = JSON.parse(readFileSync(LOCK_PATH, "utf-8")) as BootstrapLock;
  const live = await collectEntries();
  const liveRoot = rollupHash(live);

  if (recorded.framework_root_hash === liveRoot) {
    process.stdout.write(`bootstrap-check verify OK (${live.length} entries match recorded lock)\n`);
    process.stdout.write(`  framework_root_hash: ${liveRoot}\n`);
    return 0;
  }

  // Diff and report.
  const recordedByPath = new Map(recorded.entries.map(e => [e.path, e.sha256]));
  const liveByPath = new Map(live.map(e => [e.path, e.sha256]));

  const drift: string[] = [];
  for (const e of live) {
    const prior = recordedByPath.get(e.path);
    if (prior === undefined) drift.push(`  + added:   ${e.path}`);
    else if (prior !== e.sha256) drift.push(`  ~ changed: ${e.path}`);
  }
  for (const e of recorded.entries) {
    if (!liveByPath.has(e.path)) drift.push(`  - removed: ${e.path}`);
  }

  process.stderr.write(`bootstrap-check verify FAILED — framework root hash drifted\n`);
  process.stderr.write(`  recorded: ${recorded.framework_root_hash}\n`);
  process.stderr.write(`  live:     ${liveRoot}\n\n`);
  for (const d of drift.slice(0, 30)) process.stderr.write(d + "\n");
  if (drift.length > 30) process.stderr.write(`  ... and ${drift.length - 30} more\n`);
  process.stderr.write(`\nRun \`npm run bootstrap-check:compute\` after deliberate edits, then commit the result.\n`);
  return 1;
}

async function main(): Promise<number> {
  const cmd = process.argv[2];
  if (cmd === "compute") return await cmdCompute();
  if (cmd === "verify") return await cmdVerify();
  process.stderr.write("usage: bootstrap-check.ts <compute|verify>\n");
  return 2;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("bootstrap-check.ts");
if (isMain) {
  main().then(rc => process.exit(rc)).catch((err: Error) => {
    process.stderr.write(`ERROR: ${err.message}\n`);
    process.exit(1);
  });
}
