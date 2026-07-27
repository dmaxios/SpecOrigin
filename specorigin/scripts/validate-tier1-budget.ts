#!/usr/bin/env node
/**
 * Assert the Tier 1 cache prefix stays within a size budget.
 *
 * The Tier 1 prefix (per ADR-005) is the run-stable concatenation of:
 *   orchestrator.md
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
 * Budget rationale (re-tuned 2026-07-27, WP-T7):
 *
 * The previous gate was 128 KB, set on 2026-05-12 against a then-current ~85 KB
 * for "~50 % headroom". It did its job exactly once — it is the only instrument
 * that noticed anything was wrong — but by the time it would have fired, Tier 1
 * had reached 93.9 % and half of that was content ADR-005 never declared. A gate
 * with 2.7x headroom over the corrected state is not a gate.
 *
 * Two things changed the sizing problem, and the second is the important one:
 *
 *   1. Tier 1 is now 63 KB (WP-T1 manifest conformance + T5a profile split).
 *   2. THE GROWTH MODEL CHANGED. Before WP-T1 every added skill put ~317 B of
 *      per-skill manifest row into Tier 1 — organic drift, proportional to
 *      catalog size, which is how this happened. Those rows now live in the
 *      Tier-2 scope slices, so **a new skill costs Tier 1 approximately zero**.
 *      The only organic growth path left is profile principles at ~474 B each
 *      (17,561 B / 37), and ADR-018 D3/D4 (phase T5b) would remove those too.
 *
 * With no drift mechanism proportional to the catalog, a tighter budget is safe:
 * Tier 1 can now only grow when someone deliberately edits one of five files.
 * 88 KB puts current usage at ~70 %, leaves ~24 KB after the ~2.6 KB of already-
 * planned growth (WP-E3/E5/E7), and still bites long before a doubling.
 *
 * WARNING THRESHOLD — the actual fix. The 2026-05 failure was not that the
 * number was wrong; it was that nothing said anything until CI would have
 * broken. A pass/fail gate reports "fine" at 93.8 %. Warning at 85 % surfaces
 * drift while it is still cheap to reverse, without failing the build.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const RESOLVER = join(REPO_ROOT, "specorigin", "scripts", "resolve-project-profiles.ts");

// Budget: bytes of concatenated tier-1 content. ~4 chars/token rule of thumb
// gives the token equivalent in the headline message.
const BUDGET_BYTES = 88 * 1024; // 88 KB ≈ 22 K tokens (WP-T7; see header)
/** Surface drift while it is still cheap to reverse. Warns, does not fail. */
const WARN_RATIO = 0.85;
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

    if (total > BUDGET_BYTES * WARN_RATIO && total <= BUDGET_BYTES) {
      const toBudget = BUDGET_BYTES - total;
      process.stderr.write(
        `\nWARNING: tier-1 prefix at ${pct}% of budget (warn threshold ` +
          `${(WARN_RATIO * 100).toFixed(0)}%). ${toBudget} bytes to the gate.\n` +
          `Not a failure — but this is the signal the 2026-05 budget never gave: ` +
          `look at the top contributors now, while reversing is cheap.\n`,
      );
      return 0;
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
