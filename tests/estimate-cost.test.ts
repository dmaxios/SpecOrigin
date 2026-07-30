#!/usr/bin/env node
/**
 * Cost estimator (WP-E8 / ADR-015 D3.1, D3.2).
 *
 * The properties under test are the ones that would let this file lie, because
 * an estimator's failures are invisible in its output — a wrong number looks
 * exactly like a right one.
 *
 *   1. NO SCALE, NO DURATION. With no in-run fit the estimator must report units
 *      and no minutes. Rendering a duration from an uncalibrated proxy is the
 *      "guess wearing a number" D3.1 rejects, and it is the single most likely
 *      way this design degrades in practice.
 *   2. THE MISSING TERM IS ANNOUNCED. A skill that reads the target and has no
 *      measured target size is the exact case `reads_workspace:` was added for
 *      (`re/reverse-engineering`, 55.5 min, `consumes: []`). It must surface a
 *      caveat, never a small number.
 *   3. ONE SAMPLE IS NOT A FIT. D3.1 property 2: sample count travels with the
 *      estimate so a single observation cannot pass as a measurement.
 *   4. THE BAND IS DECLARED, NOT INVENTED. `high / low` equals `max_iterations`
 *      for a delegating skill and 1 otherwise — no curve is fitted anywhere.
 */
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import {
  structuralProxy, fitRunFactor, estimate, readSkillInputs, readMagnitude, WEIGHTS,
  type SkillCostInputs,
} from "../specorigin/scripts/estimate-cost";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SCRIPT = join(REPO_ROOT, "specorigin", "scripts", "estimate-cost.ts");

const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }
function check(c: boolean, m: string): void { c ? ok(m) : fail(m); }

const BASE: SkillCostInputs = {
  consumes_count: 0, artifact_bytes: 0, reads_workspace: false,
  target_bytes: 0, delegates: false, max_iterations: 1,
};

process.stderr.write("\nWP-E8: cost estimator\n");

// --- 1. no scale, no duration ---------------------------------------------
{
  const e = estimate(structuralProxy({ ...BASE, artifact_bytes: 4000 }), null);
  check(e.minutes === null, "with no in-run fit, minutes is null — not a low number");
  check(e.confidence === "none", "and confidence says `none` rather than `low`");
  check(e.caveats.some(c => /deliberately no duration/.test(c)),
    "the refusal is stated as deliberate, so a caller does not read it as a bug");
  check(e.units.low > 0, "units are still reported — ranking works without a scale");
}

// --- 2. the missing dominant term is announced ----------------------------
{
  const withoutTarget = structuralProxy({ ...BASE, reads_workspace: true, target_bytes: 0 });
  check(withoutTarget.caveats.some(c => /dominant cost term is absent/.test(c)),
    "reads the target with no measured size → caveat, never a quiet small number");
  check(withoutTarget.terms.workspace === 0, "and the workspace term is honestly 0, not guessed");

  const withTarget = structuralProxy({ ...BASE, reads_workspace: true, target_bytes: 5_000_000 });
  check(withTarget.caveats.length === 0, "with a measured target, no caveat");
  check(withTarget.terms.workspace > withTarget.terms.artifact,
    "and the workspace term dominates — the whole point of adding it");
}

// --- unresolved declared inputs are not silently zero ---------------------
{
  const p = structuralProxy({ ...BASE, consumes_count: 4, artifact_bytes: 0 });
  check(p.caveats.some(c => /could not be resolved to bytes/.test(c)),
    "declared inputs that could not be resolved produce a caveat, not an unfounded 0");
}

// --- 3. one sample is not a fit -------------------------------------------
{
  check(fitRunFactor([{ units: 2, actual_minutes: 10 }]) === null,
    "one sample yields no fit — a single observation must not pass as a measurement");
  check(fitRunFactor([]) === null, "no samples yields no fit");

  const fit = fitRunFactor([
    { units: 2, actual_minutes: 10 },
    { units: 4, actual_minutes: 20 },
  ]);
  check(fit?.minutes_per_unit === 5, `two consistent samples fit 5 min/unit (got ${fit?.minutes_per_unit})`);
  check(fit?.confidence === "low", "two samples is low confidence, and says so");
  check(fitRunFactor(Array.from({ length: 8 }, () => ({ units: 1, actual_minutes: 3 })))?.confidence === "high",
    "eight samples reaches high confidence");
}

// --- the fit is a median, so one outlier does not move the projection ------
{
  const clean = fitRunFactor([
    { units: 1, actual_minutes: 5 }, { units: 1, actual_minutes: 5 }, { units: 1, actual_minutes: 5 },
  ])!;
  const withOutlier = fitRunFactor([
    { units: 1, actual_minutes: 5 }, { units: 1, actual_minutes: 5 },
    { units: 1, actual_minutes: 5 }, { units: 1, actual_minutes: 900 },
  ])!;
  check(Math.abs(withOutlier.minutes_per_unit - clean.minutes_per_unit) <= 1,
    `a retry storm does not drag the projection (${clean.minutes_per_unit} → ${withOutlier.minutes_per_unit})`);
}

// --- 4. the band is the declared iteration count, not an invented spread ---
{
  const flat = structuralProxy({ ...BASE, artifact_bytes: 2000 });
  check(flat.units_high === flat.units_low, "a non-delegating skill has no band — nothing is invented");

  const looped = structuralProxy({ ...BASE, artifact_bytes: 2000, delegates: true, max_iterations: 5 });
  check(Math.abs(looped.units_high / looped.units_low - 5) < 0.01,
    "a delegating skill's band width IS max_iterations — declared, not fitted");
}

// --- a zero-input skill is not free ---------------------------------------
{
  const p = structuralProxy(BASE);
  check(p.units_low === WEIGHTS.base_units, "a skill with no declared inputs still costs the base floor — planning is work");
}

// --- the real case that motivated the term --------------------------------
{
  // Read from the live catalog, not a fixture: if someone drops
  // reads_workspace: from this skill, the estimator silently loses its dominant
  // term and this assertion is what notices.
  const i = readSkillInputs("re/reverse-engineering", 5_000_000);
  check(i.reads_workspace === true && i.consumes_count === 0,
    "re/reverse-engineering: consumes: [] and reads_workspace: true, as measured");
  const withTerm = structuralProxy(i);
  const asBeforeTheFix = structuralProxy({ ...i, reads_workspace: false });
  check(withTerm.units_low > asBeforeTheFix.units_low * 100,
    `the term is the difference between an estimate and nothing ` +
    `(${asBeforeTheFix.units_low} → ${withTerm.units_low} units)`);
}

// --- a capped enumeration must not project a confident small number --------
{
  // arch/project-map caps depth on oversized trees. A capped count undercounts,
  // so every estimate derived from it is a floor. Absorbing that silently is how
  // a big target gets a small budget.
  const capped = structuralProxy({
    ...BASE, reads_workspace: true, target_bytes: 1_000_000, target_is_lower_bound: true,
  });
  check(capped.caveats.some(c => /LOWER BOUND/.test(c)),
    "a capped target magnitude propagates as a lower-bound caveat, not silently");

  const complete = structuralProxy({
    ...BASE, reads_workspace: true, target_bytes: 1_000_000, target_is_lower_bound: false,
  });
  check(complete.caveats.length === 0, "a complete enumeration carries no such caveat");
  check(capped.units_low === complete.units_low,
    "and the number itself is unchanged — the caveat is the signal, not a fudged value");
}

// --- the magnitude the estimator consumes is the TEXT surface --------------
{
  // Measured on a real 12,135-file .NET solution by `file`-verifying content:
  // 35 % of bytes are text. Feeding all 462 MB instead of the 163 MB text
  // surface overestimates that target 2.8x — and the wrong number looks exactly
  // like the right one, which is why this is pinned rather than trusted.
  //
  // The ratio here was itself corrected once: an extension-allowlist pass
  // reported 23 % text and a 4.2x factor. It was wrong by half, because an
  // allowlist files every extension it does not recognise as non-text.
  const sb = mkdtempSync(join(tmpdir(), "spor-text-"));
  const textOnly = join(sb, "text.json");
  const everything = join(sb, "all.json");
  writeFileSync(textOnly, JSON.stringify({
    schema_version: "1",
    magnitude: { files: 11206, bytes: 163_000_000, band: "XL", is_lower_bound: false,
                 text_share_of_bytes: 0.352 },
  }));
  writeFileSync(everything, JSON.stringify({
    schema_version: "1",
    magnitude: { files: 12136, bytes: 462_000_000, band: "XL", is_lower_bound: false },
  }));
  const t = readMagnitude(textOnly)!;
  const a = readMagnitude(everything)!;
  check(Math.round((a.bytes / t.bytes) * 10) / 10 === 2.8,
    `counting non-text inflates this target 2.8x (${Math.round(a.bytes / t.bytes * 10) / 10}x)`);
  check(t.text_share_of_bytes === 0.352,
    "text_share_of_bytes travels with the magnitude, so a low share is visible rather than implied");
  rmSync(sb, { recursive: true, force: true });
}

// --- the map is read rather than the number being hand-passed --------------
{
  const sb = mkdtempSync(join(tmpdir(), "spor-map-"));
  const mapPath = join(sb, "project-map.json");
  writeFileSync(mapPath, JSON.stringify({
    schema_version: "1",
    magnitude: { files: 320, bytes: 2_400_000, band: "M", is_lower_bound: true },
  }));
  const m = readMagnitude(mapPath)!;
  check(m.bytes === 2_400_000 && m.band === "M", "readMagnitude() extracts the measured target");

  const out = execFileSync("npx", ["tsx", SCRIPT, "re/reverse-engineering",
    "--project-map", mapPath, "--format", "json"], { encoding: "utf-8" });
  const parsed = JSON.parse(out);
  check(parsed.terms.workspace === 2400,
    `the workspace term comes from the map, not a flag (got ${parsed.terms.workspace})`);
  check(parsed.caveats.some((c: string) => /LOWER BOUND/.test(c)),
    "and the map's lower-bound flag reaches the CLI output");

  check(readMagnitude(join(sb, "nope.json")) === null, "a missing map yields null rather than throwing");
  writeFileSync(join(sb, "bad.json"), "{not json");
  check(readMagnitude(join(sb, "bad.json")) === null, "an unparseable map yields null rather than throwing");
  rmSync(sb, { recursive: true, force: true });
}

// --- end to end ------------------------------------------------------------
{
  const sb = mkdtempSync(join(tmpdir(), "spor-est-"));
  const samples = join(sb, "s.json");
  writeFileSync(samples, JSON.stringify([
    { units: 10, actual_minutes: 20 }, { units: 5, actual_minutes: 10 },
  ]));
  const out = execFileSync("npx", ["tsx", SCRIPT, "re/reverse-engineering", "--target-kb", "5000",
    "--samples", samples, "--format", "json"], { encoding: "utf-8" });
  const parsed = JSON.parse(out);
  check(parsed.minutes !== null && parsed.minutes.low > 0,
    "CLI projects minutes once calibrated");
  check(parsed.samples === 2 && parsed.confidence === "low",
    "and carries its sample count and confidence with the number");

  const uncal = execFileSync("npx", ["tsx", SCRIPT, "re/reverse-engineering", "--target-kb", "5000",
    "--format", "json"], { encoding: "utf-8" });
  check(JSON.parse(uncal).minutes === null, "CLI refuses to project minutes uncalibrated");
  rmSync(sb, { recursive: true, force: true });
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
