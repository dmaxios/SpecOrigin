---
name: pm-schedule
description: Derive the project schedule (milestones, critical path, buffer allocation) from the dev PRP and risk register.
metadata:
  canonical_name: pm/schedule
  produces:
  - pm/schedule/schedule.json
  promotes_to: schedule
  kind: capability
  exec: llm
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
- `parameters.delivery_style` (optional) — `classical | agile | hybrid`. Default `hybrid`. Sourced from `<framework-root>/specorigin/configs/project.yaml` via the orchestrator's resolution summary. Drives the emit-shape per the Delivery-style sensitivity subsection below.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: IPMA ICB 4.0 §4.13 (Time). Full catalog + supplementary references (PMBOK schedule management; Critical Path Method; Critical Chain Project Management; agile rolling-wave planning): `docs/methodology/pm-scope.md`.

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
5. **Roll-out cadence** — see Delivery-style sensitivity below.
6. **Schedule visualization seed (downstream).** The Mermaid Gantt / sprint-roadmap visualization is produced by the bridge skill `pm/render-gantt` (downstream); this spec skill records `delivery_style` so the bridge skill can pick the right rendering template.

### Delivery-style sensitivity

The methodology body underwriting this skill is **IPMA ICB 4.0 §4.13 (Time) regardless of `delivery_style`** (see `docs/methodology/pm-scope.md`). `parameters.delivery_style` adjusts only the *artifact-template overlay* — visualization, granularity, and cadence — by selecting from the per-style template references catalogued in `docs/methodology/pm-scope.md#delivery-style-overlay`. The same milestone set is computed for every style; representation differs:

| Aspect | `classical` (PRINCE2 / PMBOK + CPM/CCPM templates) | `agile` (Scrum / SAFe roadmap + sprint plan) | `hybrid` (default) |
| ------ | --------------------------- | --------------------- | ------------------- |
| Primary representation | WBS + Gantt + Critical Path Method | Roadmap (themes/epics/timeboxes) + sprint plan + initial backlog estimate | Phase-level milestones with rolling-wave detail inside each phase |
| Time granularity | Days/weeks per work unit | Sprint-length increments (default 2 weeks; configurable per release-train) | Phase-level dates fixed; sprint-level adaptive |
| Critical path | Full dependency-network CPM | "Walking-skeleton-first" + critical-feature ordering; CPM is *not* the artifact, dependencies are | CPM at the phase boundary; sprint-internal dependencies tracked separately |
| Buffer allocation | Critical-Chain aggregated buffer at project end | Story-point velocity reserve + spike capacity per sprint | Phase buffer + sprint capacity reserve |
| Visualization | Mermaid Gantt; baseline locked at approval | Roadmap table with epics × release; sprint plan as separate output | Mermaid Gantt for phases + roadmap table for sprint-level |
| Acceptance | Per-milestone acceptance criteria + change-control board for moves | Definition of Done per increment; release readiness for major versions | Both: phase exit criteria + per-increment DoD |
| Re-planning trigger | Variance against baseline (CPM slippage, milestone slip > X days) | Sprint retro / quarterly PI planning (SAFe) / release planning (Scrum) | Phase-end review + sprint retro |

**Dispatch mode hint:** *light* — structural composition against PRP + charter.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Schedule         | `<run-dir>/pm/schedule/schedule.json`                    |
| Summary          | `<run-dir>/pm/schedule/summary.md`                       |

`schedule.json` shape: `{ run_id, generated_at, delivery_style, milestones: [...], critical_path: [milestone_ids], buffer: { size, rationale } }`. Agile-style schedules add `release_plan: [...]` and `sprint_plan_seed: [...]` siblings; classical-style schedules add `wbs: [...]` and `baseline: { ... }`. Hybrid carries the union of phase + sprint fields.

The JSON is canonical. The Mermaid Gantt / sprint-roadmap visualization is produced by the bridge skill [`pm/render-gantt`](../../../../specorigin/skills/pm/render-gantt/SKILL.md) downstream — this spec skill emits only the structured artifact.

## Error Handling

- **Charter missing** — fail.
- **Cycle in milestone dependencies** — fail.
- **Critical-path date exceeds charter target without buffer** — emit but flag for re-planning.
- **Milestone without owner** — fail.

## Definition of Done

1. Every milestone has `target_date`, `dependencies`, `owner`, `acceptance_criteria` populated.
2. Critical path is identified and consistent with PRP's critical path (when present).
3. Buffer sizing has a documented rationale.
4. `summary.md` is ≤ 200 words.
