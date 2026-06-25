# `pm/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `.specorigin/scripts/build-manifest.ts`. The `pm/planner` reads this slice rather than the full cross-scope MANIFEST so its prompt-cache prefix stays compact and stable across consultations.

## Planner

| Planner      | Description                                                                                                                                                                 | Status |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `pm/planner` | Stateless planner for the project-management scope. Emits ordered action lists composed of `pm/*` skill invocations. Consults all v1+v2 planners on cross-cutting triggers. | v3     |

## `pm/` skills

| Skill                       | Description                                                                                                                                                                                                          | Status      |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `pm/charter`                | Author the project charter (purpose, scope, stakeholders, communication plan, high-level objectives).                                                                                                                | v3          |
| `pm/clarification-handler`  | Resolve outstanding PM-scope clarifications; update affected pm/ artifacts with traceability.                                                                                                                        | v3          |
| `pm/decision-log`           | Record project-management decisions (process changes, scope adjustments, vendor selections, escalation outcomes) with rationale and outcome traceability.                                                            | v3          |
| `pm/gate-policy`            | Author the governance envelope — the PM-owned gate policy (HITL pause points, acceptance gates, risk-threshold rules, decision authority) the meta-orchestrator enforces.                                            | v3.1        |
| `pm/governance-check`       | Final gate for the pm/ scope. Charter completeness, RACI sanity, risk coverage, schedule viability, configured policy gates from configs/pm/.                                                                        | v3          |
| `pm/render-charter`         | Render human-readable charter document (markdown) from pm/charter/charter.json. Inline (templated). Supersedes the markdown render previously emitted by pm/charter.                                                 | v4 (bridge) |
| `pm/render-gantt`           | Render Mermaid gantt chart (with milestones + dependencies + critical path) from pm/schedule. Inline.                                                                                                                | v4 (bridge) |
| `pm/render-risk-heatmap`    | Render 5×5 risk heatmap (likelihood × impact) + per-cell risk listing from pm/risk-register/register.json. Inline. Supersedes the heatmap.md previously emitted by pm/risk-register.                                 | v4 (bridge) |
| `pm/render-stakeholder-map` | Render power-interest grid + RACI matrix (markdown / Mermaid) from pm/stakeholder-map. Inline. Supersedes the power-interest.md previously emitted by pm/stakeholder-map.                                            | v4 (bridge) |
| `pm/render-status-report`   | Render human-readable status-report template + filled-in report (markdown) from pm/status-report/template.json + report.json. Inline. Supersedes the template.md / report.md previously emitted by pm/status-report. | v4 (bridge) |
| `pm/risk-register`          | Identify project risks (technical, schedule, security, compliance, organizational); assign mitigation strategies.                                                                                                    | v3          |
| `pm/schedule`               | Derive the project schedule (milestones, critical path, buffer allocation) from the dev PRP and risk register.                                                                                                       | v3          |
| `pm/stakeholder-map`        | Detailed stakeholder analysis — RACI assignments, power-interest grid, communication preferences.                                                                                                                    | v3          |
| `pm/status-report`          | Author status report template + cadence; produce a single status report when invoked with current state.                                                                                                             | v3          |

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
