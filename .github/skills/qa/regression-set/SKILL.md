---
name: qa-regression-set
description: Select the regression test subset based on risk, change impact, and coverage criticality.
metadata:
  canonical_name: qa/regression-set
  produces:
  - qa/regression-set/regression-set.json
  - qa/regression-set/selection.md
  promotes_to: regression
  kind: capability
  exec: llm
---
# `qa/regression-set`

## When to Use

Use this skill to select the `RegressionSet`: the subset of test cases that runs on every change as the safety net. Typical positions:

- After `qa/test-cases` and `qa/coverage-analysis` to author the initial regression set.
- After significant architecture or scope changes to re-baseline the regression set.
- Diagnostic standalone: "is our current regression set still appropriate?"

Do **not** use this skill to select smoke / sanity tests for individual PRs (that's a more dynamic per-change concern). The regression set is the *project's* baseline safety net.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.test_cases_path` — `TestCases` from `qa/test-cases`.
- `parameters.coverage_path` — `Coverage` report from `qa/coverage-analysis`.
- `parameters.fitness_specs_path` — `FitnessSpecs`. `block`-severity fitness checks always belong in regression.
- `parameters.threat_model_path` (optional) — `sec/threat-model.json`. High-risk threats with mitigations get regression coverage.
- `parameters.target_runtime` (optional) — `≤ 10min | ≤ 30min | ≤ 60min`. Default `≤ 30min`. The wall-time budget for the regression set's automated portion.
- `parameters.tech_profile_effective_path` (optional) — when the profile declares `agent_runtime`, `qa.regression-set` requires a variance budget: a regression is a **threshold breach across the declared sample**, never a single red result. A one-run failure is a candidate, not a regression.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: ISTQB CTFL §5 (Managing the test activities — regression testing, risk-based selection). Full catalog + supplementary references (risk-based testing patterns; time-budget-constrained selection): `docs/methodology/qa-scope.md`.

Procedure:

1. **Mandatory inclusion (always in regression):**
   - Every test case for a `must`-priority criterion that exercises a primary BUC flow.
   - Every test case for a `block`-severity fitness function.
   - Every test case for a high-risk threat from the threat model (when present).
   - Every contract-level test (these catch the hardest-to-debug breakages).
2. **Conditional inclusion (in regression by risk score):**
   - Risk score per test case = `f(criterion priority, BUC priority, threat-coverage, change-frequency-of-source)`. Default weights: 0.4 / 0.3 / 0.2 / 0.1.
   - Top-N by risk score, where N is constrained by the runtime budget.
3. **Excluded by default:**
   - Manual / exploratory tests (separate cadence).
   - Performance / soak tests beyond the smoke-perf level (those run on a dedicated cadence, not per-change).
   - Highly redundant tests where another test in the set already covers the same surface (deduplication).
4. **Runtime budget enforcement:**
   - Estimate per-case runtime from test level and tooling (rough defaults: unit 0.1s, integration 5s, contract 2s, system 30s, non-functional 60s+).
   - If the mandatory set exceeds the target_runtime, surface as `clarifications_needed[]`: either widen the budget or split the regression set (smoke-regression + nightly-regression).
5. **Regression-set health checks:**
   - Coverage of the regression set (computed against `qa/coverage-analysis`'s views) is reported.
   - Top gaps (criteria not covered by *any* regression test) are surfaced.

**Dispatch mode hint:** *light*. Selection is deterministic given the score function.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Regression set   | `<run-dir>/qa/regression-set/regression-set.json`        |
| Selection report | `<run-dir>/qa/regression-set/selection.md`               |
| Summary          | `<run-dir>/qa/regression-set/summary.md`                 |

`regression-set.json` shape: `{ run_id, generated_at, target_runtime, included: [{ test_case_id, reason: "mandatory|risk-score|coverage-gap-fill", risk_score? }], excluded_with_reason: [...], estimated_runtime, regression_coverage: { ... } }`.

## Error Handling

- **Test cases or coverage missing** — fail.
- **Mandatory set exceeds target_runtime** — emit selection with clarification surfaced; set status to `partial_with_clarifications`.
- **Empty test-case set** — emit empty regression set with note; don't fail.

## Definition of Done

1. Every mandatory inclusion criterion's tests are in the regression set.
2. Every test case has a `reason` for inclusion (or a `reason` for exclusion in the excluded list).
3. Estimated runtime is computed and compared to the budget.
4. Regression coverage report shows which criteria the regression set covers and which gaps remain.
5. `summary.md` is ≤ 200 words; lists set size + estimated runtime + top gaps.
