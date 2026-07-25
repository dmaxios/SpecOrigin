#!/usr/bin/env node
/**
 * Validate one run directory's folder layout against the declared skill tree.
 *
 * The artifact-folder convention (project.yaml conventions.artifact_dir_naming)
 * says run output lives at .specorigin/state/runs/<run-id>/<scope>/<skill-name>/ — plan
 * action ids name plan-graph nodes, never folders. This validator checks the
 * outcome rather than the instruction, so it catches every origin of an
 * id-named folder: a stale bootstrap, a planner injecting output paths, or a
 * dispatch agent improvising a folder from the nearest value in context.
 *
 * Rules per scope directory:
 *   - Each subdirectory must be a declared skill name for that scope, or a
 *     skill name plus a qualifier suffix ("<skill>-<qualifier>", the
 *     repeated-dispatch disambiguation — e.g. compliance-check-re).
 *   - The integration scope nests one level deeper: <target>/<skill> per
 *     skills/integration/<target>/<skill>/.
 *   - Directories starting with "_" (e.g. _context) and plain files are
 *     out of scope; fan-out id subfolders live INSIDE skill folders and are
 *     not descended into.
 *
 * Usage:
 *   npx tsx specorigin/scripts/validate-run-layout.ts <run-dir>
 *
 * Exit codes: 0 layout OK; 1 violations found; 2 invocation error.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SKILLS_ROOT = join(REPO_ROOT, "specorigin", "skills");

function subdirs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(n => {
    if (n.startsWith("_") || n.startsWith(".")) return false;
    return statSync(join(dir, n)).isDirectory();
  });
}

/** skill tree: scope → set of skill names; integration → target → set of names */
function declaredSkills(): { scopes: Map<string, Set<string>>; integration: Map<string, Set<string>> } {
  const scopes = new Map<string, Set<string>>();
  const integration = new Map<string, Set<string>>();
  for (const scope of subdirs(SKILLS_ROOT)) {
    if (scope === "integration") {
      for (const target of subdirs(join(SKILLS_ROOT, scope))) {
        integration.set(target, new Set(subdirs(join(SKILLS_ROOT, scope, target))));
      }
    } else {
      scopes.set(scope, new Set(subdirs(join(SKILLS_ROOT, scope))));
    }
  }
  return { scopes, integration };
}

/** name is a declared skill, or "<skill>-<qualifier>" for a declared skill */
function matchesSkill(name: string, skills: Set<string>): boolean {
  if (skills.has(name)) return true;
  for (const s of skills) if (name.startsWith(`${s}-`)) return true;
  return false;
}

function main(): number {
  const [runDirArg] = process.argv.slice(2);
  if (!runDirArg) {
    process.stderr.write("usage: validate-run-layout.ts <run-dir>\n");
    return 2;
  }
  const runDir = resolve(runDirArg);
  if (!existsSync(runDir)) {
    process.stderr.write(`ERROR: run dir not found: ${runDir}\n`);
    return 2;
  }

  const { scopes, integration } = declaredSkills();
  const violations: string[] = [];

  for (const scopeDir of subdirs(runDir)) {
    if (scopeDir === "integration") {
      for (const target of subdirs(join(runDir, "integration"))) {
        const targetSkills = integration.get(target);
        if (!targetSkills) {
          violations.push(`integration/${target}: not a declared integration target`);
          continue;
        }
        for (const name of subdirs(join(runDir, "integration", target))) {
          if (!matchesSkill(name, targetSkills)) {
            violations.push(`integration/${target}/${name}: not a declared skill name — artifact folders are skill-named, action ids never name folders`);
          }
        }
      }
      continue;
    }
    const scopeSkills = scopes.get(scopeDir);
    if (!scopeSkills) {
      violations.push(`${scopeDir}/: not a declared scope`);
      continue;
    }
    for (const name of subdirs(join(runDir, scopeDir))) {
      if (!matchesSkill(name, scopeSkills)) {
        violations.push(`${scopeDir}/${name}: not a declared skill name — artifact folders are skill-named, action ids never name folders`);
      }
    }
  }

  if (violations.length > 0) {
    process.stderr.write(`FAIL: run layout violations in ${basename(runDir)}:\n`);
    for (const v of violations) process.stderr.write(`  - ${v}\n`);
    return 1;
  }
  process.stdout.write(`PASS: run layout OK (${basename(runDir)})\n`);
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("validate-run-layout.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
