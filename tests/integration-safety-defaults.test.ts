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
    bodyMustContain: ["replanning", "idempotency"],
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

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
