---
name: ux/usability-findings
description: Synthesize raw usability-test session records into prioritized findings — per-task success/failure patterns, severity-rated issues with evidence, and recommendations mapped to affected journeys. The analysis half of usability testing; planning the sessions is usability-test-plan.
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

<!-- include: path-discipline.md -->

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

<!-- include: standalone-substitution.md -->
