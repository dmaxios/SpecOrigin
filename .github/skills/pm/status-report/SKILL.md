---
name: pm-status-report
description: Author status report template + cadence; produce a single status report when invoked with current state.
metadata:
  canonical_name: pm/status-report
  produces:
  - pm/status-report/report.json
  - pm/status-report/template.json
  promotes_to: status
  kind: capability
  exec: llm
---
# `pm/status-report`

## When to Use

Use this skill at project bootstrap (`scope: template`) to author the status report template + cadence, then on each reporting cadence (`scope: report`) to produce the actual status report from current run state. Templates are stable; reports are produced repeatedly against the same template.

Do **not** use this skill for stand-alone executive summaries (those have different audience + length conventions) or for retrospectives (different artifact, different cadence).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.scope` — `template | report`.
- `parameters.charter_path` — `ProjectCharter`.
- `parameters.stakeholder_map_path` — for audience targeting.
- `parameters.delivery_style` (optional) — `classical | agile | hybrid`. Default `hybrid`. Sourced from `<framework-root>/specorigin/configs/project.yaml` via the orchestrator's resolution summary. Drives the emit-shape per the Delivery-style sensitivity subsection below.

For `scope: report`:
- `parameters.schedule_path` — `pm/schedule.json` (milestones to report against).
- `parameters.risk_register_path` — `pm/risk-register.json` (risk status changes since last report).
- `parameters.decision_log_path` — `pm/decision-log.json` (new decisions in the period).
- `parameters.period_start` + `parameters.period_end` — date bounds for this report.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: IPMA ICB 4.0 §4.10 (Plan and control) + §4.14 (Resources). Full catalog + supplementary references (PRINCE2 highlight-report template; traffic-light reporting R/A/G; "what we said we'd do, what we did, what's next" structure): `docs/methodology/pm-scope.md`.

### Template mode

Author the project's status-report template:

1. **Header** — project name, period, prepared-by, distribution list.
2. **Overall status** — `Green | Amber | Red` with one-paragraph rationale.
3. **Progress against milestones** — table: milestone × status × due date × notes.
4. **Key accomplishments** — bullets, period-bounded, observable outcomes.
5. **Upcoming work** — bullets, next-period focus.
6. **Risks and issues** — top N items with status changes, mitigation progress, escalations needed.
7. **Decisions** — new decisions in the period (link to `pm/decision-log` entries).
8. **Action items** — open items needing attention; owner + due date.
9. **Metrics** (optional) — quantified progress (burn-down, fitness-function status, defect counts).
10. **Appendix** — links to detailed artifacts.

For each section, declare: `audience` (executives / steering / team), `level_of_detail` (executive-summary / standard / full), `data_source` (which upstream artifact populates this section).

Cadence per stakeholder is derived from `pm/stakeholder-map.communication_preferences`:

- Executive sponsors typically receive monthly executive-summary reports.
- Steering committees typically receive biweekly standard reports.
- Team-level audiences typically use weekly standups + dashboards rather than a written report.

### Report mode

Produce a concrete status report against the template:

1. Pull data from the linked artifacts within `[period_start, period_end]`.
2. Compute milestone status per the schedule:
   - `on-track` — within buffer.
   - `at-risk` — slipping but recoverable.
   - `slipped` — past target with no acceptable recovery in current buffer.
3. Compute overall traffic-light status:
   - `Red` — any `slipped` milestone OR any `critical` risk realized OR any block-severity governance check failed.
   - `Amber` — any `at-risk` milestone OR any `high` risk newly realized.
   - `Green` — otherwise.
4. Emit `report.json` as the canonical machine-readable form. The human-readable markdown render is produced downstream by `pm/render-status-report`; this spec skill does not emit `report.md`.
5. Include forward-looking sections (upcoming work, action items) — backward-looking-only reports lose value.

### Delivery-style sensitivity

The methodology body underwriting this skill is **IPMA ICB 4.0 §4.10 (Plan and control) + §4.14 (Resources) regardless of `delivery_style`** (see `docs/methodology/pm-scope.md`). `parameters.delivery_style` adjusts only the *artifact-template overlay* — report shape, metric set, and reporting cadence — by selecting from the per-style template references catalogued in `docs/methodology/pm-scope.md#delivery-style-overlay`. The ten template sections are populated for every style; specific section content shifts:

| Section | `classical` (PRINCE2 Highlight Report + EVM templates) | `agile` (Sprint review / SAFe PI report templates) | `hybrid` (default) |
| ------- | ------------------------------------- | ----------------------------------------- | ------------------- |
| Overall status | R/A/G against baseline (CPI/SPI variance) | R/A/G against current sprint goal + release goal | R/A/G against phase milestone + sprint goal |
| Progress vs. milestones | Milestone variance vs. baseline; EVM (PV, EV, AC, CPI, SPI) | Sprint goal completion %; release-burndown; velocity trend | Phase milestone variance + current sprint summary |
| Accomplishments | Stage-completion deliverables | Completed stories / accepted increments | Both |
| Upcoming work | Next stage's planned deliverables | Next sprint's goal + top backlog items | Next phase milestone + next sprint |
| Risks/issues | Risk-register-driven; CAB escalation triggers | Sprint blockers + impediment log + risk register | Both |
| Decisions | Stage-gate decisions + change-control board outcomes | Sprint retro outcomes + steering decisions | Both |
| Action items | Stage-bound items with owners + due dates | Sprint backlog items + impediments | Both |
| Metrics | EVM (CPI, SPI), milestone variance, defect-density vs. baseline | Velocity, burndown/burnup, sprint goal achievement, cycle time | EVM at phase boundary + sprint metrics within |
| Appendix | Detailed artifacts: PID, baseline plan, change log | Sprint backlog snapshot, release plan, retro notes | Both |

For `template` mode, `delivery_style` records which section variants the project will use; reports thereafter must conform to the template's chosen variants.

**Dispatch mode hint:** *light*. Structured composition.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Template (template mode) | `<run-dir>/pm/status-report/template.json`         |
| Report (report mode)     | `<run-dir>/pm/status-report/report.json`           |
| Summary                  | `<run-dir>/pm/status-report/summary.md`            |

The JSON forms are canonical. The human-readable markdown (`template.md` / `report.md`) is produced by the bridge skill [`pm/render-status-report`](../../../../specorigin/skills/pm/render-status-report/SKILL.md) downstream — this spec skill emits only the structured artifacts.

## Error Handling

- **Charter missing** — fail.
- **Report mode without schedule + risk + decision artifacts** — fail.
- **`period_end < period_start`** — fail.
- **Report mode but no events in the period** — emit a "no significant change" report; don't fail.

## Definition of Done

1. (Template mode) All ten sections defined with audience + detail-level + data-source.
2. (Report mode) Overall status computed with traffic-light rationale; all milestones evaluated; top 5 risks surfaced.
3. Forward-looking sections (upcoming work, action items) populated.
4. Canonical JSON emitted (template.json / report.json); markdown render delegated to `pm/render-status-report`.
5. `summary.md` is ≤ 200 words.
