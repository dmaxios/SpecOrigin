---
name: qa-perf-test-spec
description: Performance/load test specification — workload models, load profiles, SLO-derived pass/fail thresholds, and environment requirements from the quality-attribute scenarios. Specifies WHAT to measure and against which limits; emitting runnable load scripts is bridge territory.
metadata:
  canonical_name: qa/perf-test-spec
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - arch/quality-attributes/quality.json
  produces:
  - qa/perf-test-spec/perf-test-spec.json
  promotes_to: perf
---
# `qa/perf-test-spec`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

When quality-attribute scenarios carry performance/scalability/capacity requirements: derive a testable specification — workload models (user classes, arrival rates, data volumes), load profiles (baseline, peak, soak, spike), pass/fail thresholds traced to each scenario's response measure, and environment requirements. Functional test design stays `qa/test-cases`; this is the non-functional load lens.

## Prerequisites

- `parameters.output_dir`; quality-attribute scenarios per declared consume.
- Optional: `parameters.deployment_path` (`arch/deployment-architecture/deployment.json` — target topology grounds environment requirements), `parameters.test_data_path` (`qa/test-data-strategy/strategy.json` — volume data sourcing).

## Skill Execution

1. Extract performance-class scenarios from the quality set; per scenario: workload model, load profile(s) that exercise it, threshold derived from its response measure — never invented.
2. Environment spec: topology assumptions, data-volume prerequisites, isolation needs; flag every gap between required and known environment.
3. Coverage check: each performance scenario covered by at least one profile, or listed uncovered with reason.

## Outputs

| Artifact | Path |
|---|---|
| `PerfTestSpec` (workload models, profiles, thresholds, environment, coverage) | `<run-dir>/qa/perf-test-spec/perf-test-spec.json` |

## Error Handling

No performance-class scenarios in the quality set → explicit negative finding naming the scenarios examined; thresholds without a scenario trace are refused, not defaulted.

## Definition of Done

Every performance scenario mapped to profile(s) + threshold or listed uncovered; every threshold traces to a response measure; environment gaps flagged.

## Standalone

Invoked without a plan: elicit the performance requirements interactively (expected load, response targets, growth), specify against those; advisory thresholds clearly marked as elicited, not derived.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
