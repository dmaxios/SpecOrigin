#!/usr/bin/env node
/**
 * Pin the delegation-depth cap contract (ADR-013).
 *
 * The cap was a bare number in one composition fragment with no stated unit, and the
 * framework's own promptware run found it violated (HF-001). This test pins the three
 * properties that made it uncheckable, so none of them can silently return:
 *
 *   1. The cap resolves for EVERY agent_runtime value, including single-agent and
 *      generic targets. It previously lived in agentic-multi-agent, so a target
 *      declaring `agent_composition: single` had no cap at all and the hard-fail check
 *      degraded to a prose default (ADR-013 D3).
 *   2. The cap carries its unit. A number without one can only be complied with by
 *      accident, which is the root cause ADR-013 was raised to fix (D1).
 *   3. Consultation dispatches are grant-narrowed in the conductor's own body — the
 *      mitigating control that closes depth 3 until brokering makes it structural
 *      (D4/D5). This assertion pins wording, and is EXPECTED to fail when D5 lands;
 *      that failure is the signal to replace it, not to relax it.
 */
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { composeProjectTechProfile } from "../specorigin/scripts/load-profile.js";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const failures: string[] = [];
function ok(m: string): void { process.stderr.write(`  ✓ ${m}\n`); }
function fail(m: string): void { failures.push(m); process.stderr.write(`  ✗ ${m}\n`); }

process.stderr.write("\nADR-013: delegation depth cap\n");

// 1 + 2. The cap resolves, with its unit, for every runtime and every composition.
const combos: { label: string; desc: Record<string, string> }[] = [
  { label: "claude-code + multi", desc: { agent_runtime: "claude-code", agent_composition: "multi" } },
  { label: "claude-code + single", desc: { agent_runtime: "claude-code", agent_composition: "single" } },
  { label: "mcp + single", desc: { agent_runtime: "mcp", agent_composition: "single" } },
  { label: "generic (baseline only)", desc: { agent_runtime: "generic" } },
];

for (const { label, desc } of combos) {
  let topo: Record<string, unknown> | undefined;
  try {
    const merged = composeProjectTechProfile(desc as never);
    topo = merged.defaults?.["arch.agent-topology"] as Record<string, unknown> | undefined;
  } catch (err) {
    fail(`${label}: composition threw — ${(err as Error).message}`);
    continue;
  }
  const depth = topo?.max_delegation_depth;
  const unit = topo?.delegation_depth_unit;
  if (typeof depth !== "number") {
    fail(`${label}: no max_delegation_depth resolved (ADR-013 D3 — the bound must not depend on composition)`);
  } else if (depth !== 2) {
    fail(`${label}: max_delegation_depth is ${depth}; ADR-013 D2 sets 2. Raising it needs an ADR amendment, not a profile edit.`);
  } else if (typeof unit !== "string" || unit.length === 0) {
    fail(`${label}: cap resolved without delegation_depth_unit — a number with no unit is the ADR-013 root cause`);
  } else {
    ok(`${label}: cap 2, unit "${unit}"`);
  }
}

// The composition fragment must NOT reassert the value — one home only (D3/D6).
const multiFragment = readFileSync(
  join(REPO_ROOT, "specorigin", "profiles", "tech", "_fragments", "agentic-multi-agent", "profile.yaml"),
  "utf-8",
);
if (/^\s*max_delegation_depth\s*:/m.test(multiFragment)) {
  fail("agentic-multi-agent reasserts max_delegation_depth — the value has one home (agentic-tool-use), ADR-013 D3");
} else {
  ok("agentic-multi-agent does not reassert the cap (single home preserved)");
}

// 3. D4's mitigating control, stated in the conductor.
const orchestrator = readFileSync(
  join(REPO_ROOT, "specorigin", "orchestrator", "orchestrator.md"),
  "utf-8",
);
if (/consultation without the `agent` tool/.test(orchestrator)) {
  ok("conductor narrows grants on consultation dispatch (D4 — replace this assertion when D5 lands)");
} else {
  fail(
    "orchestrator.md no longer states that a consultation dispatch omits the `agent` tool. " +
      "If brokering (ADR-013 D5) landed, replace this assertion with a structural one; do not delete it.",
  );
}

// The skill that enforces the cap must name the unit it enforces against.
const topologySkill = join(REPO_ROOT, "specorigin", "skills", "arch", "agent-topology", "SKILL.md");
if (existsSync(topologySkill)) {
  const body = readFileSync(topologySkill, "utf-8");
  const namesUnit = /nested dispatch contexts from the conductor/.test(body);
  const keepsHardFail = /hard fail/i.test(body);
  if (namesUnit && keepsHardFail) {
    ok("arch/agent-topology names the depth unit and keeps the violation a hard fail");
  } else {
    fail(
      `arch/agent-topology: unit named=${namesUnit}, hard-fail retained=${keepsHardFail}. ` +
        "ADR-013 §Design-constraint 3 keeps depth violations non-downgradeable.",
    );
  }
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
