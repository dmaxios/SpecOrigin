#!/usr/bin/env node
/**
 * Target-side deterministic gate (ADR-010 M4 / WP6).
 *
 * Runs in a TARGET repo (typically as the packaged CI action) and verifies
 * the SpecOrigin surfaces there — no LLM, no framework mutation:
 *
 *   1. Anchor present and declaration parseable.
 *   2. Framework pin compat: the anchor's pinned framework version /
 *      root_hash vs. the framework running this gate — mismatch is a
 *      warning by default, a failure with --strict.
 *   3. Run-layout: every run under state/runs/ passes validate-run-layout.
 *   4. Promotion integrity: every *.provenance.json under docs/specorigin/
 *      still matches its artifact's sha256 — a promoted file edited after
 *      promotion breaks the attestation and fails the gate.
 *   5. Promotion log is well-formed JSONL.
 *
 * Usage: npx tsx specorigin/scripts/target-gate.ts <target-dir> [--strict]
 * Exit 0 pass; 1 failures; 2 usage.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { glob } from "glob";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
let failures = 0;
let warnings = 0;
function fail(msg: string): void {
  failures += 1;
  process.stderr.write(`  ✗ ${msg}\n`);
}
function warn(msg: string): void {
  warnings += 1;
  process.stderr.write(`  ! ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const strict = args.includes("--strict");
  const target = args.filter(a => !a.startsWith("--"))[0];
  if (!target) {
    process.stderr.write("usage: target-gate.ts <target-dir> [--strict]\n");
    return 2;
  }
  const targetDir = resolve(target);
  process.stderr.write(`SpecOrigin target gate: ${targetDir}${strict ? " (strict)" : ""}\n`);

  // 1. Anchor
  const anchor = join(targetDir, ".specorigin");
  const declPath = join(anchor, "project.yaml");
  if (!existsSync(declPath)) {
    fail(`no anchor at ${declPath} — run bootstrap-anchor.ts (consent-gated) first`);
    return 1;
  }
  let decl: { framework?: { version?: string | null; root_hash?: string | null } } = {};
  try {
    decl = (yaml.load(readFileSync(declPath, "utf-8")) ?? {}) as typeof decl;
    ok("anchor present, declaration parseable");
  } catch (e) {
    fail(`declaration unparseable: ${(e as Error).message}`);
  }

  // 2. Framework pin compat
  const pin = decl.framework;
  if (!pin?.root_hash) {
    (strict ? fail : warn)("no framework pin in the anchor — compat unknown");
  } else {
    let liveHash: string | null = null;
    let liveVersion: string | null = null;
    try {
      liveHash = (JSON.parse(readFileSync(join(FRAMEWORK_ROOT, "specorigin", "bootstrap.lock.json"), "utf-8")) as { framework_root_hash?: string }).framework_root_hash ?? null;
      liveVersion = (JSON.parse(readFileSync(join(FRAMEWORK_ROOT, "package.json"), "utf-8")) as { version?: string }).version ?? null;
    } catch { /* stripped install */ }
    if (pin.root_hash === liveHash) ok(`framework pin matches (v${pin.version ?? "?"})`);
    else (strict ? fail : warn)(`framework pin mismatch: anchor v${pin.version ?? "?"} (${String(pin.root_hash).slice(0, 12)}…) vs live v${liveVersion ?? "?"} (${String(liveHash).slice(0, 12)}…) — consider re-bootstrap/upgrade`);
  }

  // 3. Run-layout per run
  const runsRoot = join(anchor, "state", "runs");
  if (existsSync(runsRoot)) {
    const runs = readdirSync(runsRoot).filter(n => !n.startsWith("."));
    for (const runId of runs) {
      try {
        execFileSync(
          "npx",
          ["tsx", join(FRAMEWORK_ROOT, "specorigin", "scripts", "validate-run-layout.ts"), join(runsRoot, runId)],
          { stdio: "pipe" },
        );
        ok(`run layout OK: ${runId}`);
      } catch (e) {
        fail(`run layout violations in ${runId}: ${String((e as { stderr?: Buffer }).stderr ?? "").split("\n").slice(1, 3).join("; ")}`);
      }
    }
    if (runs.length === 0) ok("no runs to validate");
  }

  // 4. Promotion integrity
  const docsRoot = join(targetDir, "docs", "specorigin");
  if (existsSync(docsRoot)) {
    const sidecars = await glob("**/*.provenance.json", { cwd: docsRoot });
    for (const rel of sidecars) {
      const sidecarPath = join(docsRoot, rel);
      const artifactPath = sidecarPath.replace(/\.provenance\.json$/, "");
      const prov = JSON.parse(readFileSync(sidecarPath, "utf-8")) as { sha256?: string };
      if (!existsSync(artifactPath)) {
        fail(`promoted artifact missing for sidecar ${rel}`);
        continue;
      }
      const live = createHash("sha256").update(readFileSync(artifactPath)).digest("hex");
      if (live === prov.sha256) ok(`promotion intact: ${rel.replace(/\.provenance\.json$/, "")}`);
      else fail(`promoted artifact edited after promotion (attestation broken): ${rel.replace(/\.provenance\.json$/, "")}`);
    }
    if (sidecars.length === 0) ok("no promoted artifacts to verify");
  }

  // 5. Promotion log JSONL
  const log = join(anchor, "audit", "promotion-log.jsonl");
  if (existsSync(log)) {
    const lines = readFileSync(log, "utf-8").trim().split("\n").filter(Boolean);
    let bad = 0;
    for (const l of lines) {
      try { JSON.parse(l); } catch { bad += 1; }
    }
    if (bad === 0) ok(`promotion log well-formed (${lines.length} record(s))`);
    else fail(`${bad} malformed promotion-log record(s)`);
  }

  process.stderr.write(`\n${failures} failure(s), ${warnings} warning(s)\n`);
  return failures > 0 ? 1 : 0;
}

main().then(rc => process.exit(rc)).catch(err => {
  process.stderr.write(`ERROR: ${(err as Error).message}\n`);
  process.exit(1);
});
