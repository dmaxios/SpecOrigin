---
name: pm-render-gantt
description: Render Mermaid gantt chart (with milestones + dependencies + critical path) from pm/schedule. Inline.
metadata:
  canonical_name: pm/render-gantt
  layer: bridge
  consumes:
  - pm/schedule/schedule.json
  - pm/risk-register/register.json
  produces:
  - pm/render-gantt/brief.md
  - pm/render-gantt/manifest.json
  - pm/render-gantt/schedule.md
  - pm/render-gantt/schedule.mmd
  kind: capability
  exec: deterministic
---
# `pm/render-gantt`

## When to Use

Use this skill to render a **visual Mermaid gantt chart** from `pm/schedule`. The pm/schedule skill already emits a markdown gantt render alongside its JSON; this bridge skill enhances + standardizes that render: critical-path highlighting, milestone diamonds, risk-overlay annotations, and accessibility-equivalent narrative.

Inline (no subagent). Position: after `pm/schedule`. Companion to `pm/render-risk-heatmap` (when authored).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source schedule** — `pm/schedule/schedule.json` entries: tasks (id, name, start, duration, dependencies, critical), milestones, sections
2. **Source risk register** — `pm/risk-register/register.json` (optional) for risk-overlay annotations on schedule tasks where mitigation deadlines land
3. **Diagram strategy** — Mermaid `gantt` block grouped by `section`; `:crit` flag for critical-path tasks; `:milestone` for zero-duration milestones; `after taskId` syntax for FS dependencies
4. **Accompanying narrative** — every gantt followed by a chronological task listing for accessibility

## Emission procedure

1. **Single `schedule.mmd`** containing one `gantt` block. Set `dateFormat`, `title`, `excludes weekends` per `schedule.json` conventions.
2. **Sections** — `section <Name>` per `schedule.json.sections[]`; tasks within each section as `<task-name> :<status>, <id>, <start>, <duration>` lines.
3. **Critical path** — tasks marked `critical: true` get the `:crit` flag; convention: `<task> :crit, <id>, <start>, <duration>`.
4. **Milestones** — zero-duration entries with `:milestone` flag: `<name> :milestone, <id>, <date>, 0d`.
5. **Dependencies** — `:after <other-id>` for predecessor FS dependencies; multiple predecessors comma-separated.
6. **Risk overlay (when register present)** — milestones for high/critical risks' mitigation deadlines included with a `risk-deadline` section; their slip would visually shift downstream tasks.
7. **Accompanying narrative** — emit `schedule.md` with the diagram block + a chronological task table (id, name, start, end, dependencies, owner) for screen-reader accessibility.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/pm/render-gantt/brief.md`                     |
| Bridge manifest    | `<run-dir>/pm/render-gantt/manifest.json`                |
| Summary            | `<run-dir>/pm/render-gantt/summary.md`                   |
| Gantt diagram      | `<run-dir>/pm/render-gantt/schedule.mmd`                 |
| Narrative          | `<run-dir>/pm/render-gantt/schedule.md`                  |

Manifest follows inline Wave A contract. Supersedes the markdown render currently emitted by `pm/schedule`.

## Quality gates

- **brief_completeness_check** — 4 brief sections; `schedule.json` resolvable
- **emission_consistency_check** — every task in `schedule.json` appears in the gantt; sections preserved; critical-path tasks marked `:crit`; milestones marked `:milestone`; dependencies render correctly; narrative table covers all tasks

## Definition of Done

1. `brief.md` populated
2. Single `schedule.mmd` emitted with all tasks + sections + milestones + dependencies
3. Critical-path tasks visually distinct
4. Risk-overlay milestones present when register exists
5. Accessibility narrative emitted
6. Quality gates ran
