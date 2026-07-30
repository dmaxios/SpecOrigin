---
name: qa/characterization-tests
description: Pin the existing behavior of untested brownfield code before any change — characterization-test specs targeted by hotspot risk, asserting what the code DOES (not what it should do). Prerequisite of refactoring and migration work.
reads_workspace: true
kind: capability
exec: llm
standalone: true
consumes:
  - arch/change-hotspots/hotspots.json
produces:
  - qa/characterization-tests/characterization-suite.json
promotes_to: characterization
---
# `qa/characterization-tests`

<!-- include: path-discipline.md -->

## When to Use

Before refactoring or migrating code that lacks tests: specify characterization tests that pin **observed behavior** — including behavior that looks wrong (pin it, flag it, change it later deliberately). Targets are chosen by risk: hotspots first. This specifies the suite; emission follows the qa emit path. Testing *intended* behavior is `qa/test-cases`.

## Prerequisites

- `parameters.output_dir`; `parameters.workspace_root`.
- `parameters.hotspots_path` (declared consume — target selection); optional `parameters.targets[]` override.

## Skill Execution

1. Rank candidate units from hotspots ∩ untested surfaces; state the coverage goal per unit (seams, not exhaustiveness).
2. Per unit: enumerate observable behaviors to pin (outputs, side effects, error shapes) with concrete probe inputs; mark suspected-defective behaviors `pin-and-flag`, never silently correct.
3. Emit the suite spec: per-test target, probe, expected-as-observed, and the flag list for JUDGE review.

## Outputs

| Artifact | Path |
|---|---|
| `CharacterizationSuite` (targets, probes, pinned expectations, flag list) | `<run-dir>/qa/characterization-tests/characterization-suite.json` |

## Error Handling

No hotspots and no explicit targets → structured error (characterizing everything is not a plan). Unobservable units recorded as `needs-seam` with the blocking dependency.

## Definition of Done

Every selected unit has pinned behaviors with probes; every suspicious behavior flagged not corrected; needs-seam list explicit.

## Standalone

Invoked without a plan: ask which code to pin (paths or pasted), derive probes interactively, emit the spec directly.

<!-- include: standalone-substitution.md -->
