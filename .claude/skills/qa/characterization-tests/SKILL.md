---
name: qa-characterization-tests
description: Pin the existing behavior of untested brownfield code before any change — characterization-test specs targeted by hotspot risk, asserting what the code DOES (not what it should do). Prerequisite of refactoring and migration work.
metadata:
  canonical_name: qa/characterization-tests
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

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
