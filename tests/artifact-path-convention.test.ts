#!/usr/bin/env node
/**
 * Pin the artifact-folder naming convention.
 *
 * Run artifacts live at .specorigin/state/runs/<run-id>/<scope>/<skill-name>/ — the path
 * each SKILL.md declares in its Outputs. Plan action ids identify plan-graph
 * nodes, never folders: an executor that materializes <action-id> dirs
 * produces abstract, unbrowsable run trees (t1/, emit-3/) and breaks every
 * consumes: path in the DAG, which resolve by skill name.
 *
 * This test verifies:
 *   1. No canonical source instructs writing to an <action-id> folder.
 *   2. spor:execute cites the skill-name convention.
 *   3. project.yaml declares conventions.artifact_dir_naming: skill-name
 *      and ProjectConfig.schema.yaml admits it.
 *   4. Every SKILL.md run-dir output path puts the skill name (not a bare
 *      id placeholder) directly under the scope segment.
 */
import { execSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SPECORIGIN = join(REPO_ROOT, "specorigin");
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
    else if (p.endsWith(".md")) out.push(p);
  }
  return out;
}

process.stderr.write("\nartifact-path convention pinning\n");

// ----------------------------------------------------------------------
// 1. No canonical source uses <action-id> as a folder segment.
// ----------------------------------------------------------------------
const canonicalMd = walk(SPECORIGIN);
const offenders = canonicalMd.filter(p => readFileSync(p, "utf-8").includes("<action-id>"));
if (offenders.length === 0) ok("no canonical source materializes <action-id> folders");
else for (const p of offenders) fail(`<action-id> folder reference in ${p.replace(REPO_ROOT + "/", "")}`);

// ----------------------------------------------------------------------
// 2. spor:execute records output to the skill-name folder.
// ----------------------------------------------------------------------
const executeBody = readFileSync(join(SPECORIGIN, "commands", "execute.md"), "utf-8");
if (executeBody.includes(".specorigin/state/runs/<run-id>/<scope>/<skill-name>/"))
  ok("spor:execute records output to <scope>/<skill-name>/");
else fail("spor:execute does not cite the <scope>/<skill-name>/ output path");
if (/action ids name plan-graph nodes, never folders/i.test(executeBody))
  ok("spor:execute pins the action-ids-are-not-folders admonition");
else fail("spor:execute missing the action-ids-are-not-folders admonition");

// ----------------------------------------------------------------------
// 3. Convention declared in project.yaml and admitted by the schema.
// ----------------------------------------------------------------------
const projectCfg = yaml.load(
  readFileSync(join(SPECORIGIN, "configs", "project.yaml"), "utf-8"),
) as { conventions?: { artifact_dir_naming?: string } };
if (projectCfg.conventions?.artifact_dir_naming === "skill-name")
  ok("project.yaml declares conventions.artifact_dir_naming: skill-name");
else fail(`project.yaml artifact_dir_naming is ${projectCfg.conventions?.artifact_dir_naming ?? "(absent)"}`);

const projectSchema = yaml.load(
  readFileSync(join(SPECORIGIN, "schemas", "ProjectConfig.schema.yaml"), "utf-8"),
) as { properties?: { conventions?: { properties?: Record<string, { enum?: string[] }> } } };
const namingProp = projectSchema.properties?.conventions?.properties?.artifact_dir_naming;
if (namingProp?.enum?.includes("skill-name")) ok("ProjectConfig.schema.yaml admits artifact_dir_naming: skill-name");
else fail("ProjectConfig.schema.yaml conventions block missing artifact_dir_naming");

// ----------------------------------------------------------------------
// 4. Every SKILL.md run-dir path has the skill name under the scope segment.
//    A bare id placeholder directly under <scope>/ is the defect this
//    convention exists to prevent.
// ----------------------------------------------------------------------
const RUN_PATH = /<run-dir>\/([a-z]+)\/([^/`\s.]+)/g;
let pathCount = 0;
let badPaths = 0;
for (const p of walk(join(SPECORIGIN, "skills"))) {
  const body = readFileSync(p, "utf-8");
  for (const m of body.matchAll(RUN_PATH)) {
    pathCount += 1;
    const underScope = m[2];
    // <target> is the integration scope's namespace segment (github/jira/…),
    // part of the skill path integration/<target>/<skill> — not a plan-action id.
    if (underScope === "<target>") continue;
    if (/^<[^>]+>$/.test(underScope)) {
      badPaths += 1;
      fail(`${p.replace(REPO_ROOT + "/", "")}: id placeholder directly under scope: ${m[0]}`);
    }
  }
}
if (badPaths === 0) ok(`all ${pathCount} SKILL.md run-dir paths put the skill name under the scope segment`);

// ----------------------------------------------------------------------
// 4b. Root-agnosticism (ADR-010 D1, WP3.5): no skill BODY hardcodes the
//     data root — placement tokens (<run-dir>, <sources-dir>, …) only.
//     Frontmatter is exempt: consumes_extra patterns are the declarative
//     read-set contract consumed by audit-read-set.ts (migrates with the
//     audit layer, not with prose).
// ----------------------------------------------------------------------
{
  let literalRoots = 0;
  for (const p of walk(join(SPECORIGIN, "skills")).filter(f => f.endsWith("SKILL.md"))) {
    const text = readFileSync(p, "utf-8");
    const fmEnd = /^---\n[\s\S]*?\n---/.exec(text)?.[0].length ?? 0;
    const body = text.slice(fmEnd);
    if (body.includes("spor/")) {
      literalRoots += 1;
      fail(`${p.replace(REPO_ROOT + "/", "")}: literal data root in skill body — use placement tokens`);
    }
  }
  if (literalRoots === 0) ok("no skill body hardcodes the data root (placement tokens only)");
}

// ----------------------------------------------------------------------
// 5. Structural enforcement: the executor passes output_dir explicitly —
//    the writing agent never reconstructs the path.
// ----------------------------------------------------------------------
if (executeBody.includes("parameters.output_dir"))
  ok("spor:execute derives and passes parameters.output_dir at dispatch");
else fail("spor:execute does not pass parameters.output_dir — writers left to improvise paths");
if (executeBody.includes("validate-run-layout.ts"))
  ok("spor:execute verifies the run tree at run end (validate-run-layout.ts)");
else fail("spor:execute missing the run-end layout verification step");

// ----------------------------------------------------------------------
// 6. validate-run-layout.ts end-to-end: skill-named and qualifier-suffixed
//    folders pass; an action-id folder is rejected.
// ----------------------------------------------------------------------
const VALIDATOR = join(SPECORIGIN, "scripts", "validate-run-layout.ts");
const sandbox = mkdtempSync(join(tmpdir(), "run-layout-"));
try {
  const runDir = join(sandbox, "20260717-000000-layout-probe");
  mkdirSync(join(runDir, "re", "extract-requirements"), { recursive: true });
  mkdirSync(join(runDir, "sec", "compliance-check-re"), { recursive: true });

  try {
    execSync(`npx tsx ${VALIDATOR} ${runDir}`, { cwd: REPO_ROOT, stdio: "pipe" });
    ok("validator passes skill-named and qualifier-suffixed folders");
  } catch {
    fail("validator rejected a compliant layout (skill name + qualifier suffix)");
  }

  mkdirSync(join(runDir, "dev", "t1"), { recursive: true });
  let rejected = false;
  let stderr = "";
  try {
    execSync(`npx tsx ${VALIDATOR} ${runDir}`, { cwd: REPO_ROOT, stdio: "pipe" });
  } catch (err) {
    rejected = true;
    stderr = String((err as { stderr?: Buffer }).stderr ?? "");
  }
  if (rejected && stderr.includes("dev/t1")) ok("validator rejects an action-id folder (dev/t1) and names it");
  else fail("validator failed to reject the action-id folder dev/t1");
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

// ----------------------------------------------------------------------
if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
