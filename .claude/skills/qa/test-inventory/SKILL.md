---
name: qa-test-inventory
description: Brownfield inventory of the EXISTING test suite — what tests exist, what they actually assert, coverage character (unit/integration/e2e), and reliability signals. The qa mirror of tech-inventory; input for characterization targeting and regression selection.
metadata:
  canonical_name: qa/test-inventory
  reads_workspace: true
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - arch/project-map/project-map.json
  produces:
  - qa/test-inventory/test-inventory.json
  promotes_to: inventory
---
# `qa/test-inventory`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Brownfield opening companion: survey the existing tests the map located and record what is actually there — per suite: kind (unit/integration/e2e), what its assertions genuinely check (named asserts vs. smoke-only), fixtures/data dependencies, and reliability signals where CI history is available. Facts about the suite; specifying NEW tests is `qa/test-cases`/`characterization-tests`.

## Prerequisites

- `parameters.workspace_root`; `parameters.output_dir`; project map per declared consume.

## Skill Execution

1. Enumerate test surfaces from the map; classify each suite's kind and runner.
2. Sample assertions per suite: substantive vs. smoke; note untested mapped modules (the coverage-character gap list).
3. Reliability: skipped/quarantined tests, retry markers, CI flakiness signals where history is supplied.

## Outputs

| Artifact | Path |
|---|---|
| `TestInventory` (suites, assertion character, gap list, reliability) | `<run-dir>/qa/test-inventory/test-inventory.json` |

## Error Handling

No test surfaces in the map → an honest empty inventory with the gap list equal to the mapped modules — that IS the finding.

## Definition of Done

Every mapped test surface classified; assertion character sampled per suite; module gap list present.

## Standalone

Invoked without a plan: ask for the repo root, locate tests directly (reduced targeting noted), report.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
