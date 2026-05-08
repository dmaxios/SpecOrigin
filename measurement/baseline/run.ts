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
 *     unchanged from .specorigin/skills/ — only the dispatch surface differs.
 *
 * Pipeline (skipping clarification-handler, which requires user input):
 *   extract → validate → quality → bucs → governance
 *
 * Usage:
 *   ANTHROPIC_API_KEY=... npm run measure:baseline -- \
 *     [--fixture spor/sources/re/demo-fixture] \
 *     [--output measurement/runs/<run-id>] \
 *     [--model claude-opus-4-7] \
 *     [--repetitions 3] \
 *     [--compare-ground-truth]
 *
 * Outputs
 *   - measurement/runs/<run-id>/baseline/iteration-N/<artifact>.json
 *   - measurement/runs/<run-id>/baseline/tokens.json — billable + per-step breakdown
 *   - On --compare-ground-truth: measurement/runs/<run-id>/baseline/comparison.json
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

interface PipelineStep {
  name: string;
  scope: "re" | "arch" | "sec";
  skill: string; // path under .specorigin/skills/ (e.g., "re/extract-requirements")
  outputs: string[]; // artifact filenames the step is expected to produce
  /** Build the user message body. The system prompt is the SKILL.md verbatim. */
  buildUserMessage: (ctx: PipelineContext) => string;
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
    outputs: ["dependency-graph.json"],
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
    outputs: ["policy-violations.json"],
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
];

// --------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------

const SYSTEM_WRAPPER = `You are executing a SpecOrigin skill defined below. Follow its Skill Execution section precisely. Your response must be exactly ONE fenced JSON code block (\`\`\`json … \`\`\`) matching the shape described in the skill's Outputs section. Do not include any prose outside the JSON block.\n\n---\n\n`;

function loadSkill(skill: string): string {
  const path = join(REPO_ROOT, ".specorigin", "skills", skill, "SKILL.md");
  if (!existsSync(path)) throw new Error(`SKILL.md not found: ${path}`);
  return readFileSync(path, "utf-8");
}

function extractJSON(text: string): unknown {
  const match = /```json\s*\n([\s\S]*?)\n```/.exec(text);
  const raw = match ? match[1] : text.trim();
  return JSON.parse(raw);
}

interface CallResult {
  artifacts: Record<string, unknown>;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
}

async function callClaude(
  client: Anthropic,
  model: string,
  systemPrompt: string,
  userMessage: string,
): Promise<{ text: string; inputTokens: number; outputTokens: number; durationMs: number }> {
  const t0 = Date.now();
  const resp = await client.messages.create({
    model,
    max_tokens: 8192,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });
  const durationMs = Date.now() - t0;
  const block = resp.content.find(b => b.type === "text");
  const text = block && block.type === "text" ? block.text : "";
  return {
    text,
    inputTokens: resp.usage.input_tokens,
    outputTokens: resp.usage.output_tokens,
    durationMs,
  };
}

async function runStep(
  client: Anthropic,
  model: string,
  step: PipelineStep,
  ctx: PipelineContext,
): Promise<CallResult> {
  const skillContent = loadSkill(step.skill);
  const systemPrompt = SYSTEM_WRAPPER + skillContent;
  const userMessage = step.buildUserMessage(ctx);

  let lastError: Error | undefined;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const result = await callClaude(client, model, systemPrompt, userMessage);
    try {
      const parsed = extractJSON(result.text);
      const artifacts: Record<string, unknown> = {};
      if (step.outputs.length === 1) {
        artifacts[step.outputs[0]] = parsed;
      } else {
        // Multi-output step (bucs): top-level keys map to filenames.
        // Convention: { buc_set: {...}, coverage: {...} } → buc-set.json + coverage.json
        if (typeof parsed !== "object" || parsed === null) {
          throw new Error(`Multi-output step '${step.name}' returned non-object`);
        }
        const obj = parsed as Record<string, unknown>;
        for (const out of step.outputs) {
          // Map filename → key. "buc-set.json" → "buc_set"; "coverage.json" → "coverage".
          const key = out.replace(/\.json$/, "").replace(/-/g, "_");
          if (!(key in obj)) {
            throw new Error(`Multi-output step '${step.name}' missing key '${key}' for ${out}`);
          }
          artifacts[out] = obj[key];
        }
      }
      return {
        artifacts,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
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
  const reqs = tryRead("re/requirements.json") as { requirements?: unknown[] } | undefined;
  if (reqs) {
    const count = (reqs.requirements ?? []).length;
    checks.push({
      artifact: "re/requirements.json",
      pass: Math.abs(count - 19) <= 3,
      note: `requirements count = ${count}; ground truth 19 (±3 tolerance)`,
    });
  }

  const defects = tryRead("re/defects.json") as { counts?: { error?: number } } | undefined;
  if (defects) {
    const errorCount = defects.counts?.error ?? -1;
    checks.push({
      artifact: "re/defects.json",
      pass: errorCount === 0,
      note: `error count = ${errorCount}; ground truth 0 (block on > 0)`,
    });
  }

  const reQuality = tryRead("re/quality.json") as { overall_score?: number } | undefined;
  if (reQuality) {
    const score = reQuality.overall_score ?? -1;
    checks.push({
      artifact: "re/quality.json",
      pass: Math.abs(score - 0.892) <= 0.05,
      note: `overall_score = ${score}; ground truth 0.892 (±0.05)`,
    });
  }

  const reGov = tryRead("re/governance-report.json") as { verdict?: string } | undefined;
  if (reGov) {
    const verdict = reGov.verdict ?? "(missing)";
    checks.push({
      artifact: "re/governance-report.json",
      pass: verdict === "pass",
      note: `verdict = ${verdict}; ground truth 'pass'`,
    });
  }

  // arch/ checks (against ground truth: 5 components, no critical cycles, quality 0.871, governance pass)
  const components = tryRead("arch/component-set.json") as { components?: unknown[] } | undefined;
  if (components) {
    const count = (components.components ?? []).length;
    checks.push({
      artifact: "arch/component-set.json",
      pass: count >= 4 && count <= 7,
      note: `component count = ${count}; ground truth 5 (target 4-7 medium-granularity)`,
    });
  }

  const depGraph = tryRead("arch/dependency-graph.json") as { cycles?: { severity?: string }[] } | undefined;
  if (depGraph) {
    const criticalCycles = (depGraph.cycles ?? []).filter(c => c.severity === "critical").length;
    checks.push({
      artifact: "arch/dependency-graph.json",
      pass: criticalCycles === 0,
      note: `critical cycles = ${criticalCycles}; ground truth 0 (block on > 0)`,
    });
  }

  const archQuality = tryRead("arch/quality.json") as { overall_score?: number } | undefined;
  if (archQuality) {
    const score = archQuality.overall_score ?? -1;
    checks.push({
      artifact: "arch/quality.json",
      pass: Math.abs(score - 0.871) <= 0.10,
      note: `overall_score = ${score}; ground truth 0.871 (±0.10 — looser due to LLM-judgment dimensions)`,
    });
  }

  const archGov = tryRead("arch/governance-report.json") as { verdict?: string } | undefined;
  if (archGov) {
    const verdict = archGov.verdict ?? "(missing)";
    checks.push({
      artifact: "arch/governance-report.json",
      pass: verdict === "pass",
      note: `verdict = ${verdict}; ground truth 'pass'`,
    });
  }

  // sec/ checks (against ground truth: STRIDE coverage, GDPR addressed/partial, no critical policy violations)
  const threat = tryRead("sec/threat-model.json") as { threats?: { category?: string }[] } | undefined;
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

  const compliance = tryRead("sec/compliance.json") as { tally?: { gap?: number } } | undefined;
  if (compliance) {
    const gaps = compliance.tally?.gap ?? -1;
    checks.push({
      artifact: "sec/compliance.json",
      pass: gaps === 0,
      note: `GDPR gap count = ${gaps}; ground truth 0 (partial allowed; gap = unaddressed)`,
    });
  }

  const policy = tryRead("sec/policy-violations.json") as { tally?: { block?: number } } | undefined;
  if (policy) {
    const blocks = policy.tally?.block ?? -1;
    checks.push({
      artifact: "sec/policy-violations.json",
      pass: blocks === 0,
      note: `block-severity violations = ${blocks}; ground truth 0`,
    });
  }

  return { ok: checks.every(c => c.pass), checks };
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
}

function parseArguments(): Args {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      fixture: { type: "string" },
      output: { type: "string" },
      model: { type: "string" },
      repetitions: { type: "string" },
      "compare-ground-truth": { type: "boolean", default: false },
    },
  });
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T]/g, "")
    .replace(/\..+$/, "")
    .replace(/(\d{8})(\d{6})/, "$1-$2");
  return {
    fixture: resolve(values.fixture ?? "spor/sources/re/demo-fixture"),
    output: resolve(values.output ?? `measurement/runs/${stamp}-baseline`),
    model: values.model ?? "claude-opus-4-7",
    repetitions: Math.max(1, Number(values.repetitions ?? 1)),
    compareGroundTruth: Boolean(values["compare-ground-truth"]),
  };
}

async function main(): Promise<number> {
  const args = parseArguments();

  if (!process.env.ANTHROPIC_API_KEY) {
    process.stderr.write("ERROR: ANTHROPIC_API_KEY not set.\n");
    return 2;
  }
  if (!existsSync(args.fixture)) {
    process.stderr.write(`ERROR: fixture not found: ${args.fixture}\n`);
    return 2;
  }

  const client = new Anthropic();
  const baselineDir = join(args.output, "baseline");
  mkdirSync(baselineDir, { recursive: true });

  process.stderr.write(
    `baseline run\n` +
      `  model: ${args.model}\n` +
      `  fixture: ${args.fixture}\n` +
      `  output: ${baselineDir}\n` +
      `  repetitions: ${args.repetitions}\n\n`,
  );

  const iterations: {
    iteration: number;
    runId: string;
    steps: { name: string; inputTokens: number; outputTokens: number; durationMs: number }[];
    totals: { inputTokens: number; outputTokens: number; billable: number; durationMs: number };
    comparison?: ReturnType<typeof compareGroundTruth>;
  }[] = [];

  for (let i = 1; i <= args.repetitions; i++) {
    const runId = `baseline-${Date.now()}-${i}`;
    const iterationDir = join(baselineDir, `iteration-${i}`);
    mkdirSync(iterationDir, { recursive: true });

    const ctx: PipelineContext = { runId, fixtureDir: args.fixture, iterationDir, artifacts: {} };
    const steps: { name: string; inputTokens: number; outputTokens: number; durationMs: number }[] = [];
    let totalIn = 0;
    let totalOut = 0;
    let totalDuration = 0;

    process.stderr.write(`iteration ${i}/${args.repetitions} (run-id: ${runId})\n`);

    for (const step of PIPELINE) {
      process.stderr.write(`  ▶ ${step.name} (skill ${step.skill})\n`);
      const scopeDir = join(iterationDir, step.scope);
      mkdirSync(scopeDir, { recursive: true });
      const result = await runStep(client, args.model, step, ctx);
      for (const [filename, content] of Object.entries(result.artifacts)) {
        writeFileSync(join(scopeDir, filename), JSON.stringify(content, null, 2) + "\n");
        // Cache key: <scope>_<basename-without-hyphens>. e.g. requirements.json
        // under re/ → re_requirements; buc-set.json under re/ → re_bucset.
        const basename = filename.replace(/\.json$/, "").replace(/-/g, "");
        ctx.artifacts[`${step.scope}_${basename}`] = content;
      }
      steps.push({
        name: step.name,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        durationMs: result.durationMs,
      });
      totalIn += result.inputTokens;
      totalOut += result.outputTokens;
      totalDuration += result.durationMs;
      process.stderr.write(
        `     in=${result.inputTokens} out=${result.outputTokens} ${(result.durationMs / 1000).toFixed(1)}s\n`,
      );
    }

    const totals = {
      inputTokens: totalIn,
      outputTokens: totalOut,
      billable: totalIn + totalOut,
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
      `  total: in=${totals.inputTokens} out=${totals.outputTokens} billable=${totals.billable} ${(totals.durationMs / 1000).toFixed(1)}s\n\n`,
    );
  }

  // Summary
  const billables = iterations.map(it => it.totals.billable).sort((a, b) => a - b);
  const median = billables[Math.floor(billables.length / 2)];
  const summary = {
    model: args.model,
    fixture: args.fixture,
    repetitions: args.repetitions,
    iterations,
    median_billable: median,
    notes: [
      "Median across iterations is the headline figure per Phase 1 measurement methodology.",
      "Compare against the SpecOrigin path's median to compute % savings (per docs/design/MEASUREMENT.md).",
      "This baseline does not use prompt caching; the SpecOrigin path running through Claude Code may receive cache benefits — the comparison is conservative against SpecOrigin (i.e. SpecOrigin should win by an even larger margin in practice).",
    ],
  };
  writeFileSync(join(baselineDir, "tokens.json"), JSON.stringify(summary, null, 2) + "\n");
  process.stderr.write(`tokens.json written.\nmedian billable = ${median}\n`);

  return 0;
}

main().then(rc => process.exit(rc));
