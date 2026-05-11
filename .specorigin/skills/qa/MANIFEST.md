# `qa/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `.specorigin/scripts/build-manifest.ts` for prompt-cache Tier 2 reuse (per [ADR-005](../../../docs/decisions/ADR-005-prompt-cache-strategy.md)). The `qa/planner` reads this slice rather than the full cross-scope MANIFEST so its Tier 2 cache prefix stays compact and stable across consultations.

## Planner

| Planner      | Description                                                                                                                                                                                                         | Status |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `qa/planner` | Stateless planner for the quality-assurance scope. Emits ordered action lists composed of `qa/*` skill invocations. Consults `dev/planner` for implementation surface and `sec/planner` for security-test triggers. | v2     |

## `qa/` skills

| Skill                      | Description                                                                                                                                                                                                                            | Status      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `qa/acceptance-criteria`   | Derive testable acceptance criteria for each BUC using Given-When-Then or rule-table patterns.                                                                                                                                         | v2          |
| `qa/clarification-handler` | Resolve outstanding QA-scope clarifications; update affected qa/ artifacts with traceability.                                                                                                                                          | v2          |
| `qa/coverage-analysis`     | Analyze test-case coverage against requirements, BUCs, components, interfaces, fitness functions; surface gaps.                                                                                                                        | v2          |
| `qa/emit-bdd-features`     | Emit Gherkin .feature files from qa/acceptance-criteria Given-When-Then patterns. Inline (templated transformation).                                                                                                                   | v4 (bridge) |
| `qa/emit-fixtures`         | Emit test fixtures / factories / seed data from qa/test-data-strategy + data-model + access-control roles. Inline (templated emission).                                                                                                | v4 (bridge) |
| `qa/emit-tests`            | Emit executable test code (unit / integration / e2e / contract) from test-cases + acceptance-criteria + SUCs + emitted code. Subagent-delegated per ADR-006 Option B; brief.md is canonical, downstream subagent generates + iterates. | v4 (bridge) |
| `qa/governance-check`      | Final gate for the qa/ scope. Coverage thresholds, criterion completeness, regression-set health, configured policy gates from configs/qa/.                                                                                            | v2          |
| `qa/regression-set`        | Select the regression test subset based on risk, change impact, and coverage criticality.                                                                                                                                              | v2          |
| `qa/test-cases`            | Author concrete test cases against the test plan and acceptance criteria; cover positive, alternative, exception, and negative paths.                                                                                                  | v2          |
| `qa/test-data-strategy`    | Define test-data approach (fixtures, generation, masking, lifecycle) consistent with privacy and security policies.                                                                                                                    | v2          |
| `qa/test-plan`             | Derive the project's test plan (scope, levels, entry/exit criteria, environment) from upstream requirements, components, and dev test-strategy.                                                                                        | v2          |

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
