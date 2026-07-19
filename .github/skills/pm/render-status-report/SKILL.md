---
name: pm-render-status-report
description: Render human-readable status-report template + filled-in report (markdown) from pm/status-report/template.json + report.json. Inline. Supersedes the template.md / report.md previously emitted by pm/status-report.
metadata:
  canonical_name: pm/render-status-report
  layer: bridge
  consumes:
  - pm/status-report/template.json
  - pm/status-report/report.json
  - pm/schedule/schedule.json
  - pm/risk-register/register.json
  produces:
  - pm/render-status-report/brief.md
  - pm/render-status-report/manifest.json
  - pm/render-status-report/report.md
  - pm/render-status-report/template.md
  kind: capability
  exec: llm
---
# `pm/render-status-report`

## When to Use

Use this skill to render the **human-readable status-report artifacts** — the template (audience-facing structure) and/or the filled-in report (period-specific content) — from `template.json` and/or `report.json`. Inline (no subagent).

This skill replaces the `template.md` + `report.md` previously emitted by `pm/status-report` itself. The spec skill now emits only the JSON forms + `summary.md`; this bridge skill owns the distributable markdown.

Position: after `pm/status-report` (one or both modes). When only `template.json` exists, render template only. When `report.json` exists, render both (the report references the template by id).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source template** — `template.json` (section definitions; audience / level-of-detail / data-source per section)
2. **Source report (optional)** — `report.json` (period-bounded data populating the template's sections; overall traffic-light, milestone status, risk deltas, decisions, action items)
3. **Source schedule + risk register** — `pm/schedule.json` + `pm/risk-register/register.json` resolved for cross-references (so milestone names + risk descriptions appear inline, not just ids)
4. **Delivery-style overlay** — `template.json.delivery_style` (classical / agile / hybrid) drives section terminology (PRINCE2 highlight vs Sprint review vs hybrid)
5. **Audience guardrail** — executive-summary at the top; standard detail by default; full-detail in an appendix for those who want it. Traffic-light status visible above the fold

## Emission procedure

### Template render (`template.md`)

1. **Header** — `# Status Report Template — <project-name>` + provenance.
2. **Cadence + audience section** — `## Reporting Cadence` table (audience / cadence / channel / level-of-detail) from `template.json.cadence_per_audience`.
3. **Section definitions** — per `template.json.sections[]`, render `## <section-name>` with:
   - **Audience** + **Level-of-detail** badges
   - **Data source** — pointer to the upstream artifact
   - **Layout hint** — what the section looks like (table / bullets / paragraph + R/A/G chip)
4. **Delivery-style note** — paragraph naming the style + section-variant choices.

### Report render (`report.md`)

1. **Header** — `# Status Report — <project-name> — <period_start> to <period_end>`.
2. **Overall traffic light** — R/A/G chip (visual: `🟢 Green` / `🟡 Amber` / `🔴 Red`) + one-paragraph rationale (above the fold).
3. **Progress against milestones** — table (milestone / status / due date / notes); status badges per `on-track | at-risk | slipped`.
4. **Key accomplishments** — bullets from `report.json.accomplishments[]`.
5. **Upcoming work** — bullets from `report.json.upcoming[]`.
6. **Risks and issues** — top N risks with status changes; new realized risks flagged; cross-link to `pm/render-risk-heatmap/heatmap.md` for full picture.
7. **Decisions** — new decisions in period; link to `pm/decision-log` entries.
8. **Action items** — table (action / owner / due date / status).
9. **Metrics (optional)** — EVM (classical), velocity / burndown (agile), or both (hybrid).
10. **Appendix** — provenance links to detailed artifacts in `<run-dir>/`.

### Delivery-style overlay

- **classical** — terminology mirrors PRINCE2 Highlight Report; metrics block includes CPI / SPI / EV; "Decisions" sub-section mentions change-control board outcomes.
- **agile** — metrics block shows velocity, burndown, sprint goal achievement, cycle time; "Decisions" mentions sprint retro outcomes; "Risks" section integrates impediment log.
- **hybrid** — both metric blocks; phase-level + sprint-level decisions; risks integrate both registers and impediments.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/pm/render-status-report/brief.md`             |
| Bridge manifest    | `<run-dir>/pm/render-status-report/manifest.json`        |
| Summary            | `<run-dir>/pm/render-status-report/summary.md`           |
| Template (when present) | `<run-dir>/pm/render-status-report/template.md`     |
| Report (when present)   | `<run-dir>/pm/render-status-report/report.md`       |

Manifest follows inline Wave A contract.

## Quality gates

- **brief_completeness_check** — 5 brief sections; template / report sources resolvable; delivery_style present
- **emission_consistency_check** — every template section in `template.json.sections[]` rendered (when template mode); every milestone in `report.json` shown with status (when report mode); traffic-light above the fold; cross-references resolve

## Definition of Done

1. `brief.md` populated
2. `template.md` emitted when `template.json` present
3. `report.md` emitted when `report.json` present
4. Delivery-style overlay reflected
5. Cross-references to schedule + risk register resolved with names (not just ids)
6. Quality gates ran
