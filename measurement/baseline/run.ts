#!/usr/bin/env node
/**
 * Phase 1 baseline state-machine implementation of the demo-fixture re/ pipeline.
 *
 * For measurement only — discarded after Phase 5 per the execution plan.
 *
 * What this is NOT
 *   - Not a SpecOrigin runner. This script does not use the meta-orchestrator,
 *     does not invoke a planner, and does not consult the manifest. It is a
 *     hard-coded pipeline whose only purpose is to provide a token-cost control
 *     for comparison against the meta+planner+skills architecture.
 *
 * What this IS
 *   - A direct sequence of Claude API calls, each loading one re/* SKILL.md as
 *     a system prompt and feeding the relevant inputs. Skill prompts are
 *     unchanged from specorigin/skills/ — only the dispatch surface differs.
 *
 * Pipeline (skipping clarification-handler, which requires user input):
 *   extract → validate → quality → bucs → governance
 *
 * Usage:
 *   ANTHROPIC_API_KEY=... npm run measure:baseline -- \
 *     [--fixture docs/specorigin/sources/re/demo-fixture] \
 *     [--output measurement/runs/<run-id>] \
 *     [--model claude-opus-4-7] \
 *     [--repetitions 3] \
 *     [--compare-ground-truth] \
 *     [--scopes re,arch] [--seed-from <prior-iter-dir>] \
 *     [--dry-run]
 *
 * The SKILL.md system block is marked cache_control: ephemeral per ADR-005 §Cache
 * tiers — Tier 3 (per-skill stable prefix). The runner reports both raw (cold-cache)
 * and steady-state (warm-cache discount) billable figures so the architecture
 * comparison gate sees production cost, not first-call cost.
 *
 * Use --dry-run to verify prompt assembly + seed wiring + cache_control surface
 * without spending API tokens.
 *
 * Outputs
 *   - measurement/runs/<run-id>/baseline/iteration-N/<artifact>.json
 *   - measurement/runs/<run-id>/baseline/tokens.json — per-iteration cache stats + raw + steady-state median
 *   - On --compare-ground-truth: comparison results inline in tokens.json (per-iteration)
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import Anthropic from "@anthropic-ai/sdk";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");

// --------------------------------------------------------------------------
// Pipeline definition
// --------------------------------------------------------------------------

type Scope = "re" | "arch" | "sec" | "dev" | "qa" | "ux" | "pm";

/** A single output of a pipeline step.
 * - String form: filename matches SKILL.md; cache key derived as `<scope>_<basename-no-hyphens>`.
 * - Object form: explicit cacheKey override (full key, not just suffix). Use when two skills in the
 *   same scope produce files with the same name (e.g. qa/'s three coverage.json or dev/'s three policy.json). */
type StepOutput = string | { filename: string; cacheKey: string };

interface PipelineStep {
  name: string;
  scope: Scope;
  skill: string; // path under specorigin/skills/ (e.g., "re/extract-requirements")
  outputs: StepOutput[]; // artifact filenames + optional cache-key overrides
  /** Build the user message body. The system prompt is the SKILL.md verbatim. */
  buildUserMessage: (ctx: PipelineContext) => string;
}

/** Resolve output declarations to {filename, cacheKey} pairs.
 * cacheKey defaults to `<scope>_<basename-no-hyphens>` matching the pre-refactor scheme. */
function resolveOutput(
  scope: Scope,
  out: StepOutput,
): { filename: string; cacheKey: string } {
  if (typeof out === "string") {
    const basename = out.replace(/\.json$/, "").replace(/-/g, "");
    return { filename: out, cacheKey: `${scope}_${basename}` };
  }
  return { filename: out.filename, cacheKey: out.cacheKey };
}

/** Skill basename: the segment after the scope prefix in step.skill (e.g. "re/extract-requirements" → "extract-requirements"). */
function skillBasename(skill: string): string {
  const idx = skill.indexOf("/");
  return idx >= 0 ? skill.slice(idx + 1) : skill;
}

interface PipelineContext {
  runId: string;
  fixtureDir: string;
  iterationDir: string;
  /** In-memory cache of previously-emitted artifacts. Keys are scope-prefixed (e.g. `re_requirements`). */
  artifacts: Record<string, unknown>;
}

/** Build a section block: `### label` + JSON content. */
const section = (label: string, content: unknown): string =>
  `### ${label}\n\n${JSON.stringify(content, null, 2)}`;

/** Path within the iteration's per-scope output directory. */
const scopePath = (ctx: PipelineContext, scope: string, file: string): string =>
  join(ctx.iterationDir, scope, file);

const PIPELINE: PipelineStep[] = [
  // --- re/ pipeline -------------------------------------------------------
  {
    name: "re_extract",
    scope: "re",
    skill: "re/extract-requirements",
    outputs: ["requirements.json"],
    buildUserMessage: ctx => {
      const sources = readdirSync(ctx.fixtureDir)
        .filter(f => f.endsWith(".md") && f !== "README.md")
        .sort()
        .map(f => ({ name: f, content: readFileSync(join(ctx.fixtureDir, f), "utf-8") }));
      return [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  sources:`,
        ...sources.map(s => `    - path: ${join(ctx.fixtureDir, s.name)}`),
        ``,
        `Source contents follow. Extract requirements per the skill's Skill Execution section. Return ONLY a single JSON code block (\`\`\`json … \`\`\`) matching the RequirementsSet shape from the skill's Outputs section.`,
        ``,
        ...sources.flatMap(s => [`### ${s.name}`, ``, s.content, ``]),
      ].join("\n");
    },
  },
  {
    name: "re_validate",
    scope: "re",
    skill: "re/validate-requirements",
    outputs: ["defects.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        ``,
        `Apply the validation rule set per the skill's Skill Execution section. Return ONLY a single JSON code block matching the DefectList shape from the skill's Outputs section.`,
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
      ].join("\n"),
  },
  {
    name: "re_quality",
    scope: "re",
    skill: "re/quality-scorer",
    outputs: ["quality.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        `  defects_path: ${scopePath(ctx, "re", "defects.json")}`,
        ``,
        `Score per the skill's six-dimension rubric. Return ONLY a single JSON code block matching the QualityReport shape from the skill's Outputs section.`,
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
        ``,
        section("defects.json", ctx.artifacts.re_defects),
      ].join("\n"),
  },
  {
    name: "re_bucs",
    scope: "re",
    skill: "re/business-use-cases",
    outputs: ["buc-set.json", "coverage.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        `  defects_path: ${scopePath(ctx, "re", "defects.json")}`,
        ``,
        `Derive Business Use Cases per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "buc_set" and "coverage", each matching the BUCSet and CoverageMap shapes respectively.`,
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
        ``,
        section("defects.json", ctx.artifacts.re_defects),
      ].join("\n"),
  },
  {
    name: "re_governance",
    scope: "re",
    skill: "re/governance-check",
    outputs: ["governance-report.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        `  defects_path: ${scopePath(ctx, "re", "defects.json")}`,
        `  quality_path: ${scopePath(ctx, "re", "quality.json")}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        ``,
        `Run the default Phase 1 policy set per the skill's Skill Execution section. Return ONLY a single JSON code block matching the GovernanceReport shape from the skill's Outputs section.`,
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
        ``,
        section("defects.json", ctx.artifacts.re_defects),
        ``,
        section("quality.json", ctx.artifacts.re_quality),
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
      ].join("\n"),
  },

  // --- arch/ pipeline -----------------------------------------------------
  {
    name: "arch_components",
    scope: "arch",
    skill: "arch/component-design",
    outputs: ["component-set.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        `  target_granularity: medium`,
        ``,
        `Derive components per the skill's Skill Execution section. Return ONLY a single JSON code block matching the ComponentSet shape from the skill's Outputs section.`,
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
      ].join("\n"),
  },
  {
    name: "arch_data",
    scope: "arch",
    skill: "arch/data-architecture",
    outputs: ["data-model.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        ``,
        `Define the data model per the skill's Skill Execution section. Return ONLY a single JSON code block matching the DataModel shape from the skill's Outputs section (entities, relationships, cross_component_data_flows).`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
      ].join("\n"),
  },
  {
    name: "arch_interfaces",
    scope: "arch",
    skill: "arch/interface-contract",
    outputs: ["interfaces.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        ``,
        `Define interface contracts for every cross-component edge per the skill's Skill Execution section. Return ONLY a single JSON code block matching the InterfaceContracts shape from the skill's Outputs section.`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("data-model.json", ctx.artifacts.arch_datamodel),
      ].join("\n"),
  },
  {
    name: "arch_fitness",
    scope: "arch",
    skill: "arch/fitness-spec",
    outputs: ["fitness-specs.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        ``,
        `Define fitness functions per the skill's Skill Execution section. Return ONLY a single JSON code block matching the FitnessSpecs shape (fitness_functions[]) from the skill's Outputs section.`,
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
      ].join("\n"),
  },
  {
    name: "arch_depgraph",
    scope: "arch",
    skill: "arch/dependency-graph",
    outputs: [{ filename: "graph.json", cacheKey: "arch_dependencygraph" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        ``,
        `Assemble the dependency graph per the skill's Skill Execution section. Return ONLY a single JSON code block matching the DependencyGraph shape (nodes, edges, cycles, orphans).`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
      ].join("\n"),
  },
  {
    name: "arch_integrations",
    scope: "arch",
    skill: "arch/integration-design",
    outputs: ["integrations.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        ``,
        `Design integration patterns for every external boundary per the skill's Skill Execution section. Return ONLY a single JSON code block matching the IntegrationDesigns shape.`,
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
      ].join("\n"),
  },
  {
    name: "arch_quality",
    scope: "arch",
    skill: "arch/quality-attributes",
    outputs: ["quality.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        `  data_model_path: ${scopePath(ctx, "arch", "data-model.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        `  dependency_graph_path: ${scopePath(ctx, "arch", "dependency-graph.json")}`,
        ``,
        `Score the architecture per the skill's eight-dimension rubric. Return ONLY a single JSON code block matching the ArchQualityReport shape.`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
        ``,
        section("data-model.json", ctx.artifacts.arch_datamodel),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
        ``,
        section("dependency-graph.json", ctx.artifacts.arch_dependencygraph),
      ].join("\n"),
  },
  {
    name: "arch_governance",
    scope: "arch",
    skill: "arch/governance-check",
    outputs: ["governance-report.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        `  data_model_path: ${scopePath(ctx, "arch", "data-model.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        `  dependency_graph_path: ${scopePath(ctx, "arch", "dependency-graph.json")}`,
        `  quality_path: ${scopePath(ctx, "arch", "quality.json")}`,
        `  integrations_path: ${scopePath(ctx, "arch", "integrations.json")}`,
        ``,
        `Run the Phase 2 default arch governance policy set. Return ONLY a single JSON code block matching the ArchGovernanceReport shape.`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
        ``,
        section("dependency-graph.json", ctx.artifacts.arch_dependencygraph),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
        ``,
        section("integrations.json", ctx.artifacts.arch_integrations),
        ``,
        section("quality.json", ctx.artifacts.arch_quality),
      ].join("\n"),
  },

  // --- sec/ pipeline (standalone-review style; consultation pattern absent in baseline) ---
  {
    name: "sec_threat_model",
    scope: "sec",
    skill: "sec/threat-model",
    outputs: ["threat-model.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        `  data_model_path: ${scopePath(ctx, "arch", "data-model.json")}`,
        ``,
        `Run STRIDE threat model per the skill's Skill Execution section. Return ONLY a single JSON code block matching the ThreatModel shape.`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
        ``,
        section("data-model.json", ctx.artifacts.arch_datamodel),
      ].join("\n"),
  },
  {
    name: "sec_compliance",
    scope: "sec",
    skill: "sec/compliance-check",
    outputs: ["compliance.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  frameworks: [gdpr]`,
        `  target_artifact_paths:`,
        `    - ${scopePath(ctx, "re", "requirements.json")}`,
        `    - ${scopePath(ctx, "arch", "component-set.json")}`,
        `    - ${scopePath(ctx, "arch", "data-model.json")}`,
        `    - ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        ``,
        `Run GDPR compliance check per the skill's Skill Execution section. Return ONLY a single JSON code block matching the ComplianceReport shape.`,
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("data-model.json", ctx.artifacts.arch_datamodel),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
      ].join("\n"),
  },
  {
    name: "sec_policy",
    scope: "sec",
    skill: "sec/policy-check",
    outputs: [{ filename: "violations.json", cacheKey: "sec_policyviolations" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  target_artifact_paths:`,
        `    - ${scopePath(ctx, "arch", "interfaces.json")}`,
        `    - ${scopePath(ctx, "arch", "integrations.json")}`,
        `    - ${scopePath(ctx, "arch", "data-model.json")}`,
        ``,
        `Apply the Phase 2 default policy set. Return ONLY a single JSON code block matching the PolicyViolations shape.`,
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
        ``,
        section("integrations.json", ctx.artifacts.arch_integrations),
        ``,
        section("data-model.json", ctx.artifacts.arch_datamodel),
      ].join("\n"),
  },

  // --- dev/ pipeline ------------------------------------------------------
  {
    name: "dev_prp",
    scope: "dev",
    skill: "dev/refine-prp",
    outputs: ["prp.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        ``,
        `Derive the Project Resource Plan per the skill's Skill Execution section. Return ONLY a single JSON code block matching the PRP shape (work_units, dependency_cycles, critical_path).`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
      ].join("\n"),
  },
  {
    name: "dev_tasks",
    scope: "dev",
    skill: "dev/decompose-tasks",
    outputs: ["tasks.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  prp_path: ${scopePath(ctx, "dev", "prp.json")}`,
        ``,
        `Decompose work units into ≤ 1-day tasks per the skill's Skill Execution section. Return ONLY a single JSON code block matching the TaskList shape (tasks, unbalanced_work_units).`,
        ``,
        section("prp.json", ctx.artifacts.dev_prp),
      ].join("\n"),
  },
  {
    name: "dev_coding_standard",
    scope: "dev",
    skill: "dev/coding-standard",
    outputs: [{ filename: "standard.json", cacheKey: "dev_codingstandard" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  quality_path: ${scopePath(ctx, "arch", "quality.json")}`,
        ``,
        `Establish the coding standard per the skill's Skill Execution section. Return ONLY a single JSON code block matching the CodingStandard shape (languages, cross_language).`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("quality.json", ctx.artifacts.arch_quality),
      ].join("\n"),
  },
  {
    name: "dev_test_strategy",
    scope: "dev",
    skill: "dev/test-strategy",
    outputs: [{ filename: "strategy.json", cacheKey: "dev_teststrategy" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        `  quality_path: ${scopePath(ctx, "arch", "quality.json")}`,
        ``,
        `Outline the test strategy per the skill's Skill Execution section. Return ONLY a single JSON code block matching the TestStrategy shape (levels, cross_language, fitness_test_mapping).`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
      ].join("\n"),
  },
  {
    name: "dev_review_policy",
    scope: "dev",
    skill: "dev/code-review-policy",
    outputs: [{ filename: "policy.json", cacheKey: "dev_codereviewpolicy" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  team_size: 2`,
        ``,
        `Establish the code-review policy per the skill's Skill Execution section. Return ONLY a single JSON code block matching the CodeReviewPolicy shape.`,
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
      ].join("\n"),
  },
  {
    name: "dev_dependency_policy",
    scope: "dev",
    skill: "dev/dependency-policy",
    outputs: [
      { filename: "policy.json", cacheKey: "dev_dependencypolicy" },
      { filename: "allowlist.json", cacheKey: "dev_dependencyallowlist" },
    ],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  integrations_path: ${scopePath(ctx, "arch", "integrations.json")}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        ``,
        `Codify dependency management per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "policy" and "allowlist", each matching the corresponding shape from the skill's Outputs section.`,
        ``,
        section("integrations.json", ctx.artifacts.arch_integrations),
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
      ].join("\n"),
  },
  {
    name: "dev_error_handling",
    scope: "dev",
    skill: "dev/error-handling-policy",
    outputs: [{ filename: "policy.json", cacheKey: "dev_errorhandlingpolicy" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        `  integrations_path: ${scopePath(ctx, "arch", "integrations.json")}`,
        ``,
        `Codify the error-handling policy per the skill's Skill Execution section. Return ONLY a single JSON code block matching the ErrorHandlingPolicy shape.`,
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
        ``,
        section("integrations.json", ctx.artifacts.arch_integrations),
      ].join("\n"),
  },
  {
    name: "dev_observability",
    scope: "dev",
    skill: "dev/observability-design",
    outputs: [{ filename: "design.json", cacheKey: "dev_observabilitydesign" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  error_handling_path: ${scopePath(ctx, "dev", "error-handling-policy.json")}`,
        ``,
        `Define logging, metrics, and tracing per the skill's Skill Execution section. Return ONLY a single JSON code block matching the ObservabilityDesign shape.`,
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("error-handling-policy.json", ctx.artifacts.dev_errorhandlingpolicy),
      ].join("\n"),
  },
  {
    name: "dev_governance",
    scope: "dev",
    skill: "dev/governance-check",
    outputs: ["governance-report.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  prp_path: ${scopePath(ctx, "dev", "prp.json")}`,
        `  tasks_path: ${scopePath(ctx, "dev", "tasks.json")}`,
        `  coding_standard_path: ${scopePath(ctx, "dev", "coding-standard.json")}`,
        `  test_strategy_path: ${scopePath(ctx, "dev", "test-strategy.json")}`,
        `  review_policy_path: ${scopePath(ctx, "dev", "code-review-policy.json")}`,
        `  dependency_policy_path: ${scopePath(ctx, "dev", "dependency-policy.json")}`,
        `  error_handling_path: ${scopePath(ctx, "dev", "error-handling-policy.json")}`,
        `  observability_path: ${scopePath(ctx, "dev", "observability-design.json")}`,
        ``,
        `Run the v2 default dev governance policy set. Return ONLY a single JSON code block matching the DevGovernanceReport shape.`,
        ``,
        section("prp.json", ctx.artifacts.dev_prp),
        ``,
        section("tasks.json", ctx.artifacts.dev_tasks),
        ``,
        section("test-strategy.json", ctx.artifacts.dev_teststrategy),
        ``,
        section("dependency-policy.json", ctx.artifacts.dev_dependencypolicy),
        ``,
        section("observability-design.json", ctx.artifacts.dev_observabilitydesign),
      ].join("\n"),
  },

  // --- qa/ pipeline -------------------------------------------------------
  {
    name: "qa_test_plan",
    scope: "qa",
    skill: "qa/test-plan",
    outputs: ["test-plan.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        `  quality_path: ${scopePath(ctx, "arch", "quality.json")}`,
        ``,
        `Derive the test plan per the skill's Skill Execution section. Return ONLY a single JSON code block matching the TestPlan shape (scope, levels, environments, entry_criteria, exit_criteria, risk_assessment, schedule_phases).`,
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
      ].join("\n"),
  },
  {
    name: "qa_acceptance",
    scope: "qa",
    skill: "qa/acceptance-criteria",
    outputs: ["criteria.json", { filename: "coverage.json", cacheKey: "qa_accoverage" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        ``,
        `Derive testable acceptance criteria per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "criteria" and "coverage", each matching the corresponding shape from the skill's Outputs section.`,
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
      ].join("\n"),
  },
  {
    name: "qa_test_cases",
    scope: "qa",
    skill: "qa/test-cases",
    outputs: ["test-cases.json", { filename: "coverage.json", cacheKey: "qa_tccoverage" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  criteria_path: ${scopePath(ctx, "qa", "criteria.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        `  test_plan_path: ${scopePath(ctx, "qa", "test-plan.json")}`,
        ``,
        `Author test cases per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "test_cases" and "coverage", each matching the corresponding shape.`,
        ``,
        section("criteria.json", ctx.artifacts.qa_criteria),
        ``,
        section("interfaces.json", ctx.artifacts.arch_interfaces),
      ].join("\n"),
  },
  {
    name: "qa_coverage",
    scope: "qa",
    skill: "qa/coverage-analysis",
    outputs: [{ filename: "coverage.json", cacheKey: "qa_coverageanalysis" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  test_cases_path: ${scopePath(ctx, "qa", "test-cases.json")}`,
        `  criteria_path: ${scopePath(ctx, "qa", "criteria.json")}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        `  interfaces_path: ${scopePath(ctx, "arch", "interfaces.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        ``,
        `Compute multi-view coverage per the skill's Skill Execution section. Return ONLY a single JSON code block matching the CoverageAnalysis shape (views, overall_score, gaps_summary).`,
        ``,
        section("test-cases.json", ctx.artifacts.qa_testcases),
        ``,
        section("criteria.json", ctx.artifacts.qa_criteria),
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
      ].join("\n"),
  },
  {
    name: "qa_test_data",
    scope: "qa",
    skill: "qa/test-data-strategy",
    outputs: [
      { filename: "strategy.json", cacheKey: "qa_testdatastrategy" },
      { filename: "per-entity.json", cacheKey: "qa_testdataperentity" },
    ],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  data_model_path: ${scopePath(ctx, "arch", "data-model.json")}`,
        `  test_plan_path: ${scopePath(ctx, "qa", "test-plan.json")}`,
        ``,
        `Define the test-data approach per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "strategy" and "per_entity".`,
        ``,
        section("data-model.json", ctx.artifacts.arch_datamodel),
        ``,
        section("test-plan.json", ctx.artifacts.qa_testplan),
      ].join("\n"),
  },
  {
    name: "qa_regression",
    scope: "qa",
    skill: "qa/regression-set",
    outputs: ["regression-set.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  test_cases_path: ${scopePath(ctx, "qa", "test-cases.json")}`,
        `  coverage_path: ${scopePath(ctx, "qa", "coverage-analysis.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        `  threat_model_path: ${scopePath(ctx, "sec", "threat-model.json")}`,
        `  target_runtime: <= 30min`,
        ``,
        `Select the regression test subset per the skill's Skill Execution section. Return ONLY a single JSON code block matching the RegressionSet shape.`,
        ``,
        section("test-cases.json", ctx.artifacts.qa_testcases),
        ``,
        section("coverage-analysis.json", ctx.artifacts.qa_coverageanalysis),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
      ].join("\n"),
  },
  {
    name: "qa_governance",
    scope: "qa",
    skill: "qa/governance-check",
    outputs: ["governance-report.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  test_plan_path: ${scopePath(ctx, "qa", "test-plan.json")}`,
        `  criteria_path: ${scopePath(ctx, "qa", "criteria.json")}`,
        `  test_cases_path: ${scopePath(ctx, "qa", "test-cases.json")}`,
        `  coverage_path: ${scopePath(ctx, "qa", "coverage-analysis.json")}`,
        `  test_data_strategy_path: ${scopePath(ctx, "qa", "test-data-strategy.json")}`,
        `  regression_set_path: ${scopePath(ctx, "qa", "regression-set.json")}`,
        ``,
        `Run the v2 default qa governance policy set. Return ONLY a single JSON code block matching the QaGovernanceReport shape.`,
        ``,
        section("test-plan.json", ctx.artifacts.qa_testplan),
        ``,
        section("criteria.json", ctx.artifacts.qa_criteria),
        ``,
        section("test-cases.json", ctx.artifacts.qa_testcases),
        ``,
        section("coverage-analysis.json", ctx.artifacts.qa_coverageanalysis),
        ``,
        section("regression-set.json", ctx.artifacts.qa_regressionset),
      ].join("\n"),
  },

  // --- ux/ pipeline -------------------------------------------------------
  {
    name: "ux_research_plan",
    scope: "ux",
    skill: "ux/research-plan",
    outputs: ["research-plan.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        ``,
        `Plan user research per the skill's Skill Execution section. Return ONLY a single JSON code block matching the ResearchPlan shape (research_questions, methods, sequence).`,
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
      ].join("\n"),
  },
  {
    name: "ux_personas",
    scope: "ux",
    skill: "ux/personas",
    outputs: ["persona-set.json", "evidence-map.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  research_plan_path: ${scopePath(ctx, "ux", "research-plan.json")}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        ``,
        `Synthesize personas per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "persona_set" and "evidence_map".`,
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
        ``,
        section("research-plan.json", ctx.artifacts.ux_researchplan),
      ].join("\n"),
  },
  {
    name: "ux_journey",
    scope: "ux",
    skill: "ux/journey-map",
    outputs: ["journey-maps.json", "opportunities.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        `  persona_set_path: ${scopePath(ctx, "ux", "persona-set.json")}`,
        ``,
        `Map journeys per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "journey_maps" and "opportunities".`,
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
        ``,
        section("persona-set.json", ctx.artifacts.ux_personaset),
      ].join("\n"),
  },
  {
    name: "ux_ia",
    scope: "ux",
    skill: "ux/information-architecture",
    outputs: ["ia.json", "content-model.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        `  data_model_path: ${scopePath(ctx, "arch", "data-model.json")}`,
        `  journey_maps_path: ${scopePath(ctx, "ux", "journey-maps.json")}`,
        ``,
        `Define the IA per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "ia" and "content_model".`,
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
        ``,
        section("data-model.json", ctx.artifacts.arch_datamodel),
        ``,
        section("journey-maps.json", ctx.artifacts.ux_journeymaps),
      ].join("\n"),
  },
  {
    name: "ux_interactions",
    scope: "ux",
    skill: "ux/interaction-design",
    outputs: ["interactions.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  ia_path: ${scopePath(ctx, "ux", "ia.json")}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        `  component_set_path: ${scopePath(ctx, "arch", "component-set.json")}`,
        ``,
        `Specify interaction patterns per the skill's Skill Execution section. Return ONLY a single JSON code block matching the InteractionDesigns shape (interactions).`,
        ``,
        section("ia.json", ctx.artifacts.ux_ia),
        ``,
        section("component-set.json", ctx.artifacts.arch_componentset),
      ].join("\n"),
  },
  {
    name: "ux_wireframes",
    scope: "ux",
    skill: "ux/wireframe-spec",
    outputs: ["wireframes.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  ia_path: ${scopePath(ctx, "ux", "ia.json")}`,
        `  interactions_path: ${scopePath(ctx, "ux", "interactions.json")}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        ``,
        `Specify wireframes per the skill's Skill Execution section. Return ONLY a single JSON code block matching the WireframeSpecs shape (wireframes).`,
        ``,
        section("ia.json", ctx.artifacts.ux_ia),
        ``,
        section("interactions.json", ctx.artifacts.ux_interactions),
      ].join("\n"),
  },
  {
    name: "ux_clickdummies",
    scope: "ux",
    skill: "ux/clickdummy-spec",
    outputs: ["clickdummies.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  wireframe_specs_path: ${scopePath(ctx, "ux", "wireframes.json")}`,
        `  interactions_path: ${scopePath(ctx, "ux", "interactions.json")}`,
        `  journey_maps_path: ${scopePath(ctx, "ux", "journey-maps.json")}`,
        ``,
        `Specify clickdummies per the skill's Skill Execution section. Return ONLY a single JSON code block matching the ClickdummySpecs shape (clickdummies).`,
        ``,
        section("wireframes.json", ctx.artifacts.ux_wireframes),
        ``,
        section("journey-maps.json", ctx.artifacts.ux_journeymaps),
      ].join("\n"),
  },
  {
    name: "ux_accessibility",
    scope: "ux",
    skill: "ux/accessibility-spec",
    outputs: [{ filename: "spec.json", cacheKey: "ux_accessibilityspec" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  ia_path: ${scopePath(ctx, "ux", "ia.json")}`,
        `  interactions_path: ${scopePath(ctx, "ux", "interactions.json")}`,
        `  wireframe_specs_path: ${scopePath(ctx, "ux", "wireframes.json")}`,
        `  target_conformance_level: WCAG-2.1-AA`,
        ``,
        `Define accessibility requirements per the skill's Skill Execution section. Return ONLY a single JSON code block matching the AccessibilitySpec shape (target_conformance_level, regulatory_context, requirements).`,
        ``,
        section("ia.json", ctx.artifacts.ux_ia),
        ``,
        section("interactions.json", ctx.artifacts.ux_interactions),
        ``,
        section("wireframes.json", ctx.artifacts.ux_wireframes),
      ].join("\n"),
  },
  {
    name: "ux_usability",
    scope: "ux",
    skill: "ux/usability-test-plan",
    outputs: [
      { filename: "test-plan.json", cacheKey: "ux_usabilitytestplan" },
      { filename: "tasks.json", cacheKey: "ux_usabilitytesttasks" },
    ],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  clickdummies_path: ${scopePath(ctx, "ux", "clickdummies.json")}`,
        `  journey_maps_path: ${scopePath(ctx, "ux", "journey-maps.json")}`,
        `  persona_set_path: ${scopePath(ctx, "ux", "persona-set.json")}`,
        `  test_artifact: clickdummy`,
        ``,
        `Plan usability testing per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "test_plan" and "tasks".`,
        ``,
        section("clickdummies.json", ctx.artifacts.ux_clickdummies),
        ``,
        section("journey-maps.json", ctx.artifacts.ux_journeymaps),
        ``,
        section("persona-set.json", ctx.artifacts.ux_personaset),
      ].join("\n"),
  },
  {
    name: "ux_governance",
    scope: "ux",
    skill: "ux/governance-check",
    outputs: ["governance-report.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  persona_set_path: ${scopePath(ctx, "ux", "persona-set.json")}`,
        `  journey_maps_path: ${scopePath(ctx, "ux", "journey-maps.json")}`,
        `  ia_path: ${scopePath(ctx, "ux", "ia.json")}`,
        `  interactions_path: ${scopePath(ctx, "ux", "interactions.json")}`,
        `  wireframe_specs_path: ${scopePath(ctx, "ux", "wireframes.json")}`,
        `  clickdummies_path: ${scopePath(ctx, "ux", "clickdummies.json")}`,
        `  accessibility_path: ${scopePath(ctx, "ux", "accessibility-spec.json")}`,
        `  usability_plan_path: ${scopePath(ctx, "ux", "usability-test-plan.json")}`,
        ``,
        `Run the v3 default ux governance policy set. Return ONLY a single JSON code block matching the UxGovernanceReport shape.`,
        ``,
        section("persona-set.json", ctx.artifacts.ux_personaset),
        ``,
        section("journey-maps.json", ctx.artifacts.ux_journeymaps),
        ``,
        section("ia.json", ctx.artifacts.ux_ia),
        ``,
        section("wireframes.json", ctx.artifacts.ux_wireframes),
        ``,
        section("clickdummies.json", ctx.artifacts.ux_clickdummies),
        ``,
        section("accessibility-spec.json", ctx.artifacts.ux_accessibilityspec),
      ].join("\n"),
  },

  // --- pm/ pipeline -------------------------------------------------------
  {
    name: "pm_charter",
    scope: "pm",
    skill: "pm/charter",
    outputs: ["charter.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        `  requirements_path: ${scopePath(ctx, "re", "requirements.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        ``,
        `Author the project charter per the skill's Skill Execution section. Return ONLY a single JSON code block matching the Charter shape (purpose, scope, objectives, stakeholders_initial, deliverables, success_criteria, constraints, assumptions, communication_plan, decision_authority, methodology).`,
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
        ``,
        section("requirements.json", ctx.artifacts.re_requirements),
        ``,
        section("fitness-specs.json", ctx.artifacts.arch_fitnessspecs),
      ].join("\n"),
  },
  {
    name: "pm_stakeholders",
    scope: "pm",
    skill: "pm/stakeholder-map",
    outputs: ["stakeholder-map.json", "raci.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  charter_path: ${scopePath(ctx, "pm", "charter.json")}`,
        `  bucs_path: ${scopePath(ctx, "re", "buc-set.json")}`,
        ``,
        `Detail stakeholder analysis per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "stakeholder_map" and "raci".`,
        ``,
        section("charter.json", ctx.artifacts.pm_charter),
        ``,
        section("buc-set.json", ctx.artifacts.re_bucset),
      ].join("\n"),
  },
  {
    name: "pm_risks",
    scope: "pm",
    skill: "pm/risk-register",
    outputs: [{ filename: "register.json", cacheKey: "pm_riskregister" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  charter_path: ${scopePath(ctx, "pm", "charter.json")}`,
        `  threat_model_path: ${scopePath(ctx, "sec", "threat-model.json")}`,
        `  fitness_specs_path: ${scopePath(ctx, "arch", "fitness-specs.json")}`,
        `  prp_path: ${scopePath(ctx, "dev", "prp.json")}`,
        ``,
        `Identify project risks per the skill's Skill Execution section. Return ONLY a single JSON code block matching the RiskRegister shape (risk_appetite, risks).`,
        ``,
        section("charter.json", ctx.artifacts.pm_charter),
        ``,
        section("threat-model.json", ctx.artifacts.sec_threatmodel),
        ``,
        section("prp.json", ctx.artifacts.dev_prp),
      ].join("\n"),
  },
  {
    name: "pm_schedule",
    scope: "pm",
    skill: "pm/schedule",
    outputs: ["schedule.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  prp_path: ${scopePath(ctx, "dev", "prp.json")}`,
        `  tasks_path: ${scopePath(ctx, "dev", "tasks.json")}`,
        `  risk_register_path: ${scopePath(ctx, "pm", "risk-register.json")}`,
        `  charter_path: ${scopePath(ctx, "pm", "charter.json")}`,
        ``,
        `Derive the project schedule per the skill's Skill Execution section. Return ONLY a single JSON code block matching the Schedule shape (methodology, milestones, critical_path, buffer, duration).`,
        ``,
        section("prp.json", ctx.artifacts.dev_prp),
        ``,
        section("tasks.json", ctx.artifacts.dev_tasks),
        ``,
        section("risk-register.json", ctx.artifacts.pm_riskregister),
      ].join("\n"),
  },
  {
    name: "pm_decisions",
    scope: "pm",
    skill: "pm/decision-log",
    outputs: [{ filename: "decisions-delta.json", cacheKey: "pm_decisionlog" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  charter_path: ${scopePath(ctx, "pm", "charter.json")}`,
        `  risk_register_path: ${scopePath(ctx, "pm", "risk-register.json")}`,
        ``,
        `Record project-management decisions per the skill's Skill Execution section. Return ONLY a single JSON code block matching the DecisionLog shape (scope, new_entries, superseded_entries, review_findings).`,
        ``,
        section("charter.json", ctx.artifacts.pm_charter),
        ``,
        section("risk-register.json", ctx.artifacts.pm_riskregister),
      ].join("\n"),
  },
  {
    name: "pm_status_report",
    scope: "pm",
    skill: "pm/status-report",
    outputs: [{ filename: "template.json", cacheKey: "pm_statusreport" }],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  charter_path: ${scopePath(ctx, "pm", "charter.json")}`,
        `  schedule_path: ${scopePath(ctx, "pm", "schedule.json")}`,
        `  mode: template`,
        ``,
        `Author the status-report template per the skill's Skill Execution section. Return ONLY a single JSON code block matching the StatusReport shape (mode, template).`,
        ``,
        section("charter.json", ctx.artifacts.pm_charter),
        ``,
        section("schedule.json", ctx.artifacts.pm_schedule),
      ].join("\n"),
  },
  {
    name: "pm_governance",
    scope: "pm",
    skill: "pm/governance-check",
    outputs: ["governance-report.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  charter_path: ${scopePath(ctx, "pm", "charter.json")}`,
        `  stakeholder_map_path: ${scopePath(ctx, "pm", "stakeholder-map.json")}`,
        `  raci_path: ${scopePath(ctx, "pm", "raci.json")}`,
        `  risk_register_path: ${scopePath(ctx, "pm", "risk-register.json")}`,
        `  schedule_path: ${scopePath(ctx, "pm", "schedule.json")}`,
        `  decision_log_path: ${scopePath(ctx, "pm", "decision-log.json")}`,
        `  status_report_path: ${scopePath(ctx, "pm", "status-report.json")}`,
        ``,
        `Run the v3 default pm governance policy set. Return ONLY a single JSON code block matching the PmGovernanceReport shape.`,
        ``,
        section("charter.json", ctx.artifacts.pm_charter),
        ``,
        section("stakeholder-map.json", ctx.artifacts.pm_stakeholdermap),
        ``,
        section("raci.json", ctx.artifacts.pm_raci),
        ``,
        section("risk-register.json", ctx.artifacts.pm_riskregister),
        ``,
        section("schedule.json", ctx.artifacts.pm_schedule),
      ].join("\n"),
  },
];

// --------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------

const SYSTEM_WRAPPER = `You are executing a SpecOrigin skill defined below. Follow its Skill Execution section precisely. Your response must be exactly ONE fenced JSON code block (\`\`\`json … \`\`\`) matching the shape described in the skill's Outputs section. Do not include any prose outside the JSON block.\n\n---\n\n`;

function loadSkill(skill: string): string {
  const path = join(REPO_ROOT, "specorigin", "skills", skill, "SKILL.md");
  if (!existsSync(path)) throw new Error(`SKILL.md not found: ${path}`);
  return readFileSync(path, "utf-8");
}

function extractJSON(text: string): unknown {
  const match = /```json\s*\n([\s\S]*?)\n```/.exec(text);
  const raw = match ? match[1] : text.trim();
  return JSON.parse(raw);
}

interface CallResult {
  /** Each entry: filename for on-disk write + cacheKey for in-memory cache + the parsed content. */
  artifacts: Array<{ filename: string; cacheKey: string; content: unknown }>;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  durationMs: number;
}

interface CallTokens {
  text: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  durationMs: number;
}

/**
 * Roughly estimate token count for a string. Anthropic's actual tokenizer is
 * proprietary; this is a coarse byte-based approximation used only by
 * --dry-run mode to give the operator a ballpark before they spend tokens.
 * Real measurement uses the API-reported usage counters.
 */
function estimateTokens(text: string): number {
  // ~4 chars/token is the common rule of thumb for English + code prose.
  return Math.ceil(text.length / 4);
}

async function callClaude(
  client: Anthropic | null,
  model: string,
  systemPrompt: string,
  userMessage: string,
  dryRun: boolean,
): Promise<CallTokens> {
  // System block is structured as a single text content block with cache_control
  // on it — per ADR-005, this provides Tier-3-equivalent caching for the baseline
  // path (the SKILL.md body + SYSTEM_WRAPPER is stable across repetitions of the
  // same skill within a 5-minute window).
  const systemBlocks = [
    {
      type: "text" as const,
      text: systemPrompt,
      cache_control: { type: "ephemeral" as const },
    },
  ];

  if (dryRun) {
    return {
      text: "",
      inputTokens: estimateTokens(systemPrompt) + estimateTokens(userMessage),
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
      durationMs: 0,
    };
  }

  if (!client) {
    throw new Error("callClaude: client is null but dryRun is false");
  }
  const t0 = Date.now();
  const resp = await client.messages.create({
    model,
    max_tokens: 8192,
    system: systemBlocks,
    messages: [{ role: "user", content: userMessage }],
  });
  const durationMs = Date.now() - t0;
  const block = resp.content.find(b => b.type === "text");
  const text = block && block.type === "text" ? block.text : "";
  const usage = resp.usage as {
    input_tokens: number;
    output_tokens: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
  };
  return {
    text,
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens,
    cacheCreationTokens: usage.cache_creation_input_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    durationMs,
  };
}

async function runStep(
  client: Anthropic | null,
  model: string,
  step: PipelineStep,
  ctx: PipelineContext,
  dryRun: boolean,
): Promise<CallResult> {
  const skillContent = loadSkill(step.skill);
  const systemPrompt = SYSTEM_WRAPPER + skillContent;
  const userMessage = step.buildUserMessage(ctx);

  if (dryRun) {
    // Skip the LLM round; return placeholder artifacts that downstream steps
    // won't actually consume (the run aborts after the dry-run report).
    const result = await callClaude(client, model, systemPrompt, userMessage, true);
    const resolved = step.outputs.map(o => resolveOutput(step.scope, o));
    return {
      artifacts: resolved.map(o => ({ ...o, content: { _dry_run: true } })),
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
      durationMs: 0,
    };
  }

  let lastError: Error | undefined;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const result = await callClaude(client, model, systemPrompt, userMessage, false);
    try {
      const parsed = extractJSON(result.text);
      const resolved = step.outputs.map(o => resolveOutput(step.scope, o));
      const artifacts: Array<{ filename: string; cacheKey: string; content: unknown }> = [];
      if (resolved.length === 1) {
        artifacts.push({ ...resolved[0], content: parsed });
      } else {
        // Multi-output step: top-level JSON keys map to filename basenames.
        // Convention: filename "buc-set.json" → key "buc_set"; "coverage.json" → "coverage".
        if (typeof parsed !== "object" || parsed === null) {
          throw new Error(`Multi-output step '${step.name}' returned non-object`);
        }
        const obj = parsed as Record<string, unknown>;
        for (const out of resolved) {
          const key = out.filename.replace(/\.json$/, "").replace(/-/g, "_");
          if (!(key in obj)) {
            throw new Error(`Multi-output step '${step.name}' missing key '${key}' for ${out.filename}`);
          }
          artifacts.push({ ...out, content: obj[key] });
        }
      }
      return {
        artifacts,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        cacheCreationTokens: result.cacheCreationTokens,
        cacheReadTokens: result.cacheReadTokens,
        durationMs: result.durationMs,
      };
    } catch (err) {
      lastError = err as Error;
      if (attempt === 1) {
        process.stderr.write(`  step '${step.name}' parse failed: ${lastError.message} — retrying with stricter instruction\n`);
        // Fall through; loop will re-call. Note: same prompt; could strengthen on retry if needed.
      }
    }
  }
  throw new Error(`step '${step.name}' failed after retry: ${lastError?.message}`);
}

// --------------------------------------------------------------------------
// Comparison (light)
// --------------------------------------------------------------------------

function compareGroundTruth(
  iterationDir: string,
  _groundTruthDir: string,
): { ok: boolean; checks: { artifact: string; pass: boolean; note: string }[] } {
  const checks: { artifact: string; pass: boolean; note: string }[] = [];

  const tryRead = (relPath: string): unknown | undefined => {
    const full = join(iterationDir, relPath);
    if (!existsSync(full)) return undefined;
    return JSON.parse(readFileSync(full, "utf-8"));
  };

  // re/ checks (against augmented ground truth: 19 reqs, 0/2/3 defects, quality 0.892, governance pass)
  const reqs = tryRead("re/extract-requirements/requirements.json") as { requirements?: unknown[] } | undefined;
  if (reqs) {
    const count = (reqs.requirements ?? []).length;
    checks.push({
      artifact: "re/requirements.json",
      pass: Math.abs(count - 19) <= 3,
      note: `requirements count = ${count}; ground truth 19 (±3 tolerance)`,
    });
  }

  const defects = tryRead("re/validate-requirements/defects.json") as { counts?: { error?: number } } | undefined;
  if (defects) {
    const errorCount = defects.counts?.error ?? -1;
    checks.push({
      artifact: "re/defects.json",
      pass: errorCount === 0,
      note: `error count = ${errorCount}; ground truth 0 (block on > 0)`,
    });
  }

  const reQuality = tryRead("re/quality-scorer/quality.json") as { overall_score?: number } | undefined;
  if (reQuality) {
    const score = reQuality.overall_score ?? -1;
    checks.push({
      artifact: "re/quality.json",
      pass: Math.abs(score - 0.892) <= 0.05,
      note: `overall_score = ${score}; ground truth 0.892 (±0.05)`,
    });
  }

  const reGov = tryRead("re/governance-check/governance-report.json") as { verdict?: string } | undefined;
  if (reGov) {
    const verdict = reGov.verdict ?? "(missing)";
    checks.push({
      artifact: "re/governance-report.json",
      pass: verdict === "pass",
      note: `verdict = ${verdict}; ground truth 'pass'`,
    });
  }

  // arch/ checks (against ground truth: 5 components, no critical cycles, quality 0.871, governance pass)
  const components = tryRead("arch/component-design/component-set.json") as { components?: unknown[] } | undefined;
  if (components) {
    const count = (components.components ?? []).length;
    checks.push({
      artifact: "arch/component-set.json",
      pass: count >= 4 && count <= 7,
      note: `component count = ${count}; ground truth 5 (target 4-7 medium-granularity)`,
    });
  }

  const depGraph = tryRead("arch/dependency-graph/graph.json") as { cycles?: { severity?: string }[] } | undefined;
  if (depGraph) {
    const criticalCycles = (depGraph.cycles ?? []).filter(c => c.severity === "critical").length;
    checks.push({
      artifact: "arch/dependency-graph.json",
      pass: criticalCycles === 0,
      note: `critical cycles = ${criticalCycles}; ground truth 0 (block on > 0)`,
    });
  }

  const archQuality = tryRead("arch/quality-attributes/quality.json") as { overall_score?: number } | undefined;
  if (archQuality) {
    const score = archQuality.overall_score ?? -1;
    checks.push({
      artifact: "arch/quality.json",
      pass: Math.abs(score - 0.871) <= 0.10,
      note: `overall_score = ${score}; ground truth 0.871 (±0.10 — looser due to LLM-judgment dimensions)`,
    });
  }

  const archGov = tryRead("arch/governance-check/governance-report.json") as { verdict?: string } | undefined;
  if (archGov) {
    const verdict = archGov.verdict ?? "(missing)";
    checks.push({
      artifact: "arch/governance-report.json",
      pass: verdict === "pass",
      note: `verdict = ${verdict}; ground truth 'pass'`,
    });
  }

  // sec/ checks (against ground truth: STRIDE coverage, GDPR addressed/partial, no critical policy violations)
  const threat = tryRead("sec/threat-model/threat-model.json") as { threats?: { category?: string }[] } | undefined;
  if (threat) {
    const categories = new Set((threat.threats ?? []).map(t => t.category));
    const stride = ["S", "T", "R", "I", "D", "E"];
    const covered = stride.every(c => categories.has(c));
    checks.push({
      artifact: "sec/threat-model.json",
      pass: covered,
      note: `STRIDE category coverage: ${[...categories].sort().join(",")}; ground truth all 6 (S,T,R,I,D,E)`,
    });
  }

  const compliance = tryRead("sec/compliance-check/compliance.json") as { tally?: { gap?: number } } | undefined;
  if (compliance) {
    const gaps = compliance.tally?.gap ?? -1;
    checks.push({
      artifact: "sec/compliance.json",
      pass: gaps === 0,
      note: `GDPR gap count = ${gaps}; ground truth 0 (partial allowed; gap = unaddressed)`,
    });
  }

  const policy = tryRead("sec/policy-check/violations.json") as { tally?: { block?: number } } | undefined;
  if (policy) {
    const blocks = policy.tally?.block ?? -1;
    checks.push({
      artifact: "sec/policy-violations.json",
      pass: blocks === 0,
      note: `block-severity violations = ${blocks}; ground truth 0`,
    });
  }

  // dev/ checks (against ground truth: 6 work units, 26 tasks ≤ 8h, governance pass)
  const prp = tryRead("dev/refine-prp/prp.json") as { work_units?: unknown[] } | undefined;
  if (prp) {
    const count = (prp.work_units ?? []).length;
    checks.push({
      artifact: "dev/prp.json",
      pass: count >= 4 && count <= 8,
      note: `work-unit count = ${count}; ground truth 6 (target 4-8)`,
    });
  }

  const tasks = tryRead("dev/decompose-tasks/tasks.json") as { tasks?: { estimate_hours?: number }[] } | undefined;
  if (tasks) {
    const all = tasks.tasks ?? [];
    const overCap = all.filter(t => (t.estimate_hours ?? 0) > 8).length;
    checks.push({
      artifact: "dev/tasks.json",
      pass: overCap === 0 && all.length >= 18 && all.length <= 35,
      note: `task count = ${all.length}; over-1d = ${overCap}; ground truth 26 (target ±5; 0 over-cap)`,
    });
  }

  const devGov = tryRead("dev/governance-check/governance-report.json") as { verdict?: string } | undefined;
  if (devGov) {
    const verdict = devGov.verdict ?? "(missing)";
    checks.push({
      artifact: "dev/governance-report.json",
      pass: verdict === "pass",
      note: `verdict = ${verdict}; ground truth 'pass'`,
    });
  }

  // qa/ checks (against ground truth: 16 criteria, 26 cases, coverage 0.91, regression viable, governance pass)
  const criteria = tryRead("qa/acceptance-criteria/criteria.json") as { criteria?: unknown[] } | undefined;
  if (criteria) {
    const count = (criteria.criteria ?? []).length;
    checks.push({
      artifact: "qa/criteria.json",
      pass: count >= 12 && count <= 20,
      note: `criterion count = ${count}; ground truth 16 (±4)`,
    });
  }

  const testCases = tryRead("qa/test-cases/test-cases.json") as { test_cases?: unknown[] } | undefined;
  if (testCases) {
    const count = (testCases.test_cases ?? []).length;
    checks.push({
      artifact: "qa/test-cases.json",
      pass: count >= 20 && count <= 32,
      note: `test-case count = ${count}; ground truth 26 (±6)`,
    });
  }

  const qaCoverage = tryRead("qa/coverage-analysis/coverage.json") as { overall_score?: number } | undefined;
  if (qaCoverage) {
    const score = qaCoverage.overall_score ?? -1;
    checks.push({
      artifact: "qa/coverage-analysis.json",
      pass: Math.abs(score - 0.91) <= 0.05,
      note: `overall_score = ${score}; ground truth 0.91 (±0.05)`,
    });
  }

  const qaGov = tryRead("qa/governance-check/governance-report.json") as { verdict?: string } | undefined;
  if (qaGov) {
    const verdict = qaGov.verdict ?? "(missing)";
    checks.push({
      artifact: "qa/governance-report.json",
      pass: verdict === "pass",
      note: `verdict = ${verdict}; ground truth 'pass'`,
    });
  }

  // ux/ checks (against ground truth: 3 personas, 4 journeys, 9 wireframes, 3 clickdummies, governance pass)
  const personas = tryRead("ux/personas/persona-set.json") as { personas?: unknown[] } | undefined;
  if (personas) {
    const count = (personas.personas ?? []).length;
    checks.push({
      artifact: "ux/persona-set.json",
      pass: count >= 2 && count <= 5,
      note: `persona count = ${count}; ground truth 3 (target 2-5)`,
    });
  }

  const journeys = tryRead("ux/journey-map/journey-maps.json") as { journey_maps?: unknown[] } | undefined;
  if (journeys) {
    const count = (journeys.journey_maps ?? []).length;
    checks.push({
      artifact: "ux/journey-maps.json",
      pass: count >= 3,
      note: `journey count = ${count}; ground truth 4 (one per BUC; ≥ 3 required)`,
    });
  }

  const wireframes = tryRead("ux/wireframe-spec/wireframes.json") as { wireframes?: unknown[] } | undefined;
  if (wireframes) {
    const count = (wireframes.wireframes ?? []).length;
    checks.push({
      artifact: "ux/wireframes.json",
      pass: count >= 6 && count <= 12,
      note: `wireframe count = ${count}; ground truth 9 (target 6-12)`,
    });
  }

  const clickdummies = tryRead("ux/clickdummy-spec/clickdummies.json") as { clickdummies?: unknown[] } | undefined;
  if (clickdummies) {
    const count = (clickdummies.clickdummies ?? []).length;
    checks.push({
      artifact: "ux/clickdummies.json",
      pass: count >= 2 && count <= 5,
      note: `clickdummy count = ${count}; ground truth 3 (target 2-5)`,
    });
  }

  const a11y = tryRead("ux/accessibility-spec/spec.json") as { target_conformance_level?: string; requirements?: unknown[] } | undefined;
  if (a11y) {
    const level = a11y.target_conformance_level ?? "(missing)";
    const reqCount = (a11y.requirements ?? []).length;
    const isAA = /WCAG.*2\.[0-9]+.*AA/i.test(level);
    checks.push({
      artifact: "ux/accessibility-spec.json",
      pass: isAA && reqCount >= 8,
      note: `conformance = ${level}; reqs = ${reqCount}; ground truth WCAG 2.1 AA + 12 reqs`,
    });
  }

  const uxGov = tryRead("ux/governance-check/governance-report.json") as { verdict?: string } | undefined;
  if (uxGov) {
    const verdict = uxGov.verdict ?? "(missing)";
    checks.push({
      artifact: "ux/governance-report.json",
      pass: verdict === "pass",
      note: `verdict = ${verdict}; ground truth 'pass'`,
    });
  }

  // pm/ checks (against ground truth: charter complete, 7 stakeholders, 8 risks, schedule viable, governance pass)
  const charter = tryRead("pm/charter/charter.json") as { objectives?: unknown[]; scope?: { in?: unknown[] } } | undefined;
  if (charter) {
    const objCount = (charter.objectives ?? []).length;
    const inScopeCount = (charter.scope?.in ?? []).length;
    checks.push({
      artifact: "pm/charter.json",
      pass: objCount >= 3 && inScopeCount >= 3,
      note: `objectives = ${objCount}; in-scope items = ${inScopeCount}; ground truth ≥ 3 each`,
    });
  }

  const stakeholders = tryRead("pm/stakeholder-map/stakeholder-map.json") as { stakeholders?: unknown[] } | undefined;
  if (stakeholders) {
    const count = (stakeholders.stakeholders ?? []).length;
    checks.push({
      artifact: "pm/stakeholder-map.json",
      pass: count >= 4 && count <= 12,
      note: `stakeholder count = ${count}; ground truth 7 (target 4-12)`,
    });
  }

  const risks = tryRead("pm/risk-register/register.json") as { risks?: unknown[] } | undefined;
  if (risks) {
    const count = (risks.risks ?? []).length;
    checks.push({
      artifact: "pm/risk-register.json",
      pass: count >= 5 && count <= 11,
      note: `risk count = ${count}; ground truth 8 (±3)`,
    });
  }

  const schedule = tryRead("pm/schedule/schedule.json") as { critical_path?: string[]; milestones?: unknown[] } | undefined;
  if (schedule) {
    const cpLen = (schedule.critical_path ?? []).length;
    const msCount = (schedule.milestones ?? []).length;
    checks.push({
      artifact: "pm/schedule.json",
      pass: cpLen >= 3 && msCount >= 6,
      note: `critical-path length = ${cpLen}; milestones = ${msCount}; ground truth 7 / 10`,
    });
  }

  const pmGov = tryRead("pm/governance-check/governance-report.json") as { verdict?: string } | undefined;
  if (pmGov) {
    const verdict = pmGov.verdict ?? "(missing)";
    checks.push({
      artifact: "pm/governance-report.json",
      pass: verdict === "pass",
      note: `verdict = ${verdict}; ground truth 'pass'`,
    });
  }

  return { ok: checks.every(c => c.pass), checks };
}

// --------------------------------------------------------------------------
// Cache seeding (for per-scope partial runs)
// --------------------------------------------------------------------------

/** Populate ctx.artifacts with upstream-scope outputs so a downstream-only run has its inputs.
 *
 * Source priority:
 *  - If `seedFrom` is given, read from `<seedFrom>/<scope>/<skill>/<filename>` (a prior baseline iteration dir).
 *  - Otherwise, read from `tests/fixtures/expected/<scope>/<fixtureName>/<skill>/<filename>` (ground truth).
 *
 * Both sources use the same nested layout matching SKILL.md output paths, so a single resolution rule works.
 *
 * Throws if any required upstream artifact is missing. */
function seedCache(
  ctx: PipelineContext,
  upstreamSteps: PipelineStep[],
  seedFrom: string | null,
  groundTruthRoot: string,
  fixtureName: string,
): { count: number; source: string } {
  const source = seedFrom ?? `${groundTruthRoot} (ground truth, fixture=${fixtureName})`;
  let count = 0;
  for (const step of upstreamSteps) {
    for (const out of step.outputs) {
      const resolved = resolveOutput(step.scope, out);
      const skill = skillBasename(step.skill);
      const path = seedFrom
        ? join(seedFrom, step.scope, skill, resolved.filename)
        : join(groundTruthRoot, step.scope, fixtureName, skill, resolved.filename);
      if (!existsSync(path)) {
        throw new Error(
          `seed input not found for cache key ${resolved.cacheKey}: ${path}\n` +
            `  → either supply --seed-from <prior-iteration-dir> with this artifact present, or ensure ground truth exists.`,
        );
      }
      ctx.artifacts[resolved.cacheKey] = JSON.parse(readFileSync(path, "utf-8"));
      count++;
    }
  }
  return { count, source };
}

// --------------------------------------------------------------------------
// Main
// --------------------------------------------------------------------------

interface Args {
  fixture: string;
  output: string;
  model: string;
  repetitions: number;
  compareGroundTruth: boolean;
  /** Subset of scopes to run (e.g. ["qa", "ux"]). null = all. */
  scopes: Scope[] | null;
  /** Path to a previous iteration directory (nested layout) used to seed upstream artifacts. */
  seedFrom: string | null;
  /** Path to a resolution-summary.json (from resolve-project-profiles.ts) whose
   *  cache_boundaries the run should cross-reference in its summary. The baseline
   *  itself does not include framework artifacts in its prompts, so this is
   *  diagnostic only: it records which Tier 1 files the SpecOrigin path WOULD
   *  cache so the comparison's tier mapping is auditable. */
  resolutionSummary: string | null;
  /** When true: skip the LLM round-trip and emit a wiring-only report (no API spend).
   * Use to verify cache_control breakpoints, prompt assembly, and seed wiring before
   * authorizing a billable run. */
  dryRun: boolean;
}

const ALL_SCOPES: readonly Scope[] = ["re", "arch", "sec", "dev", "qa", "ux", "pm"];

function parseArguments(): Args {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      fixture: { type: "string" },
      output: { type: "string" },
      model: { type: "string" },
      repetitions: { type: "string" },
      "compare-ground-truth": { type: "boolean", default: false },
      scopes: { type: "string" },
      "seed-from": { type: "string" },
      "resolution-summary": { type: "string" },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T]/g, "")
    .replace(/\..+$/, "")
    .replace(/(\d{8})(\d{6})/, "$1-$2");
  let scopes: Scope[] | null = null;
  if (values.scopes) {
    const parts = values.scopes.split(",").map((s: string) => s.trim()).filter(Boolean);
    for (const p of parts) {
      if (!ALL_SCOPES.includes(p as Scope)) {
        throw new Error(`unknown scope: ${p}; valid: ${ALL_SCOPES.join(",")}`);
      }
    }
    scopes = parts as Scope[];
  }
  return {
    fixture: resolve(values.fixture ?? "docs/specorigin/sources/re/demo-fixture"),
    output: resolve(values.output ?? `measurement/runs/${stamp}-baseline`),
    model: values.model ?? "claude-opus-4-7",
    repetitions: Math.max(1, Number(values.repetitions ?? 1)),
    compareGroundTruth: Boolean(values["compare-ground-truth"]),
    scopes,
    seedFrom: values["seed-from"] ? resolve(values["seed-from"]) : null,
    resolutionSummary: values["resolution-summary"] ? resolve(values["resolution-summary"]) : null,
    dryRun: Boolean(values["dry-run"]),
  };
}

interface CacheBoundary {
  files: string[];
  hash: string;
}

interface ImportedResolution {
  tier_1: CacheBoundary;
  tier_2: Record<string, CacheBoundary>;
  tier_3_note: string;
  source_path: string;
}

function loadResolutionSummary(path: string): ImportedResolution | null {
  try {
    const raw = readFileSync(path, "utf-8");
    const doc = JSON.parse(raw) as {
      cache_boundaries?: {
        tier_1?: CacheBoundary;
        tier_2?: Record<string, CacheBoundary>;
        tier_3_note?: string;
      };
    };
    if (!doc.cache_boundaries || !doc.cache_boundaries.tier_1) {
      process.stderr.write(
        `  WARN: ${path} has no cache_boundaries.tier_1 — running without tier cross-reference.\n`,
      );
      return null;
    }
    return {
      tier_1: doc.cache_boundaries.tier_1,
      tier_2: doc.cache_boundaries.tier_2 ?? {},
      tier_3_note: doc.cache_boundaries.tier_3_note ?? "",
      source_path: path,
    };
  } catch (err) {
    process.stderr.write(
      `  WARN: failed to read ${path}: ${(err as Error).message} — running without tier cross-reference.\n`,
    );
    return null;
  }
}

async function main(): Promise<number> {
  const args = parseArguments();

  if (!args.dryRun && !process.env.ANTHROPIC_API_KEY) {
    process.stderr.write("ERROR: ANTHROPIC_API_KEY not set. (Tip: --dry-run skips the API and reports estimated tokens.)\n");
    return 2;
  }
  if (!existsSync(args.fixture)) {
    process.stderr.write(`ERROR: fixture not found: ${args.fixture}\n`);
    return 2;
  }

  const client: Anthropic | null = args.dryRun ? null : new Anthropic();
  const baselineDir = join(args.output, "baseline");
  mkdirSync(baselineDir, { recursive: true });

  // Optional: cross-reference the resolver's per-tier cache boundaries.
  // Diagnostic only — the baseline doesn't include framework artifacts in its
  // prompts, but recording the SpecOrigin-path tier mapping makes the
  // comparison's tier accounting auditable.
  const resolution = args.resolutionSummary ? loadResolutionSummary(args.resolutionSummary) : null;
  if (resolution) {
    process.stderr.write(
      `  cross-referencing resolver cache_boundaries from ${args.resolutionSummary}\n` +
        `    tier_1: ${resolution.tier_1.files.length} file(s), hash ${resolution.tier_1.hash.slice(0, 12)}…\n` +
        `    tier_2: ${Object.keys(resolution.tier_2).length} planner(s)\n`,
    );
  }

  // Resolve scope filter and the upstream/run partition.
  const requestedScopes = args.scopes;
  const stepsToRun = requestedScopes
    ? PIPELINE.filter(s => requestedScopes.includes(s.scope))
    : PIPELINE;
  const upstreamSteps = requestedScopes
    ? PIPELINE.filter(s => !requestedScopes.includes(s.scope))
    : [];
  if (requestedScopes && stepsToRun.length === 0) {
    process.stderr.write(`ERROR: --scopes=${requestedScopes.join(",")} matched no pipeline steps.\n`);
    return 2;
  }

  // Fixture name is the basename of the source-fixture path (e.g. "demo-fixture").
  const fixtureName = args.fixture.replace(/\/+$/, "").split("/").pop() ?? "demo-fixture";

  process.stderr.write(
    `baseline run\n` +
      `  model: ${args.model}\n` +
      `  fixture: ${args.fixture}\n` +
      `  output: ${baselineDir}\n` +
      `  repetitions: ${args.repetitions}\n` +
      (requestedScopes
        ? `  scopes: ${requestedScopes.join(",")} (${stepsToRun.length}/${PIPELINE.length} steps)\n` +
          `  seed: ${args.seedFrom ?? "ground truth"}\n`
        : `  scopes: all (${PIPELINE.length} steps)\n`) +
      (args.dryRun ? `  MODE: --dry-run (no API calls; token counts are coarse estimates)\n` : ``) +
      `\n`,
  );

  // Per-step + per-iteration cache token stats. Per ADR-005 §Measurement: a steady-state
  // billable figure must be reported alongside the raw (cold-cache) figure so the
  // architecture comparison reflects real production cost, not first-call cost.
  interface StepStats {
    name: string;
    inputTokens: number;
    outputTokens: number;
    cacheCreationTokens: number;
    cacheReadTokens: number;
    durationMs: number;
  }
  interface IterationTotals {
    inputTokens: number;
    outputTokens: number;
    cacheCreationTokens: number;
    cacheReadTokens: number;
    /** Raw billable: inputTokens + outputTokens (no cache discount). */
    billable: number;
    /** Steady-state billable: inputTokens + outputTokens, where cache_read counts at 10% (Anthropic's quoted
     *  cached-read rate vs. uncached input). cache_creation counts at 125% (one-shot write surcharge),
     *  but in steady state (iteration ≥ 2) the same skill body is read, not re-created. We track both
     *  raw and steady-state and let the analysis step pick. */
    billableSteadyState: number;
    durationMs: number;
  }
  const iterations: {
    iteration: number;
    runId: string;
    steps: StepStats[];
    totals: IterationTotals;
    comparison?: ReturnType<typeof compareGroundTruth>;
  }[] = [];

  for (let i = 1; i <= args.repetitions; i++) {
    const runId = `baseline-${Date.now()}-${i}`;
    const iterationDir = join(baselineDir, `iteration-${i}`);
    mkdirSync(iterationDir, { recursive: true });

    const ctx: PipelineContext = { runId, fixtureDir: args.fixture, iterationDir, artifacts: {} };
    const steps: StepStats[] = [];
    let totalIn = 0;
    let totalOut = 0;
    let totalCacheCreation = 0;
    let totalCacheRead = 0;
    let totalDuration = 0;

    process.stderr.write(`iteration ${i}/${args.repetitions} (run-id: ${runId})\n`);

    if (upstreamSteps.length > 0) {
      const seeded = seedCache(
        ctx,
        upstreamSteps,
        args.seedFrom,
        join(REPO_ROOT, "tests", "fixtures", "expected"),
        fixtureName,
      );
      process.stderr.write(`  seeded ${seeded.count} upstream artifact(s) from ${seeded.source}\n`);
    }

    for (const step of stepsToRun) {
      process.stderr.write(`  ▶ ${step.name} (skill ${step.skill})\n`);
      // Nested layout: <iteration>/<scope>/<skill-basename>/<filename>. Mirrors the meta-runtime
      // output layout (e.g. .specorigin/state/runs/<run-id>/qa/acceptance-criteria/coverage.json).
      const skillDir = join(iterationDir, step.scope, skillBasename(step.skill));
      mkdirSync(skillDir, { recursive: true });
      const result = await runStep(client, args.model, step, ctx, args.dryRun);
      for (const { filename, cacheKey, content } of result.artifacts) {
        writeFileSync(join(skillDir, filename), JSON.stringify(content, null, 2) + "\n");
        ctx.artifacts[cacheKey] = content;
      }
      steps.push({
        name: step.name,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        cacheCreationTokens: result.cacheCreationTokens,
        cacheReadTokens: result.cacheReadTokens,
        durationMs: result.durationMs,
      });
      totalIn += result.inputTokens;
      totalOut += result.outputTokens;
      totalCacheCreation += result.cacheCreationTokens;
      totalCacheRead += result.cacheReadTokens;
      totalDuration += result.durationMs;
      process.stderr.write(
        `     in=${result.inputTokens} out=${result.outputTokens}` +
          ` cache_create=${result.cacheCreationTokens} cache_read=${result.cacheReadTokens}` +
          ` ${(result.durationMs / 1000).toFixed(1)}s\n`,
      );
    }

    // Steady-state billable: cache reads cost 10% of normal input tokens (Anthropic published rate).
    // cache_creation is a one-time per-window write surcharge (125% of input cost); in steady state
    // (warm cache across iterations within the 5-min TTL) it goes to ~0.
    const steadyStateBillable =
      totalIn + totalOut + Math.round(totalCacheRead * 0.1) + Math.round(totalCacheCreation * 1.25);
    const totals: IterationTotals = {
      inputTokens: totalIn,
      outputTokens: totalOut,
      cacheCreationTokens: totalCacheCreation,
      cacheReadTokens: totalCacheRead,
      billable: totalIn + totalOut + totalCacheCreation + totalCacheRead,
      billableSteadyState: steadyStateBillable,
      durationMs: totalDuration,
    };
    let comparison: ReturnType<typeof compareGroundTruth> | undefined;
    if (args.compareGroundTruth) {
      comparison = compareGroundTruth(
        iterationDir,
        join(REPO_ROOT, "tests", "fixtures", "expected", "re", "demo-fixture"),
      );
      process.stderr.write(`  comparison: ${comparison.ok ? "PASS" : "FAIL"}\n`);
      for (const c of comparison.checks) {
        process.stderr.write(`    ${c.pass ? "✓" : "✗"} ${c.artifact}: ${c.note}\n`);
      }
    }

    iterations.push({ iteration: i, runId, steps, totals, comparison });
    process.stderr.write(
      `  total: in=${totals.inputTokens} out=${totals.outputTokens}` +
        ` cache_create=${totals.cacheCreationTokens} cache_read=${totals.cacheReadTokens}` +
        ` billable_raw=${totals.billable} billable_steady=${totals.billableSteadyState}` +
        ` ${(totals.durationMs / 1000).toFixed(1)}s\n\n`,
    );
  }

  // Summary — report both raw and steady-state medians. Steady-state is the figure
  // the architecture-comparison gate should use (per ADR-005).
  //
  // NOTE (2026-07-27): an earlier version of this comment claimed the baseline and
  // the SpecOrigin path "operate under the same cache_control wiring once cache is
  // warm". That holds on the Claude-Code-resident path (measurement/tally-transcript.ts),
  // where BOTH arms run inside the same harness and caching is a controlled variable.
  // It does NOT hold here: this file places an explicit cache_control block (callClaude)
  // and there is no SpecOrigin-side equivalent, because SpecOrigin is promptware and
  // never builds the request. Per ADR-005 §Runtime-mapping (corrected same day), the
  // gate is measured on the transcript path; these figures are the baseline arm.
  const billablesRaw = iterations.map(it => it.totals.billable).sort((a, b) => a - b);
  const billablesSteady = iterations.map(it => it.totals.billableSteadyState).sort((a, b) => a - b);
  const median = billablesRaw[Math.floor(billablesRaw.length / 2)];
  const medianSteady = billablesSteady[Math.floor(billablesSteady.length / 2)];

  // Aggregate cache stats across all iterations + steps for the headline cache report.
  let allIn = 0;
  let allOut = 0;
  let allCreate = 0;
  let allRead = 0;
  for (const it of iterations) {
    allIn += it.totals.inputTokens;
    allOut += it.totals.outputTokens;
    allCreate += it.totals.cacheCreationTokens;
    allRead += it.totals.cacheReadTokens;
  }
  const cacheableSurface = allCreate + allRead;
  const cacheHitRate = cacheableSurface > 0 ? allRead / cacheableSurface : 0;

  // Per-skill cache reuse sanity checks. Iteration 1 should never read cache;
  // iteration 2+ for the same skill name should always read (within 5-min TTL).
  // Flag deviations — they indicate either a TTL miss (run paced too slowly) or
  // a cache invalidation event (skill prompt changed between calls).
  // Skipped under --dry-run since cache fields are always 0 there.
  interface SkillCacheStat {
    skill: string;
    appearances: number;
    cold_iterations: number;
    warm_iterations: number;
    anomalies: string[];
  }
  const perSkill = new Map<string, SkillCacheStat>();
  for (const it of iterations) {
    for (const s of it.steps) {
      let stat = perSkill.get(s.name);
      if (!stat) {
        stat = { skill: s.name, appearances: 0, cold_iterations: 0, warm_iterations: 0, anomalies: [] };
        perSkill.set(s.name, stat);
      }
      stat.appearances += 1;
      const isFirstAppearance = stat.appearances === 1;
      const hasCacheRead = s.cacheReadTokens > 0;
      if (isFirstAppearance) {
        stat.cold_iterations += 1;
        if (hasCacheRead && !args.dryRun) {
          stat.anomalies.push(
            `iteration ${it.iteration}: cache_read on first appearance (${s.cacheReadTokens} tokens) — unexpected`,
          );
        }
      } else {
        if (hasCacheRead) stat.warm_iterations += 1;
        else {
          stat.cold_iterations += 1;
          if (!args.dryRun) {
            stat.anomalies.push(
              `iteration ${it.iteration}: no cache_read on repeated skill — TTL expired or prompt drift`,
            );
          }
        }
      }
    }
  }
  const perSkillStats = [...perSkill.values()].sort((a, b) => a.skill.localeCompare(b.skill));
  const sanityAnomalies = perSkillStats.flatMap(s => s.anomalies.map(a => `${s.skill}: ${a}`));

  const summary = {
    model: args.model,
    fixture: args.fixture,
    repetitions: args.repetitions,
    dry_run: args.dryRun,
    iterations,
    median_billable: median,
    median_billable_steady_state: medianSteady,
    cache_stats: {
      total_input_tokens: allIn,
      total_output_tokens: allOut,
      total_cache_creation_tokens: allCreate,
      total_cache_read_tokens: allRead,
      cache_hit_rate: Number(cacheHitRate.toFixed(4)),
      note: "cache_hit_rate = cache_read / (cache_read + cache_creation); 1.0 = perfectly warm, 0 = always cold.",
    },
    cache_strategy: {
      version: "tier-3-equivalent",
      system_block_count: 1,
      cached_block_label: "skill_body",
      description:
        "Baseline harness wraps SYSTEM_WRAPPER + SKILL.md body in a single cache_control: ephemeral block. " +
        "Tier-3-equivalent: per-skill reuse within the 5-min TTL only. No Tier 1 prefix is included — the " +
        "baseline does not carry framework artifacts (meta + cross-scope MANIFEST + project.yaml + " +
        "effective profiles); those belong to the SpecOrigin path and are recorded here for cross-reference only.",
      specorigin_path_tier_reference: resolution
        ? {
            source: resolution.source_path,
            tier_1: {
              file_count: resolution.tier_1.files.length,
              hash: resolution.tier_1.hash,
            },
            tier_2_planners: Object.keys(resolution.tier_2).sort(),
            tier_3_note: resolution.tier_3_note,
          }
        : null,
    },
    per_skill_cache_reuse: perSkillStats,
    sanity_anomalies: sanityAnomalies,
    notes: [
      "median_billable is the cold-cache (raw) figure — input + output + cache_creation + cache_read tokens summed.",
      "median_billable_steady_state discounts cache reads to 10% and surcharges cache creation to 125% per Anthropic's published rates; use this for the architecture comparison gate (ADR-005 §Measurement).",
      "Compare against the SpecOrigin path's median to compute % savings (per docs/design/MEASUREMENT.md).",
      "Per ADR-005: this baseline uses Tier-3-equivalent cache_control on the SKILL.md system block, so warm-cache iterations within the 5-min TTL benefit from cache reads on repeated skills.",
      "per_skill_cache_reuse reports per-skill cold/warm iteration counts. sanity_anomalies flags expected-vs-observed mismatches (cache reads on first appearance; missing cache reads on subsequent appearances).",
      args.dryRun
        ? "DRY-RUN MODE: token counts are coarse char/4 estimates, not real API usage. Do not use these figures for gate comparison."
        : "Tokens are API-reported usage counters (input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens).",
    ],
  };
  writeFileSync(join(baselineDir, "tokens.json"), JSON.stringify(summary, null, 2) + "\n");
  process.stderr.write(
    `tokens.json written.\n` +
      `median billable (raw)          = ${median}\n` +
      `median billable (steady state) = ${medianSteady}\n` +
      `cache hit rate                 = ${(cacheHitRate * 100).toFixed(1)}% (${allRead} read / ${allCreate} created)\n`,
  );
  if (sanityAnomalies.length > 0) {
    process.stderr.write(`cache sanity anomalies (${sanityAnomalies.length}):\n`);
    for (const a of sanityAnomalies) process.stderr.write(`  - ${a}\n`);
  }

  return 0;
}

main().then(rc => process.exit(rc));
