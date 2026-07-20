---
name: qa-test-cases
description: Author concrete test cases against the test plan and acceptance criteria; cover positive, alternative, exception, and negative paths.
metadata:
  canonical_name: qa/test-cases
  produces:
  - qa/test-cases/coverage.json
  - qa/test-cases/test-cases.json
  kind: capability
  exec: llm
  standalone: true
---
# `qa/test-cases`

## When to Use

Use this skill to author the project's `TestCases`: each test case is a concrete, executable scenario derived from acceptance criteria. Typical position: after `qa/acceptance-criteria` and `qa/test-plan`, before `qa/coverage-analysis`.

Do **not** use this skill to author code — even test code. The output is *test specifications* (what the test does + expected outcome); concrete code/BDD-feature-files are downstream tooling. Don't use it to score existing tests — that's `qa/coverage-analysis`.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.criteria_path` — `AcceptanceCriteria` from `qa/acceptance-criteria`.
- `parameters.test_plan_path` — `TestPlan` from `qa/test-plan`. Used to determine the appropriate level for each case.
- `parameters.interfaces_path` — `InterfaceContracts`. Contract test cases attach here.
- `parameters.test_strategy_path` (optional) — `dev/test-strategy`. Tooling per level informs whether a case is `automated` or `manual`.
- `parameters.scope[]` (optional) — filter to a subset of BUCs / criteria. Default: all.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: ISTQB CTFL §4 (Test analysis and design — equivalence partitioning, boundary value analysis, decision tables, state transition testing). Full catalog + supplementary references (Myers, *The Art of Software Testing*; exploratory-testing charters): `docs/methodology/qa-scope.md`.

Procedure:

1. **Map criteria to test levels.** Each acceptance criterion is testable at exactly one primary level + zero or more secondary levels:
   - GWT criteria with single component scope → unit + integration.
   - GWT criteria spanning multiple components → integration.
   - Rule-table criteria (authorization, role-based) → integration or system.
   - Stateful sequence criteria → system or acceptance.
   - Non-functional criteria (perf/security) → non-functional level.
2. **For each criterion**, derive 1–N test cases applying the appropriate technique:
   - **Equivalence partitioning** for input domains: one test per equivalence class.
   - **Boundary value analysis** for ranges: tests at min, min-1, min, max, max+1.
   - **Decision-table** for rule-table criteria: one test per row of the table.
   - **State transition** for sequence criteria: one test per valid transition + one per invalid transition.
3. **For each test case:**
   - `id` — `TC-<NNNN>`.
   - `criterion_id` — back-reference.
   - `level` — `unit | integration | contract | system | acceptance | non-functional`.
   - `name` — short imperative phrase ("Refuses receive correction after 24-hour window").
   - `preconditions[]` — required state for the test to run.
   - `steps[]` — ordered actions.
   - `expected[]` — assertions on observable state after steps execute.
   - `data_refs[]` — references to test-data fixtures (per `qa/test-data-strategy`).
   - `automated` — `true | false`. Default `true` unless the level + test-strategy combo doesn't support automation.
   - `priority` — inherits from criterion priority (strictest MoSCoW).
   - `tags[]` — `smoke | regression | security | performance | …` for selection by `qa/regression-set`.
4. **Negative-case discipline.** For every interface error code in scope, at least one test case verifies the error response shape and side-effects (or non-effects).
5. **Anti-padding guard.** Don't generate tests for adjacency. If a criterion has 5 equivalence classes, generate 5 tests, not 25 tests of pairwise combinations. Pairwise / combinatorial coverage is selectively applied where state actually combines.

**Dispatch mode hint:** *heavy* — high case count per BUC. Parallel replicas (one per criterion) pay off when criteria > 20.

## Outputs

| Output         | Path                                                              |
| -------------- | ----------------------------------------------------------------- |
| Test cases     | `<run-dir>/qa/test-cases/test-cases.json`                |
| Coverage map   | `<run-dir>/qa/test-cases/coverage.json` (criterion → cases) |
| Summary        | `<run-dir>/qa/test-cases/summary.md`                     |

`test-cases.json` shape: `{ run_id, generated_at, test_cases: [TestCase...] }`.

## Error Handling

- **Criteria or test plan missing** — fail.
- **Criterion has zero test cases** — fail (every criterion must derive ≥ 1 case).
- **Test case at a level not declared in the test plan** — fail.
- **Test case references unknown criterion** — fail.

## Definition of Done

1. Every acceptance criterion has ≥ 1 test case.
2. Every test case has level, preconditions, steps, expected populated.
3. Every interface error code in scope has at least one negative-case test.
4. Total test count is within `[0.5×, 5×]` of the criterion count (sanity guard against over-generation or under-coverage).
5. `summary.md` is ≤ 200 words; case counts by level + by tag.

## Standalone

Invoked without a plan: ask for the requirements or acceptance criteria to derive from (artifact path or pasted list), default the output root sensibly, and emit test cases directly. Coverage claims are advisory outside the envelope — no governance gate verifies them.
