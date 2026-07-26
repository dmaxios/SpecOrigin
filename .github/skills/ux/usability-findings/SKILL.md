---
name: ux-usability-findings
description: Synthesize raw usability-test session records into prioritized findings — per-task success/failure patterns, severity-rated issues with evidence, and recommendations mapped to affected journeys. The analysis half of usability testing; planning the sessions is usability-test-plan.
metadata:
  canonical_name: ux/usability-findings
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - ux/usability-test-plan/test-plan.json
  - ux/usability-test-plan/tasks.json
  produces:
  - ux/usability-findings/findings.json
  promotes_to: usability
---
# `ux/usability-findings`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

After usability sessions have run: synthesize the operator-supplied session records against the test plan's tasks and success criteria — per-task completion patterns, observed issues with severity (cosmetic/minor/major/catastrophic) and verbatim evidence, and recommendations mapped to journey steps. Expert evaluation *without* users is `ux/heuristic-evaluation`; this skill requires real session data. Findings feed the clarification/replan loop when a BUC's primary flow needs revision.

## Prerequisites

- `parameters.output_dir`; test plan + tasks per declared consumes.
- `parameters.session_records[]` — the operator's raw session data (notes, recordings described, metrics).
- Optional: `parameters.journey_map_path` (findings mapped to journey steps).

## Skill Execution

1. Per task: completion rate, time/error patterns, verdict against the plan's success criteria — computed from records, never estimated.
2. Issue synthesis across sessions: cluster observations, rate severity with justification, attach verbatim evidence per issue.
3. Rank findings; per finding a recommendation and the affected journey step where mappable; explicit list of tasks with insufficient data.

## Outputs

| Artifact | Path |
|---|---|
| `UsabilityFindings` (per-task results, severity-rated issues, evidence, recommendations) | `<run-dir>/ux/usability-findings/findings.json` |

## Error Handling

No session records supplied → structured error; findings without session evidence are opinions (that is heuristic-evaluation's lane). Severity always justified, never defaulted; too-few-sessions caveat recorded when n is small.

## Definition of Done

Every planned task has a verdict or an insufficient-data entry; every issue carries severity + verbatim evidence; recommendations present for major and above.

## Standalone

Invoked without a plan: ask for the session records and what was tested, synthesize directly; advisory findings note the missing plan baseline.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
