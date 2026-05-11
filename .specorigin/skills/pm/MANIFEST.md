# `pm/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `.specorigin/scripts/build-manifest.ts` for prompt-cache Tier 2 reuse (per [ADR-005](../../../docs/decisions/ADR-005-prompt-cache-strategy.md)). The `pm/planner` reads this slice rather than the full cross-scope MANIFEST so its Tier 2 cache prefix stays compact and stable across consultations.

## Planner

| Planner      | Description                                                                                                                                                                 | Status |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `pm/planner` | Stateless planner for the project-management scope. Emits ordered action lists composed of `pm/*` skill invocations. Consults all v1+v2 planners on cross-cutting triggers. | v3     |

## `pm/` skills

| Skill                      | Description                                                                                                                                               | Status |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `pm/charter`               | Author the project charter (purpose, scope, stakeholders, communication plan, high-level objectives).                                                     | v3     |
| `pm/clarification-handler` | Resolve outstanding PM-scope clarifications; update affected pm/ artifacts with traceability.                                                             | v3     |
| `pm/decision-log`          | Record project-management decisions (process changes, scope adjustments, vendor selections, escalation outcomes) with rationale and outcome traceability. | v3     |
| `pm/governance-check`      | Final gate for the pm/ scope. Charter completeness, RACI sanity, risk coverage, schedule viability, configured policy gates from configs/pm/.             | v3     |
| `pm/risk-register`         | Identify project risks (technical, schedule, security, compliance, organizational); assign mitigation strategies.                                         | v3     |
| `pm/schedule`              | Derive the project schedule (milestones, critical path, buffer allocation) from the dev PRP and risk register.                                            | v3     |
| `pm/stakeholder-map`       | Detailed stakeholder analysis — RACI assignments, power-interest grid, communication preferences.                                                         | v3     |
| `pm/status-report`         | Author status report template + cadence; produce a single status report when invoked with current state.                                                  | v3     |

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
