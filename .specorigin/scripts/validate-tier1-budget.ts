#!/usr/bin/env node
/**
 * Assert the Tier 1 cache prefix stays within a size budget.
 *
 * The Tier 1 prefix (per ADR-005) is the run-stable concatenation of:
 *   meta-orchestrator.md
 *   cross-scope skills/MANIFEST.md
 *   configs/project.yaml + configs/specorigin.yaml
 *   the 4 effective profile JSONs (industry + tech + delivery + audience)
 *
 * Every model call in a run carries this prefix in its system message;
 * growth here multiplies across every dispatch. Without a CI assertion the
 * prefix drifts up silently as new manifest rows, ADR breadcrumbs, or
 * profile fragments land.
 *
 * Approach: resolve project profiles into a temp context dir, read the
 * resolver's tier_1.files[] list, sum the byte sizes, divide by 4 for a
 * rough token estimate, fail if over budget. Reports per-file breakdown.
 *
 * Budget rationale: current state (2026-05-12) is ~85 KB / ~21 K tokens.
 * Setting the gate at 128 KB / 32 K tokens gives ~50 % headroom for
 * organic growth without forcing an immediate compaction sprint. Revisit
 * after Phase 1 measurement reveals the actual cost impact.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const RESOLVER = join(REPO_ROOT, ".specorigin", "scripts", "resolve-project-profiles.ts");

// Budget: bytes of concatenated tier-1 content. ~4 chars/token rule of thumb
// gives the token equivalent in the headline message.
const BUDGET_BYTES = 128 * 1024; // 128 KB ≈ 32 K tokens
const CHARS_PER_TOKEN = 4;

interface ResolverSummary {
  cache_boundaries?: {
    tier_1?: {
      files?: string[];
      hash?: string;
    };
  };
}

function main(): number {
  if (!existsSync(RESOLVER)) {
    process.stderr.write(`ERROR: resolver script not found at ${RESOLVER}\n`);
    return 1;
  }

  const tmpContext = mkdtempSync(join(tmpdir(), "tier1-budget-"));
  try {
    const resolved = spawnSync("npx", ["tsx", RESOLVER, tmpContext], {
      cwd: REPO_ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf-8",
    });
    if (resolved.status !== 0) {
      process.stderr.write(
        `ERROR: resolver exited ${resolved.status}\n${resolved.stderr ?? ""}\n`,
      );
      return resolved.status ?? 1;
    }

    const summaryPath = join(tmpContext, "resolution-summary.json");
    if (!existsSync(summaryPath)) {
      process.stderr.write(`ERROR: resolution-summary.json not written by resolver\n`);
      return 1;
    }
    const summary = JSON.parse(readFileSync(summaryPath, "utf-8")) as ResolverSummary;
    const files = summary.cache_boundaries?.tier_1?.files ?? [];
    if (files.length === 0) {
      process.stderr.write(`ERROR: resolution-summary.json has no cache_boundaries.tier_1.files\n`);
      return 1;
    }

    const sizes: Array<{ path: string; bytes: number }> = [];
    let total = 0;
    for (const f of files) {
      if (!existsSync(f)) {
        process.stderr.write(`  WARN: tier-1 file not on disk: ${f}\n`);
        continue;
      }
      const bytes = statSync(f).size;
      total += bytes;
      sizes.push({ path: f, bytes });
    }

    sizes.sort((a, b) => b.bytes - a.bytes);
    const approxTokens = Math.round(total / CHARS_PER_TOKEN);
    const budgetTokens = Math.round(BUDGET_BYTES / CHARS_PER_TOKEN);
    const pct = ((total / BUDGET_BYTES) * 100).toFixed(1);

    process.stderr.write(
      `tier-1 prefix size (${files.length} files):\n` +
        `  total = ${total} bytes (~${approxTokens} tokens, ${pct}% of budget)\n` +
        `  budget = ${BUDGET_BYTES} bytes (~${budgetTokens} tokens)\n` +
        `  top contributors:\n`,
    );
    for (const { path, bytes } of sizes.slice(0, 5)) {
      const rel = path.startsWith(REPO_ROOT) ? path.slice(REPO_ROOT.length + 1) : path;
      const filePct = ((bytes / total) * 100).toFixed(1);
      process.stderr.write(`    ${bytes.toString().padStart(7)} bytes (${filePct}%)  ${rel}\n`);
    }

    if (total > BUDGET_BYTES) {
      const overBy = total - BUDGET_BYTES;
      process.stderr.write(
        `\nERROR: tier-1 prefix over budget by ${overBy} bytes (~${Math.round(overBy / CHARS_PER_TOKEN)} tokens).\n` +
          `Inspect the top contributors above; consider compacting the largest file ` +
          `or moving rare-use content out of the run-stable prefix.\n`,
      );
      return 1;
    }
    return 0;
  } finally {
    rmSync(tmpContext, { recursive: true, force: true });
  }
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("validate-tier1-budget.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
