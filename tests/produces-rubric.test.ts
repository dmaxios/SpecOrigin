#!/usr/bin/env node
/**
 * Skill granularity rubric — `produces:` declaration pinning.
 *
 * Closes the §4.4 gap in the 2026-05-13 security assessment: the assessment
 * recommended "require every skill to declare exactly one canonical output
 * artifact and validate that no other skill claims it. This makes producer/
 * consumer graph correctness a property of the manifest, not the planners."
 *
 * Today the schema treats `produces:` as optional during the 120-skill
 * migration. The strategic 24-skill subset (9 integration + 8 dev/emit-* +
 * qa/emit-tests + 6 governance-check) has been backfilled — these are the
 * skills whose audit-graph correctness is most security-relevant (integration
 * writes hit external systems; subagent-dispatched briefs are the canonical
 * Wave-B contract per ADR-006; governance reports are gate verdicts).
 *
 * This test verifies:
 *   1. The schema declares the produces: field with the right shape.
 *   2. Every integration-layer skill declares produces: (mandatory for the
 *      most-consequential write surface).
 *   3. Every delegation:subagent skill declares produces: pointing at its
 *      brief.md (mirrors the Wave B contract pinned by test:subagent-caps).
 *   4. Every governance-check skill declares produces: pointing at its
 *      governance-report.json.
 *   5. Declared produces: paths are globally unique (no two skills claim
 *      the same canonical artifact).
 *
 * Out of scope: forcing the full 120-skill backfill. Spec-layer skills (re/,
 * arch/, sec/, ux/, pm/, qa/ non-emit, dev/ non-emit) MAY adopt produces:
 * incrementally; CI will not break when they don't.
 */
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SCHEMA_PATH = join(REPO_ROOT, ".specorigin", "schemas", "SkillFrontmatter.schema.yaml");
const SKILLS_DIR = join(REPO_ROOT, ".specorigin", "skills");

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nskill granularity rubric — produces: declaration\n");

// ----------------------------------------------------------------------
// (1) Schema declares produces with the expected shape.
// ----------------------------------------------------------------------

interface SchemaDoc {
  properties?: {
    produces?: {
      type?: string;
      uniqueItems?: boolean;
      items?: { type?: string };
    };
  };
}

const schema = yaml.load(readFileSync(SCHEMA_PATH, "utf-8")) as SchemaDoc;
const p = schema.properties?.produces;
if (!p || p.type !== "array" || p.items?.type !== "string" || p.uniqueItems !== true) {
  fail(`SkillFrontmatter.schema.yaml does not declare produces: array<string> with uniqueItems`);
} else {
  ok("schema declares produces: array<string> with uniqueItems");
}

// ----------------------------------------------------------------------
// Enumerate every skill + its declared produces.
// ----------------------------------------------------------------------

interface SkillFm {
  name?: string;
  layer?: string;
  delegation?: string;
  produces?: string[];
}

function parseFm(content: string): SkillFm {
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const doc = yaml.load(m[1]);
  return typeof doc === "object" && doc !== null ? (doc as SkillFm) : {};
}

interface SkillInfo {
  name: string;
  relPath: string;
  layer: string;
  delegation?: string;
  produces: string[];
}

const skillPaths = [
  ...(await glob("*/*/SKILL.md", { cwd: SKILLS_DIR })),
  ...(await glob("*/*/*/SKILL.md", { cwd: SKILLS_DIR })),
].sort();

const skills: SkillInfo[] = [];
for (const rel of skillPaths) {
  const fm = parseFm(readFileSync(join(SKILLS_DIR, rel), "utf-8"));
  if (!fm.name) continue;
  skills.push({
    name: fm.name,
    relPath: rel,
    layer: fm.layer ?? "spec",
    delegation: fm.delegation,
    produces: Array.isArray(fm.produces) ? fm.produces.filter((x): x is string => typeof x === "string") : [],
  });
}

ok(`enumerated ${skills.length} skill(s) under .specorigin/skills/`);

// ----------------------------------------------------------------------
// (2) Every integration-layer skill MUST declare produces.
// ----------------------------------------------------------------------

const integrationSkills = skills.filter(s => s.layer === "integration");
let intMissing = 0;
for (const s of integrationSkills) {
  if (s.produces.length === 0) {
    fail(`${s.name}: layer:integration but no produces: declaration`);
    intMissing++;
  }
}
if (intMissing === 0 && integrationSkills.length > 0) {
  ok(`every integration-layer skill declares produces: (${integrationSkills.length} covered)`);
} else if (integrationSkills.length === 0) {
  fail("no integration-layer skills found — corpus regressed");
}

// ----------------------------------------------------------------------
// (3) Every delegation:subagent skill MUST declare produces and the path
//     MUST end with /brief.md (per ADR-006 brief-as-canonical-artifact).
// ----------------------------------------------------------------------

const subagentSkills = skills.filter(s => s.delegation === "subagent");
let subMissing = 0;
for (const s of subagentSkills) {
  if (s.produces.length === 0) {
    fail(`${s.name}: delegation:subagent but no produces: declaration`);
    subMissing++;
    continue;
  }
  const brief = s.produces.find(p2 => p2.endsWith("/brief.md"));
  if (!brief) {
    fail(`${s.name}: delegation:subagent but produces: does not include a */brief.md path (ADR-006 brief-as-canonical-artifact)`);
    subMissing++;
  }
}
if (subMissing === 0 && subagentSkills.length > 0) {
  ok(`every delegation:subagent skill declares produces pointing at brief.md (${subagentSkills.length} covered)`);
}

// ----------------------------------------------------------------------
// (4) Every <scope>/governance-check skill MUST declare produces ending
//     with /governance-check/governance-report.json.
// ----------------------------------------------------------------------

const governanceSkills = skills.filter(s => /\/governance-check$/.test(s.name));
let govMissing = 0;
for (const s of governanceSkills) {
  if (s.produces.length === 0) {
    fail(`${s.name}: governance-check skill but no produces: declaration`);
    govMissing++;
    continue;
  }
  const expectedSuffix = `${s.name}/governance-report.json`;
  if (!s.produces.some(p2 => p2 === expectedSuffix)) {
    fail(`${s.name}: produces: must include '${expectedSuffix}' (got ${JSON.stringify(s.produces)})`);
    govMissing++;
  }
}
if (govMissing === 0 && governanceSkills.length === 6) {
  ok(`every governance-check skill declares its canonical governance-report.json (${governanceSkills.length}/6 covered)`);
} else if (governanceSkills.length !== 6) {
  fail(`expected 6 governance-check skills (re/arch/dev/qa/ux/pm); found ${governanceSkills.length}`);
}

// ----------------------------------------------------------------------
// (5) Global uniqueness — no two skills declare the same produces path.
// ----------------------------------------------------------------------

const claims = new Map<string, string[]>();
for (const s of skills) {
  for (const path of s.produces) {
    const existing = claims.get(path) ?? [];
    existing.push(s.name);
    claims.set(path, existing);
  }
}
let dupes = 0;
for (const [path, owners] of claims) {
  if (owners.length > 1) {
    fail(`produces path '${path}' is claimed by multiple skills: ${owners.join(", ")}`);
    dupes++;
  }
}
if (dupes === 0) {
  const totalDeclared = [...claims.values()].reduce((a, b) => a + b.length, 0);
  ok(`every declared produces path is globally unique (${claims.size} unique paths from ${totalDeclared} declaration(s))`);
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
