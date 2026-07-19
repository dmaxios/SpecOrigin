#!/usr/bin/env node
/**
 * Planner invocability invariants test.
 *
 * SpecOrigin's architecture has one user-facing agent (the orchestrator)
 * and N scope-planners that are only dispatched programmatically (by the
 * orchestrator or by a peer planner during a 1-hop consultation). This
 * test pins that contract on three surfaces:
 *
 *   1. Canonical sources — every planning skill `specorigin/skills/<scope>/plan/SKILL.md`
 *      (ADR-011) must declare `user-invocable: false` + `kind: capability` +
 *      `exec: llm`. The orchestrator must NOT carry the flag as false.
 *
 *   2. Runtime emissions — every `.github/skills/<scope>/plan/SKILL.md` mirror
 *      must carry `user-invocable: false`; `.github/agents/orchestrator.agent.md`
 *      must not (so it defaults to true per Copilot docs).
 *
 *   3. Body discipline — every planning-skill body must contain the "Internal —
 *      invoked only by the orchestrator" admonition, and the meta must pin
 *      the ADR-011 D3 consultation-isolation doctrine (consultations are always
 *      isolated dispatches — never inline).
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

  // ---- 1. Canonical sources (planning skills per ADR-011) ----
  const plannerSources = await glob("skills/*/plan/SKILL.md", {
    cwd: join(repoRoot, "specorigin"),
  });
  check("found planning-skill source files", plannerSources.length === 8, `found ${plannerSources.length}`);

  for (const rel of plannerSources) {
    const text = readFileSync(join(repoRoot, "specorigin", rel), "utf-8");
    const fm = parseFrontmatter(text);
    const name = (fm.name as string | undefined) ?? rel;
    check(
      `canonical: ${name} declares user-invocable: false`,
      fm["user-invocable"] === false,
      `actual: ${JSON.stringify(fm["user-invocable"])}`,
    );

    // Body discipline: the "Internal" admonition is present. The exact wording is intentionally
    // tight (single line per planner per [[feedback-agent-terseness]]); the regex matches the
    // shared hook prefix "**Internal.** Dispatched only by `@orchestrator`".
    check(
      `canonical: ${name} declares kind: capability + exec: llm`,
      fm["kind"] === "capability" && fm["exec"] === "llm",
      `actual kind=${JSON.stringify(fm["kind"])} exec=${JSON.stringify(fm["exec"])}`,
    );
    check(
      `canonical: ${name} body carries Internal admonition`,
      /\*\*Internal\.\*\* Dispatched only by `@orchestrator`/.test(text),
      "the > **Internal.** Dispatched only by `@orchestrator` line must appear in the body",
    );
  }

  // Orchestrator canonical: NOT user-invocable: false.
  const metaSrcPath = join(repoRoot, "specorigin", "orchestrator", "orchestrator.md");
  check("found orchestrator source", existsSync(metaSrcPath));
  if (existsSync(metaSrcPath)) {
    const metaText = readFileSync(metaSrcPath, "utf-8");
    const metaFm = parseFrontmatter(metaText);
    check(
      "canonical: orchestrator does not declare user-invocable: false",
      metaFm["user-invocable"] !== false,
      `actual: ${JSON.stringify(metaFm["user-invocable"])} (must be omitted or true)`,
    );
    check(
      "canonical: orchestrator body asserts single user-facing surface",
      /Single user-facing surface/.test(metaText),
    );
    check(
      "canonical: meta pins ADR-011 D3 (consultations always isolated, never inline)",
      /Consultations are always isolated dispatches — never inline/.test(metaText),
    );
  }

  // ---- 2. Runtime emissions ----
  // Planning skills mirror verbatim into both runtime trees; assert the
  // Copilot mirror carries the flag (Claude mirror is byte-identical).
  const plannerAgents = await glob(".github/skills/*/plan/SKILL.md", { cwd: repoRoot });
  check(
    "found .github/skills/<scope>/plan/SKILL.md files",
    plannerAgents.length === 8,
    `found ${plannerAgents.length}`,
  );
  const staleAgents = await glob(".github/agents/*-planner.agent.md", { cwd: repoRoot });
  check("no stale planner .agent.md emissions remain", staleAgents.length === 0, `found ${staleAgents.length}`);

  for (const rel of plannerAgents) {
    const text = readFileSync(join(repoRoot, rel), "utf-8");
    const fm = parseFrontmatter(text);
    const meta = (fm.metadata ?? {}) as Record<string, unknown>;
    check(
      `copilot output: ${rel} carries metadata.user-invocable: false`,
      meta["user-invocable"] === false,
      `actual: ${JSON.stringify(meta["user-invocable"])} (non-standard keys fold under metadata per the Agent Skills spec)`,
    );
  }

  // Orchestrator Copilot output: NOT user-invocable: false.
  const metaAgentPath = join(repoRoot, ".github", "agents", "orchestrator.agent.md");
  check("found .github/agents/orchestrator.agent.md", existsSync(metaAgentPath));
  if (existsSync(metaAgentPath)) {
    const fm = parseFrontmatter(readFileSync(metaAgentPath, "utf-8"));
    check(
      "copilot output: orchestrator does not declare user-invocable: false",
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
