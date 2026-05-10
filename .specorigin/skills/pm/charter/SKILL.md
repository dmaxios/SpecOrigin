---
name: pm/charter
description: Author the project charter (purpose, scope, stakeholders, communication plan, high-level objectives).
---

# `pm/charter`

## When to Use

Use this skill once at project bootstrap and when major scope shifts occur to author/refresh the `ProjectCharter`: the foundational PM artifact stating *why this project exists, what it will and will not do, who's involved, and how it'll be communicated*. Typical position: first action of a greenfield `pm/` plan.

Do **not** use this skill mid-project for routine status updates — that's `pm/status-report`. Don't use it for technical scope decomposition — that's `dev/refine-prp`.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.requirements_path` (optional) — `RequirementsSet` if exists; informs scope statement.
- `parameters.bucs_path` (optional) — `BUCSet`; informs success criteria.
- `parameters.fitness_specs_path` (optional) — `FitnessSpecs`; informs measurable objectives.
- `parameters.methodology` (optional) — `waterfall | agile | hybrid | kanban | …`. Default `agile`.
- `parameters.target_release_date` (optional) — informs schedule narrative.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated `spor/artifacts/` / `spor/runs/` paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

## Skill Execution

**Methodology** — primary: IPMA ICB 4.0 §4.7 (Project structures) + §4.8 (Goals, objectives, benefits). Full catalog + supplementary references (PRINCE2 PID; PMBOK charter chapter; agile charter patterns): `docs/methodology/pm-scope.md`.

Procedure:

1. **Purpose statement.** Why is this project being undertaken? One paragraph, business-outcome-focused, not solution-focused.
2. **Scope:**
   - **In scope** — bounded list (typically the BUC primary flows + their preconditions).
   - **Out of scope** — explicit list. Most charter failures come from missing this.
   - **Future scope** — items deferred to a future phase, listed for transparency.
3. **High-level objectives.** Measurable outcomes drawn from fitness specs + BUC success criteria. Use SMART (Specific, Measurable, Achievable, Relevant, Time-bound) where possible — if SMART can't be applied, name the criterion that prevents it (typically time-bound is the early-stage gap).
4. **Stakeholders (initial roster).** A first-pass list naming roles and the surface they care about. Detailed analysis is `pm/stakeholder-map`.
5. **High-level deliverables.** From the in-scope list, what artifacts / system capabilities does the project produce? Aligned to BUC outputs + arch component set + dev/qa/ux deliverables.
6. **Success criteria.** What does "done" look like? Inherits from BUC acceptance criteria + governance verdicts of each scope's final gate.
7. **Constraints + assumptions.** Time, budget, technical, regulatory. Assumptions become risks if invalidated — feed `pm/risk-register`.
8. **Communication plan summary.** Cadence + audience + channel for project communication. Detailed plan can extend to a sub-document; a one-paragraph summary in the charter is the minimum.
9. **Decision authority.** Who decides what (project sponsor / steering committee / project manager). Foundational for `pm/decision-log` later.
10. **Methodology.** Acknowledge the chosen approach so artifact cadence and ceremonies are consistent.

**Dispatch mode hint:** *light*. Structured authoring against requirements + BUCs.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Project charter  | `spor/runs/<run-id>/pm/charter/charter.json`                      |
| Charter document | `spor/runs/<run-id>/pm/charter/charter.md` (human-readable)       |
| Summary          | `spor/runs/<run-id>/pm/charter/summary.md`                        |

`charter.json` shape: `{ run_id, generated_at, purpose, scope: {in, out, future}, objectives, stakeholders_initial, deliverables, success_criteria, constraints, assumptions, communication_plan, decision_authority, methodology }`.

The `.md` form is the human-readable charter rendered from the JSON. Both are committed; the JSON is canonical.

## Error Handling

- **Out-of-scope list empty** — emit but flag in summary; charters without explicit out-of-scope tend to fail.
- **Objective without measurement** — emit but flag.
- **No stakeholders identified** — fail.
- **Methodology in conflict with implied cadence** (e.g. waterfall with weekly retros) — fail with the conflict surfaced.

## Definition of Done

1. All ten sections populated.
2. Out-of-scope list is non-empty.
3. Every objective is measurable or has an explicit reason it can't be at this stage.
4. Stakeholders roster has at least project sponsor + project manager + each affected scope owner.
5. `summary.md` is ≤ 200 words; the charter overview suitable for an email update.
