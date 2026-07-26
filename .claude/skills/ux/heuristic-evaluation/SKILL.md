---
name: ux-heuristic-evaluation
description: Expert evaluation of an EXISTING UI — Nielsen heuristics + WCAG quick-scan, findings with severity, evidence, and affected journeys. The ux companion of the brownfield opening; no users required (that is usability-test-plan).
metadata:
  canonical_name: ux/heuristic-evaluation
  kind: capability
  exec: llm
  standalone: true
  consumes: []
  produces:
  - ux/heuristic-evaluation/findings.json
  promotes_to: evaluation
---
# `ux/heuristic-evaluation`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Brownfield ux mirror: evaluate an interface that already exists — screens, flows, or a running app the operator walks through — against Nielsen's heuristics plus a WCAG quick-scan. Produces expert findings (severity, evidence, affected journey) without user testing; testing *with users* is `ux/usability-test-plan`. Slots into the brownfield opening alongside `arch/architecture-recovery`.

## Prerequisites

- `parameters.output_dir`.
- `parameters.ui_evidence[]` — screenshots, screen recordings described, page URLs the operator supplies, or the workspace's UI code surfaces (via project map).
- Optional: `parameters.journey_map_path` (findings mapped to journeys), `parameters.persona_path`.

## Skill Execution

1. Per screen/flow in evidence: evaluate against the ten heuristics; record violations with severity (cosmetic/minor/major/catastrophic), concrete evidence, and affected journey step where mappable.
2. WCAG quick-scan on the same evidence (contrast, labels, focus order, alt coverage) — flagged as quick-scan, not audit; full audit remains `accessibility-spec` + `emit-a11y-test-config` territory.
3. Rank findings; group per heuristic and per screen; explicit "not evaluable from supplied evidence" list.

## Outputs

| Artifact | Path |
|---|---|
| `HeuristicFindings` (per-screen findings, severity, evidence, journey mapping, quick-scan) | `<run-dir>/ux/heuristic-evaluation/findings.json` |
| Evaluation report (rendered) | `<run-dir>/ux/heuristic-evaluation/report.md` |

## Error Handling

No evidence supplied → structured error; heuristic findings without evidence are opinions. Severity always justified, never defaulted.

## Definition of Done

Every supplied screen evaluated against all ten heuristics or listed not-evaluable; every finding carries severity + evidence; quick-scan clearly labeled as such.

## Standalone

Invoked without a plan: ask what UI evidence the user can supply (screenshots/URLs/description), evaluate directly, report; advisory outside the envelope.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
