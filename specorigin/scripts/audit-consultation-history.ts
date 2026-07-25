#!/usr/bin/env node
/**
 * Cross-run consultation-graph aggregator.
 *
 * Walks `<data_root>/<runs>/<run-id>/run.lock.json` files and tallies
 * `planner_outputs[].consulted` entries by (planner, verdict). Answers the
 * question my security assessment §1 explicitly named:
 *
 *   "in the last 30 days, when did sec/plan timeout-default-to-warning?"
 *
 * Per-run, the data is captured by the lock; cross-run, an auditor needs
 * an aggregation surface to spot patterns (a sec/plan that consistently
 * times out is a latency-oracle attack indicator; a planner that always
 * returns `proceed` may have lost its discriminating power).
 *
 * Usage:
 *   npx tsx specorigin/scripts/audit-consultation-history.ts [--days N] [--planner P]
 *
 *   --days N      restrict to runs whose started_at is within the last N days
 *                 (default: 30; pass 0 for all-time)
 *   --planner P   restrict to one planner (e.g. sec/plan)
 *
 * Reads project.yaml for data_root + data_subdirs.runs; reads every run.lock
 * under that path; aggregates and prints a Markdown report to stdout.
 *
 * Read-only: this script never modifies a lock and never edits a run dir.
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { resolveRoots } from "./resolve-roots";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");

interface ProjectConfig {
  data_root?: string;
  data_subdirs?: { runs?: string };
}

interface ConsultedEntry {
  planner: string;
  verdict: "proceed" | "warning" | "veto" | "block" | "timeout";
  latency_ms?: number;
  response_hash?: string;
}

interface PlannerOutputEntry {
  planner: string;
  invocation_id: string;
  invoked_at: string;
  consulted?: ConsultedEntry[];
}

interface RunLock {
  run_id: string;
  started_at: string;
  finished_at?: string;
  planner_outputs?: PlannerOutputEntry[];
}

interface Args {
  daysWindow: number;
  plannerFilter: string | null;
  rootOverride: string | null;
}

function parseArgs(argv: string[]): Args {
  let daysWindow = 30;
  let plannerFilter: string | null = null;
  let rootOverride: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--days" && i + 1 < argv.length) {
      const v = Number(argv[i + 1]);
      if (Number.isNaN(v) || v < 0) throw new Error(`--days expects non-negative integer, got '${argv[i + 1]}'`);
      daysWindow = v;
      i++;
    } else if (argv[i] === "--planner" && i + 1 < argv.length) {
      plannerFilter = argv[i + 1];
      i++;
    } else if (argv[i] === "--root" && i + 1 < argv.length) {
      rootOverride = resolve(argv[i + 1]);
      i++;
    } else if (argv[i] === "--help" || argv[i] === "-h") {
      process.stdout.write(
        "usage: audit-consultation-history.ts [--days N] [--planner P] [--root DIR]\n" +
        "  --days N     restrict to runs within the last N days (default 30; 0 = all-time)\n" +
        "  --planner P  restrict to one primary planner (e.g. sec/plan)\n" +
        "  --root DIR   override the project root; reads <DIR>/specorigin/configs/project.yaml\n" +
        "               and resolves data_root + runs/ relative to <DIR>. Default: this repo.\n",
      );
      process.exit(0);
    }
  }
  return { daysWindow, plannerFilter, rootOverride };
}

function readProjectLayout(root: string): { runsDir: string } {
  // Placement resolution (ADR-010): anchored projects get the anchor's
  // state/runs; legacy embedded falls back to data_root config.
  const roots = resolveRoots(root);
  if (roots && roots.workspace_root === resolve(root)) return { runsDir: roots.state_runs };
  const cfgPath = join(root, "specorigin", "configs", "project.yaml");
  const cfg = yaml.load(readFileSync(cfgPath, "utf-8")) as ProjectConfig;
  const dataRoot = cfg?.data_root ?? "spor";
  const runsSubdir = cfg?.data_subdirs?.runs ?? "runs";
  return { runsDir: join(root, dataRoot, runsSubdir) };
}

function listRunDirs(runsDir: string): string[] {
  if (!existsSync(runsDir)) return [];
  const entries: string[] = [];
  for (const name of readdirSync(runsDir)) {
    const abs = join(runsDir, name);
    try {
      if (statSync(abs).isDirectory() && existsSync(join(abs, "run.lock.json"))) {
        entries.push(abs);
      }
    } catch {
      // Skip unreadable entries silently — broken symlinks etc.
    }
  }
  return entries;
}

interface TallyKey {
  primaryPlanner: string;
  consultedPlanner: string;
  verdict: ConsultedEntry["verdict"];
}

interface TallyRow extends TallyKey {
  count: number;
  total_latency_ms: number;
  runs: string[];
}

function tallyKey(k: TallyKey): string {
  return `${k.primaryPlanner}|${k.consultedPlanner}|${k.verdict}`;
}

function main(): number {
  const { daysWindow, plannerFilter, rootOverride } = parseArgs(process.argv.slice(2));
  const root = rootOverride ?? REPO_ROOT;
  const { runsDir } = readProjectLayout(root);
  const runs = listRunDirs(runsDir);

  const cutoff = daysWindow === 0 ? 0 : Date.now() - daysWindow * 86_400_000;

  const tallies = new Map<string, TallyRow>();
  let runsConsidered = 0;
  let runsSkippedStale = 0;
  let runsSkippedParse = 0;
  let totalConsultations = 0;

  for (const dir of runs) {
    let lock: RunLock;
    try {
      lock = JSON.parse(readFileSync(join(dir, "run.lock.json"), "utf-8")) as RunLock;
    } catch {
      runsSkippedParse++;
      continue;
    }

    const t = Date.parse(lock.started_at ?? "");
    if (Number.isNaN(t)) {
      runsSkippedParse++;
      continue;
    }
    if (t < cutoff) {
      runsSkippedStale++;
      continue;
    }
    runsConsidered++;

    for (const po of lock.planner_outputs ?? []) {
      if (plannerFilter !== null && po.planner !== plannerFilter) continue;
      for (const c of po.consulted ?? []) {
        totalConsultations++;
        const key: TallyKey = {
          primaryPlanner: po.planner,
          consultedPlanner: c.planner,
          verdict: c.verdict,
        };
        const k = tallyKey(key);
        const existing = tallies.get(k);
        if (existing) {
          existing.count++;
          existing.total_latency_ms += c.latency_ms ?? 0;
          if (!existing.runs.includes(lock.run_id)) existing.runs.push(lock.run_id);
        } else {
          tallies.set(k, {
            ...key,
            count: 1,
            total_latency_ms: c.latency_ms ?? 0,
            runs: [lock.run_id],
          });
        }
      }
    }
  }

  // Sort: by primary, then verdict severity (block/veto/warning/timeout first).
  const verdictRank: Record<ConsultedEntry["verdict"], number> = {
    block: 0, veto: 1, timeout: 2, warning: 3, proceed: 4,
  };
  const rows = [...tallies.values()].sort((a, b) => {
    if (a.primaryPlanner !== b.primaryPlanner) return a.primaryPlanner.localeCompare(b.primaryPlanner);
    if (verdictRank[a.verdict] !== verdictRank[b.verdict]) return verdictRank[a.verdict] - verdictRank[b.verdict];
    return a.consultedPlanner.localeCompare(b.consultedPlanner);
  });

  const windowLabel = daysWindow === 0 ? "all time" : `last ${daysWindow} day(s)`;
  const filterLabel = plannerFilter !== null ? ` (primary planner: ${plannerFilter})` : "";

  const lines: string[] = [];
  lines.push(`# Consultation history — ${windowLabel}${filterLabel}`);
  lines.push("");
  lines.push(`- Runs considered:        ${runsConsidered}`);
  lines.push(`- Runs skipped (stale):   ${runsSkippedStale}`);
  lines.push(`- Runs skipped (parse):   ${runsSkippedParse}`);
  lines.push(`- Total consultations:    ${totalConsultations}`);
  lines.push("");

  if (rows.length === 0) {
    lines.push("_No consultation records found in window._");
  } else {
    lines.push("| Primary planner | Consulted planner | Verdict | Count | Avg latency (ms) | Runs |");
    lines.push("|---|---|---|---:|---:|---|");
    for (const r of rows) {
      const avg = r.count > 0 ? Math.round(r.total_latency_ms / r.count) : 0;
      const sample = r.runs.slice(0, 3).join(", ") + (r.runs.length > 3 ? ` (+${r.runs.length - 3})` : "");
      lines.push(`| ${r.primaryPlanner} | ${r.consultedPlanner} | ${r.verdict} | ${r.count} | ${avg} | ${sample} |`);
    }
    // Highlight: any non-proceed verdict on sec/plan OR any timeout anywhere.
    const flagged = rows.filter(r =>
      (r.consultedPlanner === "sec/plan" && r.verdict !== "proceed") ||
      r.verdict === "timeout"
    );
    if (flagged.length > 0) {
      lines.push("");
      lines.push("## Notable patterns");
      lines.push("");
      for (const r of flagged) {
        lines.push(`- **${r.primaryPlanner} → ${r.consultedPlanner}: ${r.verdict}** — ${r.count} occurrence(s). Review for latency-oracle or governance-suppression signal.`);
      }
    }
  }

  process.stdout.write(lines.join("\n") + "\n");
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("audit-consultation-history.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}

export { tallyKey };
export type { ConsultedEntry, RunLock, TallyRow };
