#!/usr/bin/env node
/**
 * Pin the integration-layer safety defaults declared in
 * `.specorigin/meta/meta-orchestrator.md` §Integration-layer dispatch.
 *
 * The meta-orchestrator names five defaults the integration layer must
 * enforce on every push:
 *   1. dry_run: true on first push
 *   2. Manifest summary surfaced before live re-run
 *   3. No auto-raising of max_operations
 *   4. No secret leakage (spot-check first manifest)
 *   5. Partial-success is not a backward signal
 *
 * Removing or silently gutting any of these from the orchestrator body
 * means the doctrine doesn't bind any more. This test fails whenever
 * that happens, so the doctrine stays load-bearing.
 *
 * Per ADR-007: integration skills are the only emit_external: true
 * surface in the framework; the meta-enforcement layer is the only
 * place that catches cross-skill safety violations (a single skill
 * cannot enforce "don't push without dry-run first" — only the
 * orchestrator dispatching it can).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const ORCHESTRATOR_PATH = resolve(REPO_ROOT, ".specorigin", "meta", "meta-orchestrator.md");
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}

function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

function assertEq<T>(actual: T, expected: T, msg: string): void {
  if (actual === expected) ok(msg);
  else fail(`${msg}\n      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}

function assertTrue(cond: boolean, msg: string): void {
  if (cond) ok(msg);
  else fail(msg);
}

process.stderr.write("\nintegration-layer safety defaults pinning\n");

const body = readFileSync(ORCHESTRATOR_PATH, "utf-8");

// ----------------------------------------------------------------------
// Locate the "Safety defaults you enforce:" block.
// ----------------------------------------------------------------------

const sectionHeader = "**Safety defaults you enforce:**";
const headerIdx = body.indexOf(sectionHeader);
assertTrue(
  headerIdx !== -1,
  `meta-orchestrator.md contains the "${sectionHeader}" header`,
);
if (headerIdx === -1) {
  process.stderr.write("\nFAIL — cannot proceed without the section header.\n");
  process.exit(1);
}

// The section ends at the next "## " or "**" header. Capture everything in between.
const afterHeader = body.slice(headerIdx + sectionHeader.length);
const sectionEnd = afterHeader.search(/\n##? |\n\*\*[A-Z]/);
const sectionBody = sectionEnd === -1 ? afterHeader : afterHeader.slice(0, sectionEnd);

// ----------------------------------------------------------------------
// Parse the bullets. Each safety default is one bullet starting with "- **".
// ----------------------------------------------------------------------

const bulletRegex = /^- \*\*([^*]+)\*\*\s+(.+?)(?=\n- \*\*|\n\n|$)/gms;
const bullets: { headline: string; body: string }[] = [];
let match: RegExpExecArray | null;
while ((match = bulletRegex.exec(sectionBody)) !== null) {
  bullets.push({ headline: match[1].trim(), body: match[2].trim() });
}

assertEq(bullets.length, 5, "exactly five safety-default bullets are declared");

// ----------------------------------------------------------------------
// Pin each default. Each entry: pattern to match in the bullet's headline
// + tokens that must appear in the bullet body. The token list is what
// protects against silent gutting (delete the body → the tokens fail →
// the test fails). Token sets are chosen to capture the substantive
// content of each bullet, not its exact wording.
// ----------------------------------------------------------------------

interface DefaultPin {
  id: string;
  headlineMatch: RegExp;
  bodyMustContain: string[];
}

const PINS: DefaultPin[] = [
  {
    id: "dry-run-first",
    headlineMatch: /dry_run.*true.*first push/i,
    bodyMustContain: ["live writes", "approval"],
  },
  {
    id: "manifest-summary-before-live-rerun",
    headlineMatch: /manifest summary.*before.*live.*re-?run/i,
    bodyMustContain: ["dry-run", "confirm"],
  },
  {
    id: "no-auto-raise-max-operations",
    headlineMatch: /no.*auto.*rais.*max_operations/i,
    bodyMustContain: ["operator"],
  },
  {
    id: "no-secret-leakage",
    headlineMatch: /no secret leak/i,
    bodyMustContain: ["manifest", "reject"],
  },
  {
    id: "partial-success-not-backward",
    headlineMatch: /partial.success.*not.*backward.*signal/i,
    bodyMustContain: ["replanning", "idempotency", "force re-approval", "double-create"],
  },
];

assertEq(PINS.length, 5, "test has five pin definitions matching the five defaults");

for (const pin of PINS) {
  const matched = bullets.find(b => pin.headlineMatch.test(b.headline));
  if (!matched) {
    fail(`pin "${pin.id}": no bullet headline matches ${pin.headlineMatch}`);
    continue;
  }
  ok(`pin "${pin.id}": bullet headline present`);
  for (const token of pin.bodyMustContain) {
    if (!matched.body.toLowerCase().includes(token.toLowerCase())) {
      fail(
        `pin "${pin.id}": bullet body missing required token "${token}" — body may have drifted`,
      );
    } else {
      ok(`pin "${pin.id}": bullet body contains "${token}"`);
    }
  }
}

// ----------------------------------------------------------------------
// Also pin the surrounding context — the section must remain under
// "Integration-layer dispatch" (not orphaned into some other header).
// ----------------------------------------------------------------------

const integrationDispatchHeader = body.indexOf("## Integration-layer dispatch");
assertTrue(integrationDispatchHeader !== -1, "## Integration-layer dispatch header is present");
assertTrue(
  integrationDispatchHeader !== -1 && integrationDispatchHeader < headerIdx,
  "Safety-defaults block lives under ## Integration-layer dispatch",
);

// ----------------------------------------------------------------------
// Pin the chain-budget enforcement paragraph. Companion doctrine: per-PLAN
// caps on distinct targets + total actions to bound operator approval load.
// Sourced from .specorigin/configs/specorigin.yaml integration.* keys.
// ----------------------------------------------------------------------

const chainBudgetMarker = body.indexOf("**Chain-budget enforcement.**");
assertTrue(
  chainBudgetMarker !== -1,
  "meta-orchestrator.md declares the **Chain-budget enforcement.** paragraph",
);
if (chainBudgetMarker !== -1) {
  const chainBudgetSection = body.slice(chainBudgetMarker, chainBudgetMarker + 600);
  for (const token of [
    "max_targets_per_round",
    "max_actions_per_round",
    "specorigin.yaml",
  ]) {
    assertTrue(
      chainBudgetSection.includes(token),
      `Chain-budget paragraph references "${token}"`,
    );
  }
}

// Cross-verify the corresponding keys exist in specorigin.yaml.
const SPECORIGIN_YAML_PATH = resolve(REPO_ROOT, ".specorigin", "configs", "specorigin.yaml");
const yamlBody = readFileSync(SPECORIGIN_YAML_PATH, "utf-8");
assertTrue(
  /integration:\s*\n\s*max_targets_per_round:\s*\d+/m.test(yamlBody),
  "specorigin.yaml declares integration.max_targets_per_round",
);
assertTrue(
  /integration:[\s\S]{0,200}max_actions_per_round:\s*\d+/m.test(yamlBody),
  "specorigin.yaml declares integration.max_actions_per_round",
);

// ----------------------------------------------------------------------
// Pin the per-planner consultation-timeout override doctrine. Per the
// security assessment §3, a global "default to warning" creates a latency
// oracle: a slow/hung sec/planner silently degrades a STOP to a PROCEED.
// The override map MUST raise sec/planner and integration/planner timeouts
// to `block` so the consultation cannot be suppressed by stalling.
// ----------------------------------------------------------------------

interface SpecoriginConfig {
  consultation?: {
    default_verdict_on_timeout?: string;
    per_planner_timeout_verdict?: Record<string, string>;
  };
}

const yamlDoc = yaml.load(yamlBody) as SpecoriginConfig;
const override = yamlDoc?.consultation?.per_planner_timeout_verdict;

assertTrue(
  override !== undefined && typeof override === "object",
  "specorigin.yaml declares consultation.per_planner_timeout_verdict map",
);
if (override) {
  assertEq(
    override["sec/planner"],
    "block",
    "sec/planner consultation timeout MUST default to 'block' (not warning) — closes latency-oracle attack surface",
  );
  assertEq(
    override["integration/planner"],
    "block",
    "integration/planner consultation timeout MUST default to 'block' — writes are irreversible",
  );
}

// Pin the meta-orchestrator wording so the override doctrine cannot be removed
// from the meta body without also tripping this test.
assertTrue(
  body.includes("Consultation timeout = block for high-consequence planners"),
  "meta-orchestrator.md surfaces the consultation-timeout = block doctrine under Backward signals",
);
assertTrue(
  body.includes("per_planner_timeout_verdict"),
  "meta-orchestrator.md cites the per_planner_timeout_verdict override map by name",
);

// ----------------------------------------------------------------------
// Pin the per-layer retry policy. Integration writes default to max_attempts: 1
// to prevent double-create on ambiguous-failure retries (502-after-commit etc.).
// See assessment §3 "Uniform retry policy ... can double-create".
// ----------------------------------------------------------------------

interface RetryConfig {
  max_attempts?: number;
  backoff_seconds?: number[];
  per_layer?: {
    integration_write?: {
      max_attempts?: number;
      backoff_seconds?: number[];
      override_field?: string;
    };
  };
}
interface SpecoriginConfigWithRetry extends SpecoriginConfig {
  retry?: RetryConfig;
}

const cfg = yamlDoc as SpecoriginConfigWithRetry;
const integrationWrite = cfg?.retry?.per_layer?.integration_write;

assertTrue(
  integrationWrite !== undefined,
  "specorigin.yaml declares retry.per_layer.integration_write override",
);
if (integrationWrite) {
  assertEq(
    integrationWrite.max_attempts,
    1,
    "integration writes MUST default to max_attempts: 1 (no silent retry on ambiguous failure)",
  );
  assertTrue(
    Array.isArray(integrationWrite.backoff_seconds) && integrationWrite.backoff_seconds.length === 0,
    "integration writes MUST have empty backoff_seconds[] (operator-driven retry only)",
  );
  assertEq(
    integrationWrite.override_field,
    "safe_retry",
    "integration writes declare 'safe_retry' as the opt-in frontmatter field for retry-safe writes",
  );
}

// Meta-orchestrator must explain the per-layer policy.
assertTrue(
  body.includes("Retry policy is per-layer"),
  "meta-orchestrator.md surfaces the per-layer retry doctrine in Dispatch rules",
);
assertTrue(
  body.includes("safe_retry"),
  "meta-orchestrator.md cites the safe_retry frontmatter opt-in",
);

// ----------------------------------------------------------------------
// Pin the planner-output circuit breaker. Closes the §3 gap 5 cost-DoS
// vector: without a cap, a malicious or hung planner that emits invalid
// PlannerOutput can cycle the re-invocation loop indefinitely.
// ----------------------------------------------------------------------

interface CircuitBreakerConfig {
  max_invalid_outputs?: number;
}
interface SpecoriginConfigWithCircuitBreaker extends SpecoriginConfig {
  circuit_breaker?: CircuitBreakerConfig;
}

const cfgCb = yamlDoc as SpecoriginConfigWithCircuitBreaker;
const breaker = cfgCb?.circuit_breaker;
assertTrue(
  breaker !== undefined,
  "specorigin.yaml declares the circuit_breaker block",
);
if (breaker) {
  assertTrue(
    typeof breaker.max_invalid_outputs === "number" && breaker.max_invalid_outputs >= 1 && breaker.max_invalid_outputs <= 5,
    `circuit_breaker.max_invalid_outputs is in [1, 5] (got ${breaker.max_invalid_outputs})`,
  );
}

assertTrue(
  body.includes("Circuit breaker on planner-output validity"),
  "meta-orchestrator.md declares the Circuit breaker doctrine in Backward signals",
);
assertTrue(
  body.includes("max_invalid_outputs"),
  "meta-orchestrator.md cites the max_invalid_outputs cap",
);
assertTrue(
  /counter resets/i.test(body) && /first valid `?PlannerOutput`?/i.test(body),
  "meta-orchestrator.md specifies counter-reset semantics (resets on first valid PlannerOutput)",
);

// ----------------------------------------------------------------------
// Pin the append-only integration-ledger doctrine. Per-run manifests live
// inside spor/runs/<run-id>/ which can be deleted; the ledger survives at
// <data_root>/<audit>/integration-ledger.jsonl. See assessment §1.
// ----------------------------------------------------------------------

assertTrue(
  body.includes("Append-only audit ledger"),
  "meta-orchestrator.md declares the Append-only audit ledger doctrine",
);
assertTrue(
  body.includes("integration-ledger.jsonl"),
  "meta-orchestrator.md names the ledger file integration-ledger.jsonl",
);
assertTrue(
  body.includes("prev_entry_hash"),
  "meta-orchestrator.md cites the hash-chain field prev_entry_hash",
);
assertTrue(
  body.includes("approved_plan_hash"),
  "meta-orchestrator.md requires the approval block (approved_plan_hash) on live writes",
);

// project.yaml must allocate the audit subdir.
const projectYamlPath = resolve(REPO_ROOT, ".specorigin", "configs", "project.yaml");
const projectYaml = readFileSync(projectYamlPath, "utf-8");
assertTrue(
  /data_subdirs:[\s\S]*\baudit:\s*audit\b/m.test(projectYaml),
  "project.yaml allocates data_subdirs.audit",
);

// The hash-chain schema must exist with prev_entry_hash + approval fields.
const ledgerSchemaPath = resolve(REPO_ROOT, ".specorigin", "schemas", "IntegrationLedgerEntry.schema.yaml");
const ledgerSchemaBody = readFileSync(ledgerSchemaPath, "utf-8");
assertTrue(
  ledgerSchemaBody.includes("prev_entry_hash"),
  "IntegrationLedgerEntry.schema.yaml declares prev_entry_hash",
);
assertTrue(
  ledgerSchemaBody.includes("approved_plan_hash"),
  "IntegrationLedgerEntry.schema.yaml declares approval.approved_plan_hash",
);

// Writer script must exist and validate before append.
const writerPath = resolve(REPO_ROOT, ".specorigin", "scripts", "append-integration-ledger.ts");
const writerBody = readFileSync(writerPath, "utf-8");
assertTrue(
  writerBody.includes("O_APPEND") || writerBody.includes('openSync(ledgerPath, "a")'),
  "append-integration-ledger.ts opens the ledger in append mode (O_APPEND)",
);
assertTrue(
  writerBody.includes("validator(entry)"),
  "append-integration-ledger.ts validates the entry against the schema before writing",
);

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
