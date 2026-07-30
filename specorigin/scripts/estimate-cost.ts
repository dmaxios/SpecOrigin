#!/usr/bin/env node
/**
 * Per-action cost estimator — ADR-015 D3.1 / D3.2, WP-E8.
 *
 * Two mechanisms, and the split is the whole design:
 *
 *   1. A STRUCTURAL PROXY, from what a skill declares. Deterministic, needs no
 *      telemetry, and causal rather than correlational — a skill that reads more
 *      costs more. Its output is in *proxy units*, which are not a duration.
 *   2. IN-RUN CALIBRATION, from completed actions of the SAME run. This is what
 *      converts units to time, and it is the load-bearing half: the baseline
 *      comes from the same target, the same model and the same cache state, so
 *      target size, complexity, model and caching stop being confounds instead
 *      of being modelled.
 *
 * WHAT THIS DELIBERATELY WILL NOT DO. With no in-run fit, it reports units and
 * **no minutes at all**. Rendering a duration from an uncalibrated proxy would
 * be exactly the *"guess wearing a number"* D3.1 rejects, and a wrong one erodes
 * trust in the whole approval surface. Absent a fit the honest output is
 * "3.4 units, no scale yet" — which still ranks actions against each other,
 * which is most of the value at approval time.
 *
 * WHY THE BAND IS WHAT IT IS. `low` is a single pass; `high` multiplies by
 * `max_iterations` for a delegating skill. The band width is therefore the
 * *declared* iteration uncertainty rather than an invented spread — no curve is
 * fitted anywhere in this file. That also lets one number serve two consumers
 * honestly: a BUDGET should bound the runaway case (`high`), an ESTIMATE should
 * inform the operator (the band). Same proxy, different projection.
 *
 * Usage:
 *   npx tsx specorigin/scripts/estimate-cost.ts <scope/skill>
 *       [--project-map <project-map.json>]   # preferred — the measured target
 *       [--target-kb N]                      # manual override / no map yet
 *       [--run-dir <path>] [--samples <f.json>] [--format text|json]
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SKILLS = join(FRAMEWORK_ROOT, "specorigin", "skills");

/**
 * UNCALIBRATED, AND DELIBERATELY LEFT SO. Measured 2026-07-30 against a real
 * brownfield target (ADR-015 D3.3): four actions, 13.7x duration spread, and
 * **this proxy assigns all four the same value** — identical target, all four
 * `reads_workspace: true`, so the workspace term flattens them.
 *
 * Fitting these constants to that data would produce a curve with the authority
 * of a measurement and the content of a coincidence. The same run watched an
 * apparent 5.0x exec-class ratio look convincing at n=2 and dissolve at n=3.
 *
 * So the values below are a RANKING scale, not a cost model. They are honest for
 * "which action is likely the most expensive" and must not be used to enforce a
 * budget — see ADR-015 D3.3, and use a cap (WP-E8 items 3-4) for that, which
 * needs no prediction at all.
 *
 * What the measurement says is missing: `reads_workspace:` states WHETHER a
 * skill reads the target, not HOW MUCH of it. The four measured actions ranged
 * from "classify the whole tree" to "one `git log`" and are indistinguishable
 * here. A breadth term (full-tree / sampled / metadata-only) is the obvious
 * candidate; it is not added yet, because one run is not evidence for a
 * three-valued enum.
 */
export const WEIGHTS = {
  /** Declared framework input, per kB of `consumes:` payload. */
  artifact_per_kb: 1,
  /** Target magnitude, per kB, when `reads_workspace: true`. */
  workspace_per_kb: 1,
  /** Floor so a zero-input skill is not estimated at nothing. Planning is work. */
  base_units: 1,
} as const;

export interface SkillCostInputs {
  consumes_count: number;
  /** Resolved bytes of declared framework inputs; 0 when unresolvable. */
  artifact_bytes: number;
  reads_workspace: boolean;
  /** Target magnitude in bytes — from `arch/project-map`'s `magnitude` (WP-E8 item 1). */
  target_bytes: number;
  /**
   * True when the target magnitude came from a capped enumeration. The estimate
   * is then a LOWER BOUND, and must be reported as one — a capped count that
   * projects a confident small number is worse than no projection.
   */
  target_is_lower_bound?: boolean;
  delegates: boolean;
  max_iterations: number;
}

export interface ProjectMagnitude {
  files: number;
  /** TEXT-surface bytes only — see ProjectMap.schema.yaml. */
  bytes: number;
  band: string;
  is_lower_bound: boolean;
  /** Text ÷ all bytes. A low share is a signal about the target, not noise. */
  text_share_of_bytes?: number;
}

/** Read the measured magnitude from a ProjectMap artifact. */
export function readMagnitude(path: string): ProjectMagnitude | null {
  if (!existsSync(path)) return null;
  try {
    const doc = JSON.parse(readFileSync(path, "utf-8")) as { magnitude?: ProjectMagnitude };
    return doc.magnitude ?? null;
  } catch {
    return null;
  }
}

export interface ProxyResult {
  units_low: number;
  units_high: number;
  /** Which terms actually contributed — an estimate whose provenance is opaque is not checkable. */
  terms: { base: number; artifact: number; workspace: number };
  /** Stated when a term that should have contributed could not. */
  caveats: string[];
}

export function structuralProxy(i: SkillCostInputs): ProxyResult {
  const caveats: string[] = [];

  const artifact = (i.artifact_bytes / 1000) * WEIGHTS.artifact_per_kb;
  if (i.consumes_count > 0 && i.artifact_bytes === 0) {
    // The estimate is not wrong here so much as unfounded, and saying so is the
    // difference between a low number and a number nobody should rely on.
    caveats.push(
      `${i.consumes_count} declared input(s) could not be resolved to bytes — artifact term is 0`,
    );
  }

  let workspace = 0;
  if (i.reads_workspace) {
    if (i.target_bytes > 0) {
      workspace = (i.target_bytes / 1000) * WEIGHTS.workspace_per_kb;
    } else {
      // This is the case that made `reads_workspace:` necessary. Without a
      // measured target the dominant term is missing, and a caller must be told
      // rather than handed a small number.
      caveats.push(
        "reads the target but no target size supplied — the dominant cost term is absent " +
          "(run arch/project-map, or pass --target-kb)",
      );
    }
  }

  if (i.reads_workspace && i.target_bytes > 0 && i.target_is_lower_bound) {
    // Propagated rather than absorbed: arch/project-map capped its enumeration,
    // so the target is larger than measured and this estimate is a floor.
    caveats.push("target magnitude is a LOWER BOUND (enumeration was capped) — this estimate is a floor, not a projection");
  }

  const base = WEIGHTS.base_units;
  const single = base + artifact + workspace;
  const iterations = i.delegates ? Math.max(1, i.max_iterations) : 1;

  return {
    units_low: round(single),
    units_high: round(single * iterations),
    terms: { base, artifact: round(artifact), workspace: round(workspace) },
    caveats,
  };
}

export interface Sample {
  units: number;
  actual_minutes: number;
}

export interface RunFit {
  /** Minutes per proxy unit, for this run. */
  minutes_per_unit: number;
  samples: number;
  confidence: "low" | "medium" | "high";
}

/**
 * Fit this run's units→minutes scale. Median rather than mean: one pathological
 * action (a retry storm, a network stall) should not move the projection for
 * everything after it.
 *
 * Returns null below two samples. A single completed action is not a fit, and
 * reporting it as one is how a sample size of one passes for a measurement —
 * which D3.1 property 2 exists to prevent.
 */
export function fitRunFactor(samples: Sample[]): RunFit | null {
  const usable = samples.filter(s => s.units > 0 && s.actual_minutes >= 0);
  if (usable.length < 2) return null;

  const ratios = usable.map(s => s.actual_minutes / s.units).sort((a, b) => a - b);
  const mid = Math.floor(ratios.length / 2);
  const median =
    ratios.length % 2 === 0 ? (ratios[mid - 1] + ratios[mid]) / 2 : ratios[mid];

  return {
    minutes_per_unit: round(median),
    samples: usable.length,
    confidence: usable.length >= 8 ? "high" : usable.length >= 4 ? "medium" : "low",
  };
}

export interface Estimate {
  units: { low: number; high: number };
  minutes: { low: number; high: number } | null;
  confidence: "none" | "low" | "medium" | "high";
  samples: number;
  terms: ProxyResult["terms"];
  caveats: string[];
}

export function estimate(proxy: ProxyResult, fit: RunFit | null): Estimate {
  if (!fit) {
    return {
      units: { low: proxy.units_low, high: proxy.units_high },
      // Deliberately null. See the header: no scale, no duration.
      minutes: null,
      confidence: "none",
      samples: 0,
      terms: proxy.terms,
      caveats: [
        ...proxy.caveats,
        "no in-run calibration yet — units only, deliberately no duration (ADR-015 D3.2)",
      ],
    };
  }
  return {
    units: { low: proxy.units_low, high: proxy.units_high },
    minutes: {
      low: round(proxy.units_low * fit.minutes_per_unit),
      high: round(proxy.units_high * fit.minutes_per_unit),
    },
    confidence: fit.confidence,
    samples: fit.samples,
    terms: proxy.terms,
    caveats: proxy.caveats,
  };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Read a skill's declared cost inputs. Resolves `consumes:` bytes where the artifacts exist. */
export function readSkillInputs(
  skillRef: string,
  targetBytes: number,
  runDir?: string,
  targetIsLowerBound = false,
): SkillCostInputs {
  const path = join(SKILLS, skillRef, "SKILL.md");
  if (!existsSync(path)) throw new Error(`no such skill: ${skillRef}`);
  const text = readFileSync(path, "utf-8");
  const fm = /^---\s*\n([\s\S]*?)\n---/.exec(text);
  const meta = (fm ? (yaml.load(fm[1]) as Record<string, unknown>) : {}) ?? {};

  const consumes = Array.isArray(meta.consumes) ? meta.consumes : [];
  let artifactBytes = 0;
  if (runDir) {
    for (const c of consumes) {
      const rel = typeof c === "string" ? c : String((c as Record<string, unknown>)?.artifact ?? "");
      const p = join(runDir, rel);
      if (rel && existsSync(p)) artifactBytes += readFileSync(p).byteLength;
    }
  }

  return {
    consumes_count: consumes.length,
    artifact_bytes: artifactBytes,
    reads_workspace: meta.reads_workspace === true,
    target_bytes: targetBytes,
    target_is_lower_bound: targetIsLowerBound,
    delegates: meta.delegation === "subagent",
    max_iterations: typeof meta.max_iterations === "number" ? meta.max_iterations : 1,
  };
}

function main(argv: string[]): number {
  const arg = (n: string): string | undefined => {
    const i = argv.indexOf(n);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const skillRef = argv.find(a => !a.startsWith("--") && argv.indexOf(a) === 0);
  if (!skillRef) {
    process.stderr.write(
      "usage: estimate-cost.ts <scope/skill> [--target-kb N] [--run-dir P] [--samples f.json] [--format text|json]\n",
    );
    return 1;
  }

  const targetKb = Number(arg("--target-kb") ?? 0);
  const samplesPath = arg("--samples");
  const samples: Sample[] = samplesPath && existsSync(samplesPath)
    ? (JSON.parse(readFileSync(samplesPath, "utf-8")) as Sample[])
    : [];

  // A measured map wins over a hand-passed number; that is the whole point of
  // WP-E8 item 1 existing.
  const mapPath = arg("--project-map");
  const magnitude = mapPath ? readMagnitude(mapPath) : null;
  if (mapPath && !magnitude) {
    process.stderr.write(`WARNING: no usable magnitude in ${mapPath} — falling back to --target-kb\n`);
  }
  const inputs = readSkillInputs(
    skillRef,
    magnitude ? magnitude.bytes : targetKb * 1000,
    arg("--run-dir"),
    magnitude?.is_lower_bound ?? false,
  );
  const result = estimate(structuralProxy(inputs), fitRunFactor(samples));

  if ((arg("--format") ?? "text") === "json") {
    process.stdout.write(JSON.stringify({ skill: skillRef, ...result }, null, 2) + "\n");
    return 0;
  }

  const lines = [`${skillRef}`, ""];
  if (magnitude) {
    const share = magnitude.text_share_of_bytes !== undefined
      ? `, ${Math.round(magnitude.text_share_of_bytes * 100)}% text`
      : "";
    lines.push(`  target   band ${magnitude.band}, ${magnitude.files} files, ` +
      `${Math.round(magnitude.bytes / 1000)} kB text${share}` +
      `${magnitude.is_lower_bound ? " (lower bound)" : ""}`);
  }
  lines.push(`  units    ${result.units.low} – ${result.units.high}` +
    `   (base ${result.terms.base} + artifact ${result.terms.artifact} + workspace ${result.terms.workspace})`);
  lines.push(result.minutes
    ? `  minutes  ${result.minutes.low} – ${result.minutes.high}   confidence ${result.confidence}, ${result.samples} sample(s)`
    : `  minutes  — not projected (${result.confidence} calibration)`);
  for (const c of result.caveats) lines.push(`  ! ${c}`);
  process.stdout.write(lines.join("\n") + "\n");
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("estimate-cost.ts");
if (isMain) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
