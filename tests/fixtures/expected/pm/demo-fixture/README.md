# SimpleStock demo-fixture — pm/ expected outputs (ground truth)

Hand-authored reference for the v3 pm/ pipeline. Inputs: the demo-fixture sources + upstream re/ / arch/ / sec/ / dev/ / qa/ / ux/ ground truth.

## Layout

Files are organized in per-skill subdirectories matching SKILL.md output paths and the meta runtime's run output (e.g. `.specorigin/state/runs/<run-id>/pm/<skill>/<file>.json`).

## Files

| File                                                | Produced by                | Role                                                              |
| --------------------------------------------------- | -------------------------- | ----------------------------------------------------------------- |
| `charter/charter.json`                              | `pm/charter`               | Purpose, scope (in/out/future), 4 objectives, success criteria, communication plan. |
| `stakeholder-map/stakeholder-map.json`              | `pm/stakeholder-map`       | 7 stakeholders mapped on power-interest grid + concerns.          |
| `stakeholder-map/raci.json`                         | `pm/stakeholder-map`       | RACI matrix across 6 deliverables; 23 assignments.                |
| `risk-register/register.json`                       | `pm/risk-register`         | 8 risks across technical/compliance/schedule/security/organizational. |
| `schedule/schedule.json`                            | `pm/schedule`              | 10 milestones; critical path 50d + 5d buffer; go-live 2026-07-10. |
| `decision-log/decisions-delta.json`                 | `pm/decision-log`          | 4 PM-level decisions with rationale + alternatives + linked ADRs. |
| `status-report/template.json`                       | `pm/status-report`         | Weekly template; 6 sections; archive path declared.               |
| `governance-check/governance-report.json`           | `pm/governance-check`      | verdict `pass`; 7 policies pass; 0 block-failures.                |

## Tolerance

- **`charter.json`** — must declare purpose, scope (in + out), ≥ 3 objectives with measurement, communication plan, decision authority.
- **`stakeholder-map.json`** — count within [4, 12]; every must-priority stakeholder (sponsor, primary user persona, dev team, compliance reviewer) present.
- **`raci.json`** — every deliverable has exactly one A; every deliverable has ≥ 1 R.
- **`risk-register.json`** — count within ±3 of 8; every high-risk threat from sec/threat-model linked to a project risk.
- **`schedule.json`** — critical path includes WU-0004 (AuthGateway); buffer ≥ 5% of total; go-live date present.
- **`decision-log.json`** — every entry has rationale + decided_by; ≥ 1 entry references an ADR.
- **`status-report.json`** — must declare cadence + audience + delivery channel + ≥ 4 sections.
- **`governance-report.json`** — verdict `pass`; zero `block_failures`.

Drift > tolerance signals a regression in pm/* skills or in the pm/planner's cross-cutting consultation pattern.
