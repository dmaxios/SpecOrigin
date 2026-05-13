#!/usr/bin/env node
/**
 * Planner invocability invariants test.
 *
 * SpecOrigin's architecture has one user-facing agent (the meta-orchestrator)
 * and N scope-planners that are only dispatched programmatically (by the
 * meta-orchestrator or by a peer planner during a 1-hop consultation). This
 * test pins that contract on three surfaces:
 *
 *   1. Canonical sources — every `.specorigin/planners/<scope>.planner.md`
 *      must declare `user-invocable: false` in frontmatter. The
 *      meta-orchestrator must NOT carry that flag (or must carry it as true).
 *
 *   2. Copilot Agent Mode emissions — every `.github/agents/<scope>-planner.agent.md`
 *      must carry `user-invocable: false`; `.github/agents/meta-orchestrator.agent.md`
 *      must not (so it defaults to true per Copilot docs).
 *
 *   3. Body discipline — every planner body must contain the "Internal — invoked
 *      only by the meta-orchestrator" admonition. This is the only enforcement
 *      mechanism for Claude Code subagents, which (as of May 2026) have no
 *      `user-invocable` frontmatter field. If/when Claude Code adds that field,
 *      this test can grow a parallel assertion against `.claude/agents/`.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..");

let failed = 0;
function check(label: string, cond: boolean, detail?: string) {
  if (cond) {
    process.stdout.write(`  ok  ${label}\n`);
  } else {
    process.stdout.write(`  FAIL ${label}${detail ? ` — ${detail}` : ""}\n`);
    failed += 1;
  }
}

function parseFrontmatter(text: string): Record<string, unknown> {
  const m = /^---\s*\n([\s\S]*?)\n---/.exec(text);
  if (!m) return {};
  return (yaml.load(m[1]) ?? {}) as Record<string, unknown>;
}

async function main(): Promise<number> {
  process.stdout.write("planner invocability invariants\n");

  // ---- 1. Canonical sources ----
  const plannerSources = await glob("planners/*.planner.md", {
    cwd: join(repoRoot, ".specorigin"),
  });
  check("found planner source files", plannerSources.length === 8, `found ${plannerSources.length}`);

  for (const rel of plannerSources) {
    const text = readFileSync(join(repoRoot, ".specorigin", rel), "utf-8");
    const fm = parseFrontmatter(text);
    const name = (fm.name as string | undefined) ?? rel;
    check(
      `canonical: ${name} declares user-invocable: false`,
      fm["user-invocable"] === false,
      `actual: ${JSON.stringify(fm["user-invocable"])}`,
    );

    // Body discipline: the "Internal" admonition is present. The exact wording is intentionally
    // tight (single line per planner per [[feedback-agent-terseness]]); the regex matches the
    // shared hook prefix "**Internal.** Dispatched only by `@meta-orchestrator`".
    check(
      `canonical: ${name} body carries Internal admonition`,
      /\*\*Internal\.\*\* Dispatched only by `@meta-orchestrator`/.test(text),
      "the > **Internal.** Dispatched only by `@meta-orchestrator` line must appear in the body",
    );
  }

  // Meta-orchestrator canonical: NOT user-invocable: false.
  const metaSrcPath = join(repoRoot, ".specorigin", "meta", "meta-orchestrator.md");
  check("found meta-orchestrator source", existsSync(metaSrcPath));
  if (existsSync(metaSrcPath)) {
    const metaText = readFileSync(metaSrcPath, "utf-8");
    const metaFm = parseFrontmatter(metaText);
    check(
      "canonical: meta-orchestrator does not declare user-invocable: false",
      metaFm["user-invocable"] !== false,
      `actual: ${JSON.stringify(metaFm["user-invocable"])} (must be omitted or true)`,
    );
    check(
      "canonical: meta-orchestrator body asserts single user-facing surface",
      /Single user-facing surface/.test(metaText),
    );
  }

  // ---- 2. Copilot Agent Mode emissions ----
  // Every planner mapped from .specorigin/planners/<scope>.planner.md becomes
  // .github/agents/<scope>-planner.agent.md (build replaces the / in `name`
  // with a hyphen for filesystem-safe basenames).
  const plannerAgents = await glob(".github/agents/*-planner.agent.md", { cwd: repoRoot });
  check(
    "found .github/agents/<scope>-planner.agent.md files",
    plannerAgents.length === 8,
    `found ${plannerAgents.length}`,
  );

  for (const rel of plannerAgents) {
    const text = readFileSync(join(repoRoot, rel), "utf-8");
    const fm = parseFrontmatter(text);
    check(
      `copilot output: ${rel} carries user-invocable: false`,
      fm["user-invocable"] === false,
      `actual: ${JSON.stringify(fm["user-invocable"])}`,
    );
  }

  // Meta-orchestrator Copilot output: NOT user-invocable: false.
  const metaAgentPath = join(repoRoot, ".github", "agents", "meta-orchestrator.agent.md");
  check("found .github/agents/meta-orchestrator.agent.md", existsSync(metaAgentPath));
  if (existsSync(metaAgentPath)) {
    const fm = parseFrontmatter(readFileSync(metaAgentPath, "utf-8"));
    check(
      "copilot output: meta-orchestrator does not declare user-invocable: false",
      fm["user-invocable"] !== false,
      `actual: ${JSON.stringify(fm["user-invocable"])}`,
    );
  }

  // ---- 3. copilot-instructions.md surfaces the discipline ----
  const instructionsPath = join(repoRoot, ".github", "copilot-instructions.md");
  if (existsSync(instructionsPath)) {
    const content = readFileSync(instructionsPath, "utf-8");
    check(
      "copilot-instructions.md mentions single-user-facing-agent discipline",
      /Single user-facing agent/.test(content),
      "the discipline must be visible in the auto-generated instructions",
    );
    check(
      "copilot-instructions.md cites user-invocable: false on scope-planners",
      /user-invocable:\s*false/.test(content),
    );
  }

  if (failed > 0) {
    process.stdout.write(`\n${failed} assertion(s) failed\n`);
    return 1;
  }
  process.stdout.write("\nall assertions passed\n");
  return 0;
}

main().then(rc => process.exit(rc));
