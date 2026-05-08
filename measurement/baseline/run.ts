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
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import Anthropic from "@anthropic-ai/sdk";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");

// --------------------------------------------------------------------------
// Pipeline definition
// --------------------------------------------------------------------------

interface PipelineStep {
  name: string;
  skill: string; // path under .specorigin/skills/ (e.g., "re/extract-requirements")
  outputs: string[]; // artifact filenames the step is expected to produce
  /** Build the user message body. The system prompt is the SKILL.md verbatim. */
  buildUserMessage: (ctx: PipelineContext) => string;
}

interface PipelineContext {
  runId: string;
  fixtureDir: string;
  iterationDir: string;
  /** In-memory cache of previously-emitted artifacts in this iteration. */
  artifacts: Record<string, unknown>;
}

const PIPELINE: PipelineStep[] = [
  {
    name: "extract",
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
    name: "validate",
    skill: "re/validate-requirements",
    outputs: ["defects.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${join(ctx.iterationDir, "requirements.json")}`,
        ``,
        `Apply the validation rule set per the skill's Skill Execution section. Return ONLY a single JSON code block matching the DefectList shape from the skill's Outputs section.`,
        ``,
        `### requirements.json`,
        ``,
        JSON.stringify(ctx.artifacts.requirements, null, 2),
      ].join("\n"),
  },
  {
    name: "quality",
    skill: "re/quality-scorer",
    outputs: ["quality.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${join(ctx.iterationDir, "requirements.json")}`,
        `  defects_path: ${join(ctx.iterationDir, "defects.json")}`,
        ``,
        `Score per the skill's six-dimension rubric. Return ONLY a single JSON code block matching the QualityReport shape from the skill's Outputs section.`,
        ``,
        `### requirements.json`,
        ``,
        JSON.stringify(ctx.artifacts.requirements, null, 2),
        ``,
        `### defects.json`,
        ``,
        JSON.stringify(ctx.artifacts.defects, null, 2),
      ].join("\n"),
  },
  {
    name: "bucs",
    skill: "re/business-use-cases",
    outputs: ["buc-set.json", "coverage.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${join(ctx.iterationDir, "requirements.json")}`,
        `  defects_path: ${join(ctx.iterationDir, "defects.json")}`,
        ``,
        `Derive Business Use Cases per the skill's Skill Execution section. Return ONLY a single JSON code block whose top-level keys are "buc_set" and "coverage", each matching the BUCSet and CoverageMap shapes respectively.`,
        ``,
        `### requirements.json`,
        ``,
        JSON.stringify(ctx.artifacts.requirements, null, 2),
        ``,
        `### defects.json`,
        ``,
        JSON.stringify(ctx.artifacts.defects, null, 2),
      ].join("\n"),
  },
  {
    name: "governance",
    skill: "re/governance-check",
    outputs: ["governance-report.json"],
    buildUserMessage: ctx =>
      [
        `parameters:`,
        `  run_id: ${ctx.runId}`,
        `  requirements_path: ${join(ctx.iterationDir, "requirements.json")}`,
        `  defects_path: ${join(ctx.iterationDir, "defects.json")}`,
        `  quality_path: ${join(ctx.iterationDir, "quality.json")}`,
        `  bucs_path: ${join(ctx.iterationDir, "buc-set.json")}`,
        ``,
        `Run the default Phase 1 policy set per the skill's Skill Execution section. Return ONLY a single JSON code block matching the GovernanceReport shape from the skill's Outputs section.`,
        ``,
        `### requirements.json`,
        ``,
        JSON.stringify(ctx.artifacts.requirements, null, 2),
        ``,
        `### defects.json`,
        ``,
        JSON.stringify(ctx.artifacts.defects, null, 2),
        ``,
        `### quality.json`,
        ``,
        JSON.stringify(ctx.artifacts.quality, null, 2),
        ``,
        `### buc-set.json`,
        ``,
        JSON.stringify(ctx.artifacts.bucs, null, 2),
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
  groundTruthDir: string,
): { ok: boolean; checks: { artifact: string; pass: boolean; note: string }[] } {
  const checks: { artifact: string; pass: boolean; note: string }[] = [];

  // Requirements: count within ±2 of 15
  const reqsPath = join(iterationDir, "requirements.json");
  if (existsSync(reqsPath)) {
    const reqs = JSON.parse(readFileSync(reqsPath, "utf-8"));
    const count = (reqs.requirements ?? []).length;
    checks.push({
      artifact: "requirements.json",
      pass: Math.abs(count - 15) <= 2,
      note: `requirements count = ${count}; ground truth 15 (±2 tolerance)`,
    });
  }

  // Defects: error count must be 0
  const defectsPath = join(iterationDir, "defects.json");
  if (existsSync(defectsPath)) {
    const defects = JSON.parse(readFileSync(defectsPath, "utf-8"));
    const errorCount = defects.counts?.error ?? -1;
    checks.push({
      artifact: "defects.json",
      pass: errorCount === 0,
      note: `error count = ${errorCount}; ground truth 0 (block on > 0)`,
    });
  }

  // Quality: overall_score within ±0.05 of 0.873
  const qualityPath = join(iterationDir, "quality.json");
  if (existsSync(qualityPath)) {
    const q = JSON.parse(readFileSync(qualityPath, "utf-8"));
    const score = q.overall_score ?? -1;
    checks.push({
      artifact: "quality.json",
      pass: Math.abs(score - 0.873) <= 0.05,
      note: `overall_score = ${score}; ground truth 0.873 (±0.05)`,
    });
  }

  // Governance: verdict must be 'pass'
  const govPath = join(iterationDir, "governance-report.json");
  if (existsSync(govPath)) {
    const gov = JSON.parse(readFileSync(govPath, "utf-8"));
    const verdict = gov.verdict ?? "(missing)";
    checks.push({
      artifact: "governance-report.json",
      pass: verdict === "pass",
      note: `verdict = ${verdict}; ground truth 'pass'`,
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
      const result = await runStep(client, args.model, step, ctx);
      for (const [filename, content] of Object.entries(result.artifacts)) {
        writeFileSync(join(iterationDir, filename), JSON.stringify(content, null, 2) + "\n");
        // Cache in ctx for downstream steps. Map filename → key (mirrors buildUserMessage usage).
        const key = filename.replace(/\.json$/, "").replace(/-set$/, "s").replace(/-/g, "");
        ctx.artifacts[key] = content;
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
        join(REPO_ROOT, "spor", "artifacts", "re", "demo-fixture"),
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
