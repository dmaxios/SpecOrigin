#!/usr/bin/env node
/**
 * Pin the skill<->profile applicability contract (ADR-012 D3).
 *
 * `requires_aspects:` declares the tech-profile aspects a skill needs before it is
 * applicable. It replaces the folder-level categorization a per-domain scope would have
 * provided (ADR-012 alternative A/D), so the guards live here rather than in a directory
 * rule. This test verifies:
 *
 *   1. Registry-bound vocabulary — every declared aspect is in DECLARABLE_ASPECTS, the
 *      list derived from ASPECT_REGISTRY. One vocabulary for composition and
 *      applicability; they cannot drift (ADR-012 §Design-constraint 3).
 *   2. Defaults open — the field is absent from the overwhelming majority of the catalog,
 *      and absence means universally applicable (ADR-012 §Design-constraint 2). A backfill
 *      that quietly gated most of the catalog would be caught here.
 *   3. Shape — non-empty array of unique strings; no empty declarations.
 *   4. Manifest carry — the generated Applicability block lists exactly the gated skills,
 *      grouped by aspect, so planners route without opening any SKILL.md.
 *   5. Scope slices carry their own gated entries (planners read the slice, not the index).
 *   6. Silent-omission guard — every planning skill carries the doctrine sentence telling
 *      it to report a skipped gated skill rather than drop it. This is the mitigation
 *      ADR-012 §Negative names as load-bearing: a mis-declared aspect makes a skill
 *      invisible rather than failing loudly.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { DECLARABLE_ASPECTS } from "../specorigin/scripts/load-profile.js";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SKILLS = join(REPO_ROOT, "specorigin", "skills");
const SCOPES = ["re", "arch", "sec", "dev", "qa", "ux", "pm", "integration"] as const;
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name === "SKILL.md") out.push(p);
  }
  return out;
}
function frontmatter(text: string): Record<string, unknown> {
  const m = /^---\s*\n([\s\S]*?)\n---/.exec(text);
  return m ? ((yaml.load(m[1]) ?? {}) as Record<string, unknown>) : {};
}

process.stderr.write("\nADR-012 D3: applicability contract\n");

const skillPaths = walk(SKILLS);
const gated: { name: string; aspects: string[] }[] = [];
let shapeOk = true;
let vocabOk = true;

for (const p of skillPaths) {
  const fm = frontmatter(readFileSync(p, "utf-8"));
  const name = typeof fm.name === "string" ? fm.name : p;
  const declared = fm.requires_aspects;
  if (declared === undefined) continue;

  if (!Array.isArray(declared) || declared.length === 0) {
    fail(`${name}: requires_aspects must be a non-empty array (got ${JSON.stringify(declared)})`);
    shapeOk = false;
    continue;
  }
  const aspects = declared.filter((a): a is string => typeof a === "string");
  if (aspects.length !== declared.length) {
    fail(`${name}: requires_aspects contains a non-string entry`);
    shapeOk = false;
  }
  if (new Set(aspects).size !== aspects.length) {
    fail(`${name}: requires_aspects has duplicate entries`);
    shapeOk = false;
  }
  for (const aspect of aspects) {
    if (!DECLARABLE_ASPECTS.includes(aspect)) {
      fail(
        `${name}: requires_aspects names '${aspect}', absent from ASPECT_REGISTRY ` +
          `(declarable: ${DECLARABLE_ASPECTS.join(", ")})`,
      );
      vocabOk = false;
    }
  }
  gated.push({ name, aspects });
}

if (vocabOk) ok(`every declared aspect is registry-bound (${gated.length} gated skill(s))`);
if (shapeOk) ok("declarations are non-empty arrays of unique strings");

// 2. Defaults open. The field is an exception, not the norm — if a backfill ever gated the
// bulk of the catalog, applicability would have quietly become a second scope system.
const gatedShare = gated.length / skillPaths.length;
if (gatedShare < 0.25) {
  ok(`defaults open: ${gated.length}/${skillPaths.length} skills gated (${(gatedShare * 100).toFixed(1)}%)`);
} else {
  fail(
    `defaults-open violated: ${gated.length}/${skillPaths.length} skills gated. Absence of ` +
      `requires_aspects must remain the norm (ADR-012 §Design-constraint 2).`,
  );
}

// 3. Manifest carry — generated block matches the frontmatter it was generated from.
const manifest = readFileSync(join(SKILLS, "MANIFEST.md"), "utf-8");
const block = /^## Applicability\n([\s\S]*?)(?=\n## )/m.exec(manifest);
if (gated.length === 0) {
  ok("no gated skills; applicability block correctly absent");
} else if (!block) {
  fail("skills/MANIFEST.md has gated skills but no '## Applicability' block — build:manifest drift");
} else {
  let carryOk = true;
  for (const { name, aspects } of gated) {
    for (const aspect of aspects) {
      const line = new RegExp(`^- \`${aspect}\` — .*\`${name.replace("/", "\\/")}\``, "m");
      if (!line.test(block[1])) {
        fail(`MANIFEST Applicability block missing \`${name}\` under \`${aspect}\``);
        carryOk = false;
      }
    }
  }
  // No phantom entries: every backticked skill name in the block is really gated.
  const listed = [...block[1].matchAll(/`([a-z]+\/[a-z0-9/-]+)`/g)].map(m => m[1]);
  for (const n of listed) {
    if (!gated.some(g => g.name === n)) {
      fail(`MANIFEST Applicability block lists \`${n}\`, which declares no requires_aspects`);
      carryOk = false;
    }
  }
  if (carryOk) ok("MANIFEST Applicability block matches frontmatter exactly (no gaps, no phantoms)");
}

// 4. Scope slices carry their own gated entries — planners read the slice, not the index.
let sliceOk = true;
for (const scope of SCOPES) {
  const slicePath = join(SKILLS, scope, "MANIFEST.md");
  if (!existsSync(slicePath)) continue;
  const slice = readFileSync(slicePath, "utf-8");
  const scopeGated = gated.filter(g => g.name.startsWith(`${scope}/`));
  for (const { name } of scopeGated) {
    if (!slice.includes(`\`${name}\``) || !/^## Applicability/m.test(slice)) {
      fail(`${scope}/MANIFEST.md slice missing applicability entry for \`${name}\``);
      sliceOk = false;
    }
  }
}
if (sliceOk) ok("scope slices carry their own gated entries");

// 5. requires_aspects composes with standalone (ADR-012 D3 §Interaction). Applicability is a
// planning-time filter, not a safety property — à la carte there is no project declaration to
// resolve against, so the gate is inert. The declaration must still travel into the pack so the
// skill states its assumption even where nothing enforces it.
const packDir = join(REPO_ROOT, "dist", "plugin", "spor", "skills");
const gatedStandalone = gated.filter(g => {
  const [scope, ...rest] = g.name.split("/");
  const p = join(SKILLS, scope, ...rest, "SKILL.md");
  return existsSync(p) && frontmatter(readFileSync(p, "utf-8")).standalone === true;
});
if (gatedStandalone.length === 0) {
  ok("no gated skill declares standalone; interaction vacuously holds");
} else if (!existsSync(packDir)) {
  ok(`${gatedStandalone.length} gated standalone skill(s); pack not built, emission check skipped`);
} else {
  let packOk = true;
  for (const { name, aspects } of gatedStandalone) {
    const emitted = join(packDir, `spor-${name.replace(/\//g, "-")}`, "SKILL.md");
    if (!existsSync(emitted)) {
      fail(`standalone gated skill ${name} missing from the plugin pack`);
      packOk = false;
      continue;
    }
    const meta = (frontmatter(readFileSync(emitted, "utf-8")).metadata ?? {}) as Record<string, unknown>;
    const carried = Array.isArray(meta.requires_aspects) ? meta.requires_aspects : [];
    if (aspects.some(a => !carried.includes(a))) {
      fail(`plugin emission for ${name} drops requires_aspects (metadata carried ${JSON.stringify(carried)})`);
      packOk = false;
    }
  }
  if (packOk) {
    ok(`gated skills may be standalone; ${gatedStandalone.length} carry requires_aspects into the pack`);
  }
}

// 6. Silent-omission guard in every planning skill.
let plannerOk = true;
for (const scope of SCOPES) {
  const planPath = join(SKILLS, scope, "plan", "SKILL.md");
  if (!existsSync(planPath)) continue;
  const body = readFileSync(planPath, "utf-8");
  if (!/aspect-gated skills whose aspects are unmet/.test(body)) {
    fail(`${scope}/plan does not carry the aspect-gating admonition`);
    plannerOk = false;
  } else if (!/skipped/.test(body)) {
    fail(`${scope}/plan gates on aspects but never says to report the skip`);
    plannerOk = false;
  }
}
if (plannerOk) ok("every planning skill carries the report-the-skip admonition (silent-omission guard)");

// ----------------------------------------------------------------------
if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
