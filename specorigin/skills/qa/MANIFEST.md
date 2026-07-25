# `qa/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `specorigin/scripts/build-manifest.ts`. The `qa/planner` reads this slice rather than the full cross-scope MANIFEST so its prompt-cache prefix stays compact and stable across consultations.

## `qa/` skills

| Skill                       | Description                                                                                                                                                                                                                                                                        | Status          |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `qa/acceptance-criteria`    | Derive testable acceptance criteria for each BUC using Given-When-Then or rule-table patterns.                                                                                                                                                                                     | v2              |
| `qa/characterization-tests` | Pin the existing behavior of untested brownfield code before any change — characterization-test specs targeted by hotspot risk, asserting what the code DOES (not what it should do). Prerequisite of refactoring and migration work.                                              | v1              |
| `qa/clarification-handler`  | Resolve outstanding QA-scope clarifications; update affected qa/ artifacts with traceability.                                                                                                                                                                                      | v2              |
| `qa/coverage-analysis`      | Analyze test-case coverage against requirements, BUCs, components, interfaces, fitness functions; surface gaps.                                                                                                                                                                    | v2              |
| `qa/emit-bdd-features`      | Emit Gherkin .feature files from qa/acceptance-criteria Given-When-Then patterns. Inline (templated transformation).                                                                                                                                                               | v4 (bridge)     |
| `qa/emit-fixtures`          | Emit test fixtures / factories / seed data from qa/test-data-strategy + data-model + access-control roles. Inline (templated emission).                                                                                                                                            | v4 (bridge)     |
| `qa/emit-regression-config` | Emit CI test-selection config (tags / globs / sharding hints / matrix) from qa/regression-set + qa/test-cases. Inline.                                                                                                                                                             | v4 (bridge)     |
| `qa/emit-tests`             | Emit executable test code (unit / integration / e2e / contract) from test-cases + acceptance-criteria + SUCs + emitted code. Subagent-delegated; brief.md is canonical, downstream subagent generates + iterates.                                                                  | v4 (bridge)     |
| `qa/eval-dataset`           | The evaluation cases themselves — nominal, edge, and adversarial slices with expected behaviour expressed as the eval design's metrics allow, plus provenance and representativeness notes per case.                                                                               | v5 (promptware) |
| `qa/eval-design`            | The evaluation strategy for a non-deterministic system — metric families, deterministic checks vs model-graded judges, sample size, pass thresholds with confidence, and variance handling. The counterpart to test-plan where pass/fail does not hold.                            | v5 (promptware) |
| `qa/governance-check`       | Final gate for the qa/ scope. Coverage thresholds, criterion completeness, regression-set health, configured policy gates from configs/qa/.                                                                                                                                        | v2              |
| `qa/perf-test-spec`         | Performance/load test specification — workload models, load profiles, SLO-derived pass/fail thresholds, and environment requirements from the quality-attribute scenarios. Specifies WHAT to measure and against which limits; emitting runnable load scripts is bridge territory. | v1              |
| `qa/regression-set`         | Select the regression test subset based on risk, change impact, and coverage criticality.                                                                                                                                                                                          | v2              |
| `qa/test-cases`             | Author concrete test cases against the test plan and acceptance criteria; cover positive, alternative, exception, and negative paths.                                                                                                                                              | v2              |
| `qa/test-data-strategy`     | Define test-data approach (fixtures, generation, masking, lifecycle) consistent with privacy and security policies.                                                                                                                                                                | v2              |
| `qa/test-inventory`         | Brownfield inventory of the EXISTING test suite — what tests exist, what they actually assert, coverage character (unit/integration/e2e), and reliability signals. The qa mirror of tech-inventory; input for characterization targeting and regression selection.                 | v1              |
| `qa/test-plan`              | Derive the project's test plan (scope, levels, entry/exit criteria, environment) from upstream requirements, components, and dev test-strategy.                                                                                                                                    | v2              |

## Applicability

Skills below are **aspect-gated** (ADR-012 D3): applicable only when the project's effective tech profile declares the named aspect with a value other than `none`. Every skill not listed here is universally applicable.

Do not emit an action for a gated skill whose aspect is unmet. When the user's goal implies one, surface that it was skipped and why — a silent omission reads as "nothing to do here".

- `agent_runtime` — `qa/eval-dataset`, `qa/eval-design`

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `<framework-root>/specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
