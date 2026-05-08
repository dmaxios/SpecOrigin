---
name: pm/schedule
description: Derive the project schedule (milestones, critical path, buffer allocation) from the dev PRP and risk register.
---

# `pm/schedule`

## When to Use

Use this skill to author the project's `Schedule`: milestone targets, dependency-aware sequencing, critical-path tracking, and buffer allocation. Typical position: after `dev/refine-prp` (which provides the work-unit critical path), `pm/charter`, and `pm/risk-register` (risks influence buffer sizing).

Do **not** use this skill for sprint-level planning (operational PM tooling), for resource leveling (capacity-management activity), or for Gantt-chart authoring (downstream tooling consumes this spec to render).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.charter_path` — `ProjectCharter` (target dates).
- `parameters.prp_path` (optional) — `dev/refine-prp` work units + critical path. When absent, schedule is at the "milestone-only" granularity.
- `parameters.risk_register_path` (optional) — `pm/risk-register`. High-priority risks affect buffer sizing.
- `parameters.target_release_date` (optional) — overrides charter's date if present.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated `spor/artifacts/` / `spor/runs/` paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

## Skill Execution

**Methodology** — derived from public-domain scheduling patterns: PMBOK schedule management; Critical Path Method (CPM); Critical Chain Project Management (Goldratt) for buffer sizing; agile rolling-wave planning for early-stage uncertainty.

Procedure:

1. **Milestone derivation.** Major milestones map to:
   - Charter sign-off / approval.
   - Each scope's governance verdict (re/, arch/, sec/, dev/, qa/, ux/).
   - Major integration-design milestones (vendor SLA-backed dates).
   - User-facing deliverables (BUC primary flow availability).
   - Release candidate / release-date.
2. **Per milestone:**
   - `id` — `MS-<NNNN>`.
   - `name` — short label.
   - `target_date` — ISO date or relative-to-start (`+8 weeks`).
   - `dependencies[]` — milestones / work units that gate this milestone.
   - `owner` — stakeholder (from `pm/stakeholder-map`).
   - `acceptance_criteria` — what observable state confirms the milestone is met.
3. **Critical path computation.** Inherit from `dev/refine-prp`'s critical path; extend with PM-level milestones that aren't dev-internal.
4. **Buffer allocation:**
   - Critical-Chain-style aggregated buffer at the project end (consumes individual task safety estimates).
   - Buffer size = `f(critical-path-length, risk-priority-distribution)`. Default formula: 1.5x raw critical path duration when risk register has any `critical` risks; 1.3x when only `high`; 1.1x for medium-risk projects.
   - Document the buffer-sizing rationale in the schedule.
5. **Roll-out cadence.** Map milestones to project-management methodology:
   - Agile / iterative — milestones map to sprint goals or release increments.
   - Waterfall — phase gates.
   - Hybrid — explicit which approach applies per milestone.
6. **Schedule visualization seed.** Produce a Mermaid Gantt-chart fragment in summary so reviewers can read the schedule in a single glance.

**Dispatch mode hint:** *light* — structural composition against PRP + charter.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Schedule         | `spor/runs/<run-id>/pm/schedule/schedule.json`                    |
| Gantt chart      | `spor/runs/<run-id>/pm/schedule/gantt.md` (Mermaid)               |
| Summary          | `spor/runs/<run-id>/pm/schedule/summary.md`                       |

`schedule.json` shape: `{ run_id, generated_at, methodology, milestones: [...], critical_path: [milestone_ids], buffer: { size, rationale } }`.

## Error Handling

- **Charter missing** — fail.
- **Cycle in milestone dependencies** — fail.
- **Critical-path date exceeds charter target without buffer** — emit but flag for re-planning.
- **Milestone without owner** — fail.

## Definition of Done

1. Every milestone has `target_date`, `dependencies`, `owner`, `acceptance_criteria` populated.
2. Critical path is identified and consistent with PRP's critical path (when present).
3. Buffer sizing has a documented rationale.
4. Gantt diagram in summary covers all milestones.
5. `summary.md` is ≤ 200 words.
