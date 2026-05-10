---
name: pm/governance-check
description: Final gate for the pm/ scope. Charter completeness, RACI sanity, risk coverage, schedule viability, configured policy gates from configs/pm/.
---

# `pm/governance-check`

## When to Use

Use this skill as the **final action** of a `pm/` plan, before PM artifacts are promoted from `spor/runs/<run-id>/pm/` to `spor/artifacts/pm/`. Produces pass/fail verdict and a project-management governance report.

This is a **gate**, not a fix-it pass. If governance fails, the planner re-invokes earlier `pm/*` skills or surfaces clarifications.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.charter_path` — from `pm/charter`.
- `parameters.stakeholder_map_path` — from `pm/stakeholder-map`.
- `parameters.risk_register_path` — from `pm/risk-register`.
- `parameters.schedule_path` — from `pm/schedule`.
- `parameters.decision_log_path` — from `pm/decision-log`.
- `parameters.status_report_template_path` — from `pm/status-report` (template mode).
- `parameters.policy_path` (optional) — `configs/pm/governance.yaml`. v3 default policies (below) used otherwise.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated `spor/artifacts/` / `spor/runs/` paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

## Skill Execution

**Methodology** — primary: IPMA ICB 4.0 §5.5 (Governance, structures and processes). Full catalog: `docs/methodology/pm-scope.md`. Execution is **script-first**: every check is a deterministic predicate.

### v3 default policies

| Policy id              | Severity | Check                                                                                                |
| ---------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `GP-CHARTER-COMPLETE`  | block    | Charter has all 10 required sections populated; out-of-scope list non-empty.                         |
| `GP-RACI-SANITY`       | block    | Every charter deliverable has exactly one Accountable in the RACI matrix.                            |
| `GP-RISK-OWNERSHIP`    | block    | Every risk has an owner who is in the stakeholder map.                                               |
| `GP-RISK-CATEGORIES`   | block    | All risk categories have at least one risk identified or an explicit "no risks identified" rationale. |
| `GP-RISK-APPETITE`     | block    | No `critical`-priority risk has strategy `accept` when risk_appetite is `low`.                       |
| `GP-SCHEDULE-VIABLE`   | block    | Critical-path completion fits within charter target date + buffer; no milestone-dependency cycles.   |
| `GP-MILESTONE-OWNERS`  | block    | Every milestone has an owner from the stakeholder map.                                               |
| `GP-DECISION-AUTHORITY`| block    | Charter declares decision-authority structure.                                                       |
| `GP-STATUS-CADENCE`    | block    | Status-report template covers the audience set (every distinct stakeholder cadence preference).      |
| `GP-OBJECTIVES-MEASURABLE` | warn  | ≥ 80% of charter objectives are measurable (have explicit metric + threshold).                       |
| `GP-FOLLOWUP-AGE`      | warn     | No decision-log entry has follow-ups stale > 30 days unaddressed.                                   |

### Verdict

- **`pass`** — all `block`-severity policies pass.
- **`fail`** — any `block`-severity policy fails. Promotion refused.

**Dispatch mode hint:** *light*. Structural checks.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Governance report  | `spor/runs/<run-id>/pm/governance-check/governance-report.json`  |
| Summary            | `spor/runs/<run-id>/pm/governance-check/summary.md`              |

## Error Handling

- **Required input missing** — fail with `{ error: "missing_input", policy }`.
- **Inputs from inconsistent run ids** — fail.
- **Policy file invalid** — fail.

## Definition of Done

1. Every active policy evaluated.
2. Verdict reflects union of `block`-severity results.
3. `governance-report.json` validates against the (v3+) `PmGovernanceReport` schema.
4. `summary.md` is ≤ 200 words; verdict on first line; failed policies enumerated.
