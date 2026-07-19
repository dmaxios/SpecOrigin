---
name: qa-governance-check
description: Final gate for the qa/ scope. Coverage thresholds, criterion completeness, regression-set health, configured policy gates from configs/qa/.
metadata:
  canonical_name: qa/governance-check
  produces:
  - qa/governance-check/governance-report.json
  kind: capability
  exec: llm
---
# `qa/governance-check`

## When to Use

Use this skill as the **final action** of a `qa/` plan, before test artifacts are promoted from `<run-dir>/qa/` to `<artifacts-dir>/qa/`. Produces pass/fail verdict and a quality-stage governance report.

This is a **gate**, not a fix-it pass. If governance fails, the planner re-invokes earlier `qa/*` skills or surfaces clarifications.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.test_plan_path` — from `qa/test-plan`.
- `parameters.criteria_path` — from `qa/acceptance-criteria`.
- `parameters.test_cases_path` — from `qa/test-cases`.
- `parameters.coverage_path` — from `qa/coverage-analysis`.
- `parameters.test_data_strategy_path` — from `qa/test-data-strategy`.
- `parameters.regression_set_path` — from `qa/regression-set`.
- `parameters.policy_path` (optional) — `configs/qa/governance.yaml`. v2 default policies (below) used otherwise.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: ISTQB CTFL §5 (test monitoring and control; entry/exit criteria). Full catalog: `docs/methodology/qa-scope.md`. Execution is **script-first**: every check is a deterministic predicate.

### v2 default policies

| Policy id              | Severity | Check                                                                                               |
| ---------------------- | -------- | --------------------------------------------------------------------------------------------------- |
| `GQ-PLAN-COMPLETE`     | block    | Test plan declares scope, levels, entry + exit criteria for every level, environments populated.    |
| `GQ-CRITERIA-COVERAGE` | block    | Every BUC primary flow has ≥ 1 acceptance criterion; every alt flow has ≥ 1.                       |
| `GQ-CASES-COVERAGE`    | block    | Every acceptance criterion has ≥ 1 test case.                                                       |
| `GQ-NEGATIVE-CASES`    | block    | Every interface error code in scope has ≥ 1 negative-case test.                                     |
| `GQ-FITNESS-COVERAGE`  | block    | Every `block`-severity fitness function with `measurement_method: automated-test` has ≥ 1 test case. |
| `GQ-COVERAGE-FLOOR`    | block    | `coverage.overall_score ≥ 0.70`.                                                                    |
| `GQ-DATA-STRATEGY`     | block    | Test-data strategy covers every entity in `arch/data-model.json`; sensitive entities have masking.   |
| `GQ-REGRESSION-VIABLE` | block    | Regression set's estimated runtime ≤ declared target_runtime; mandatory inclusions present.          |
| `GQ-NO-PADDING`        | warn     | Test count is within `[0.5×, 5×]` of acceptance-criterion count (catches under-coverage and over-generation). |
| `GQ-AUTOMATION-RATIO`  | warn     | ≥ 70% of test cases have `automated: true` (manual-heavy suites are operational risk).               |
| `GQ-BRIEF-CAP`         | block    | Every `qa/emit-*` brief from a `delegation: subagent` skill carries `max_iterations` in its frontmatter, matching the producing skill's declared cap and ≤ the schema hard cap (20). |

### Verdict

- **`pass`** — all `block`-severity policies pass.
- **`fail`** — any `block`-severity policy fails. Promotion refused.

**Dispatch mode hint:** *light*. Pure structural checks.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Governance report  | `<run-dir>/qa/governance-check/governance-report.json`  |
| Summary            | `<run-dir>/qa/governance-check/summary.md`              |

## Error Handling

- **Required input missing** — fail with `{ error: "missing_input", policy }`.
- **Inputs from inconsistent run ids** — fail.
- **Policy file invalid** — fail.

## Definition of Done

1. Every active policy evaluated; report enumerates each with a result.
2. Verdict reflects union of `block`-severity results.
3. `governance-report.json` validates against the (v2+) `QaGovernanceReport` schema.
4. `summary.md` is ≤ 200 words; verdict on first line; failed policies enumerated.
