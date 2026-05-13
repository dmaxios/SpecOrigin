#!/usr/bin/env node
/**
 * Pin the Wave B subagent iteration-cap doctrine.
 *
 * ADR-006 §Negative explicitly names "infinite compile-fix loops" as a risk
 * of the subagent-delegated bridge layer. The framework's defenses today are:
 *
 *   1. `SkillFrontmatter.schema.yaml` requires `max_iterations` (1..20)
 *      whenever `delegation: subagent`.
 *   2. Each subagent-delegated SKILL.md body documents the cap and the
 *      partial_complete behavior when the cap binds.
 *   3. `dev/governance-check` GD-BRIEF-CAP and `qa/governance-check`
 *      GQ-BRIEF-CAP are `block`-severity rules requiring each emitted brief
 *      to carry max_iterations matching the producing skill's declared cap.
 *
 * Removing or silently gutting any of these de-fangs the cost-DoS protection
 * recommended in the 2026-05-13 security assessment §3. This test fails
 * whenever the doctrine drifts — so the cap stays load-bearing.
 *
 * Out of scope (runtime): the governance-check rules run at dispatch time
 * against the emitted brief. This test is the *static* CI gate that catches
 * doctrine drift before any brief is ever emitted.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SKILLS_DIR = `${REPO_ROOT}/.specorigin/skills`;
const SCHEMA_PATH = `${REPO_ROOT}/.specorigin/schemas/SkillFrontmatter.schema.yaml`;
const HARD_CAP = 20;

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nWave B subagent-cap doctrine pinning\n");

// ----------------------------------------------------------------------
// 1. Schema: max_iterations is required when delegation: subagent, with
//    1..HARD_CAP bounds. The schema is the static enforcement layer; if
//    these constraints relax, every other guarantee below becomes voluntary.
// ----------------------------------------------------------------------

interface SchemaProperties {
  max_iterations?: {
    type?: string;
    minimum?: number;
    maximum?: number;
  };
}
interface SchemaDoc {
  properties?: SchemaProperties;
  allOf?: Array<{
    if?: { properties?: { delegation?: { const?: string } } };
    then?: { required?: string[] };
  }>;
}

const schemaDoc = yaml.load(readFileSync(SCHEMA_PATH, "utf-8")) as SchemaDoc;
const maxIterProp = schemaDoc?.properties?.max_iterations;

if (!maxIterProp || maxIterProp.type !== "integer") {
  fail("SkillFrontmatter.schema.yaml: properties.max_iterations is missing or not 'integer'");
} else {
  ok("schema: properties.max_iterations is integer");
}
if (maxIterProp?.minimum !== 1) {
  fail(`SkillFrontmatter.schema.yaml: properties.max_iterations.minimum is ${maxIterProp?.minimum}, expected 1`);
} else {
  ok("schema: max_iterations.minimum = 1");
}
if (maxIterProp?.maximum !== HARD_CAP) {
  fail(`SkillFrontmatter.schema.yaml: properties.max_iterations.maximum is ${maxIterProp?.maximum}, expected ${HARD_CAP}`);
} else {
  ok(`schema: max_iterations.maximum = ${HARD_CAP} (hard cap)`);
}

const subagentClause = (schemaDoc.allOf ?? []).find(
  c => c?.if?.properties?.delegation?.const === "subagent",
);
if (!subagentClause) {
  fail("schema: no `if delegation === 'subagent'` allOf clause found");
} else if (!subagentClause.then?.required?.includes("max_iterations")) {
  fail("schema: delegation:subagent clause does not require max_iterations");
} else {
  ok("schema: delegation:subagent → required: [max_iterations]");
}

// ----------------------------------------------------------------------
// 2. Every delegation:subagent SKILL.md has max_iterations in frontmatter
//    AND references max_iterations in its body. Frontmatter without body
//    discussion means the skill is silently relying on a constraint it
//    cannot communicate to its downstream subagent.
// ----------------------------------------------------------------------

function parseFrontmatter(content: string): Record<string, unknown> | null {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return null;
  const doc = yaml.load(match[1]);
  return typeof doc === "object" && doc !== null ? (doc as Record<string, unknown>) : null;
}

interface SubagentSkill {
  relPath: string;
  name: string;
  maxIterations: number;
  body: string;
}

const skillPaths = [
  ...(await glob("*/*/SKILL.md", { cwd: SKILLS_DIR })),
  ...(await glob("*/*/*/SKILL.md", { cwd: SKILLS_DIR })),
].sort();

const subagentSkills: SubagentSkill[] = [];
for (const rel of skillPaths) {
  const content = readFileSync(`${SKILLS_DIR}/${rel}`, "utf-8");
  const fm = parseFrontmatter(content);
  if (!fm) continue;
  if (fm.delegation !== "subagent") continue;

  const name = typeof fm.name === "string" ? fm.name : rel;
  const mi = fm.max_iterations;
  if (typeof mi !== "number" || !Number.isInteger(mi)) {
    fail(`${name}: delegation:subagent but max_iterations is missing or not an integer (got ${JSON.stringify(mi)})`);
    continue;
  }
  if (mi < 1 || mi > HARD_CAP) {
    fail(`${name}: max_iterations=${mi} outside [1, ${HARD_CAP}]`);
    continue;
  }
  ok(`${name}: max_iterations=${mi} (within [1, ${HARD_CAP}])`);

  // Body must reference the cap so the doctrine isn't just frontmatter-only.
  const body = content.replace(/^---\n[\s\S]*?\n---\n/, "");
  if (!body.includes("max_iterations")) {
    fail(`${name}: skill body does not reference 'max_iterations' — doctrine is frontmatter-only`);
  } else {
    ok(`${name}: body references 'max_iterations'`);
  }
  subagentSkills.push({ relPath: rel, name, maxIterations: mi, body });
}

if (subagentSkills.length === 0) {
  fail("no delegation:subagent skills found — either the corpus regressed or the glob is wrong");
} else {
  ok(`enumerated ${subagentSkills.length} delegation:subagent skill(s)`);
}

// ----------------------------------------------------------------------
// 3. dev/governance-check has GD-BRIEF-CAP (block) and qa/governance-check
//    has GQ-BRIEF-CAP (block). Both must mention delegation:subagent,
//    max_iterations, and the schema hard cap.
// ----------------------------------------------------------------------

interface GovernancePin {
  scope: "dev" | "qa";
  rule: string;
}

const govPins: GovernancePin[] = [
  { scope: "dev", rule: "GD-BRIEF-CAP" },
  { scope: "qa", rule: "GQ-BRIEF-CAP" },
];

for (const pin of govPins) {
  const path = `${SKILLS_DIR}/${pin.scope}/governance-check/SKILL.md`;
  let body: string;
  try {
    body = readFileSync(path, "utf-8");
  } catch {
    fail(`${pin.scope}/governance-check/SKILL.md missing — cannot validate ${pin.rule}`);
    continue;
  }
  const ruleLineMatch = body
    .split("\n")
    .find(l => l.includes(`\`${pin.rule}\``) || l.includes(pin.rule));
  if (!ruleLineMatch) {
    fail(`${pin.scope}/governance-check: rule ${pin.rule} is missing`);
    continue;
  }
  if (!/\bblock\b/i.test(ruleLineMatch)) {
    fail(`${pin.scope}/governance-check: rule ${pin.rule} is not 'block' severity`);
  } else {
    ok(`${pin.scope}/governance-check: ${pin.rule} present at block severity`);
  }
  for (const token of ["max_iterations", "delegation: subagent", String(HARD_CAP)]) {
    if (!ruleLineMatch.includes(token)) {
      fail(`${pin.scope}/governance-check: ${pin.rule} does not cite '${token}'`);
    } else {
      ok(`${pin.scope}/governance-check: ${pin.rule} cites '${token}'`);
    }
  }
}

// ----------------------------------------------------------------------
// 4. ADR-006 must still name the runaway-loop risk. If this paragraph is
//    deleted, the doctrine has lost its rationale and the test should fail
//    so the next maintainer sees the assessment §3 risk again.
// ----------------------------------------------------------------------

const adr006 = readFileSync(`${REPO_ROOT}/docs/decisions/ADR-006-implementation-bridge.md`, "utf-8");
if (!/infinite compile-fix loops|runaway.*loop/i.test(adr006)) {
  fail("ADR-006 no longer names the runaway-loop risk that motivates max_iterations");
} else {
  ok("ADR-006 still names the runaway-loop / infinite compile-fix loop risk");
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
