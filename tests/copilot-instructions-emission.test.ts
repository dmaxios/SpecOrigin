#!/usr/bin/env node
/**
 * Copilot instructions emission test.
 *
 * Phase B of the Copilot CLI artifact adapter: the build emits
 * `.github/copilot-instructions.md` as a repo-wide system prompt readable by
 * both Copilot CLI (which does not auto-discover `.github/agents/`) and
 * Copilot Agent Mode in VS Code (which auto-discovers agents but lacks a
 * top-level orientation file).
 *
 * Threats pinned:
 *   1. The synthesizer silently drops a placeholder (typo'd marker, removed
 *      branch) — Copilot ends up without one of the auto-generated tables.
 *   2. The preamble template gets out of sync with the build (placeholder
 *      removed but synthesizer still tries to substitute it, or vice versa).
 *   3. The emitted file diverges from what's actually under `specorigin/` —
 *      e.g., the planners table is missing a planner or lists a stale one.
 *   4. The Copilot CLI orientation section is removed by accident, leaving
 *      CLI users with no guidance about meta-orchestrator dispatch.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..");
const instructionsPath = join(repoRoot, ".github", "copilot-instructions.md");

let failed = 0;
function check(label: string, cond: boolean, detail?: string) {
  if (cond) {
    process.stdout.write(`  ok  ${label}\n`);
  } else {
    process.stdout.write(`  FAIL ${label}${detail ? ` — ${detail}` : ""}\n`);
    failed += 1;
  }
}

async function main(): Promise<number> {
  process.stdout.write("copilot-instructions emission\n");

  check(
    "file exists at .github/copilot-instructions.md",
    existsSync(instructionsPath),
    "run `npm run build` to regenerate",
  );
  if (!existsSync(instructionsPath)) return 1;

  const content = readFileSync(instructionsPath, "utf-8");

  // ---- Static prose section markers ----
  check("has top-level title", /^# SpecOrigin — GitHub Copilot integration/m.test(content));
  check("references meta-orchestrator doctrine", /meta-orchestrator/i.test(content));
  check(
    "carries PLAN & APPROVE gate language",
    /PLAN\s*&\s*APPROVE/i.test(content),
    "user-approval discipline must be visible",
  );
  check(
    "carries bootstrap-check directive",
    /npm run bootstrap-check/.test(content),
    "post-edit hash refresh must be documented",
  );
  check(
    "has Copilot CLI orientation section",
    /Notes for Copilot CLI users/.test(content),
    "CLI users need their own pointer block",
  );
  check(
    "has VS Code Agent Mode orientation section",
    /Notes for VS Code Agent Mode users/.test(content),
  );

  // ---- No leftover placeholders ----
  const leftover = content.match(/<!--\s*INJECT:[^>]+-->/);
  check(
    "no unsubstituted <!-- INJECT: ... --> placeholders remain",
    !leftover,
    leftover ? `found: ${leftover[0]}` : undefined,
  );

  // ---- Planners table parity with planning skills (ADR-011) ----
  const plannerFiles = await glob("skills/*/plan/SKILL.md", { cwd: join(repoRoot, "specorigin") });
  const expectedPlanners = new Set<string>();
  for (const rel of plannerFiles) {
    const text = readFileSync(join(repoRoot, "specorigin", rel), "utf-8");
    const fmMatch = /^---\s*\n([\s\S]*?)\n---/.exec(text);
    if (!fmMatch) continue;
    const fm = yaml.load(fmMatch[1]) as Record<string, unknown>;
    if (typeof fm?.name === "string") expectedPlanners.add(fm.name);
  }
  check("found planning-skill artifacts under specorigin/", expectedPlanners.size === 8);
  for (const name of expectedPlanners) {
    check(
      `instructions list planner: ${name}`,
      content.includes(`\`${name}\``),
      "planner missing from generated planners table",
    );
  }

  // ---- Slash commands parity with specorigin/commands/ ----
  const commandFiles = await glob("commands/**/*.md", { cwd: join(repoRoot, "specorigin") });
  const expectedCommands = new Set<string>();
  for (const rel of commandFiles) {
    const text = readFileSync(join(repoRoot, "specorigin", rel), "utf-8");
    const fmMatch = /^---\s*\n([\s\S]*?)\n---/.exec(text);
    if (!fmMatch) continue;
    const fm = yaml.load(fmMatch[1]) as Record<string, unknown>;
    if (typeof fm?.name === "string") expectedCommands.add(fm.name);
  }
  check("found command artifacts under specorigin/", expectedCommands.size > 0);
  for (const name of expectedCommands) {
    check(
      `instructions list slash command: /${name}`,
      content.includes(`\`/${name}\``),
      "slash command missing from generated commands table",
    );
  }

  // ---- Skill scopes table parity (presence per scope) ----
  // glob with `**/SKILL.md` to catch both 2-deep (`skills/<scope>/<name>/SKILL.md`)
  // and 3-deep (`skills/integration/<target>/<name>/SKILL.md`) layouts.
  const skillFiles = await glob("skills/**/SKILL.md", { cwd: join(repoRoot, "specorigin") });
  const expectedScopes = new Set<string>();
  for (const rel of skillFiles) {
    const scope = rel.split("/")[1];
    expectedScopes.add(scope);
  }
  check("found skill artifacts under specorigin/", expectedScopes.size > 0);
  for (const scope of expectedScopes) {
    check(
      `instructions list scope: ${scope}/`,
      new RegExp(`\\\`${scope}/\\\``).test(content),
      "scope missing from generated skills index",
    );
  }

  // ---- Build:check must report no drift ----
  // (We don't shell out here — the smoke + build:check scripts in `ci`
  // already cover that. This test focuses on emitted-content integrity.)

  if (failed > 0) {
    process.stdout.write(`\n${failed} assertion(s) failed\n`);
    return 1;
  }
  process.stdout.write("\nall assertions passed\n");
  return 0;
}

main().then(rc => process.exit(rc));
