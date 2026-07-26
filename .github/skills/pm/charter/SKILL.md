---
name: pm-charter
description: Author the project charter (purpose, scope, stakeholders, communication plan, high-level objectives).
metadata:
  canonical_name: pm/charter
  produces:
  - pm/charter/charter.json
  promotes_to: charter
  kind: capability
  exec: llm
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
- `parameters.delivery_style` (optional) — `classical | agile | hybrid`. Default `hybrid`. Sourced from `<framework-root>/specorigin/configs/project.yaml` via the orchestrator's resolution summary; can be overridden per-run. Drives the emit-shape per the Delivery-style sensitivity subsection below.
- `parameters.target_release_date` (optional) — informs schedule narrative.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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
10. **Delivery style.** Record `delivery_style` (classical / agile / hybrid) so artifact cadence and ceremonies are consistent across the scope.

### Delivery-style sensitivity

The methodology body underwriting this skill is **IPMA ICB 4.0 §4.7 + §4.8 regardless of `delivery_style`** (see `docs/methodology/pm-scope.md`). `parameters.delivery_style` adjusts only the *artifact-template overlay* — what shape the charter takes — by selecting from the per-style template references catalogued in `docs/methodology/pm-scope.md#delivery-style-overlay`. The ten sections above are populated for every style; their form differs:

| Section | `classical` (PRINCE2 PID + PMBOK templates) | `agile` (Scrum / SAFe templates) | `hybrid` (default) |
| ------- | --------------------------- | --------------------- | ------------------- |
| Purpose | Business-case-anchored; cites benefits/cost ratio if known | Vision statement + problem statement | Combined business case + vision narrative |
| Scope | In/out/future as PID-style scope baseline; change-control gates implied | MVP scope + deferred-to-future cuts; change is expected, not gated | High-level scope baseline with phase-internal flexibility |
| Objectives | SMART, baseline-locked at charter approval | Outcome-focused (OKR-shaped is fine); revisited each release | SMART for milestones, outcome-focused for sprint-level work |
| Stakeholders | Detailed roster with sign-off authorities | Lightweight: Product Owner, sponsors, key users | Mixed: phase-gate authorities + agile roles |
| Deliverables | Itemised end-of-stage deliverables | Per-release / per-increment deliverables | Phase-end deliverables + intra-phase increments |
| Success criteria | Tied to acceptance against the scope baseline | Tied to outcome metrics + Definition of Done | Both: phase exit criteria + per-increment DoD |
| Constraints + assumptions | Comprehensive upfront list | Lightweight; assumptions are revisited each sprint | Phase-level upfront + sprint-level rolling |
| Communication plan | Stage-gate cadence (weekly highlight, end-of-stage report) | Sprint cadence (daily standup → review → retro) + steerco | Phase-gate cadence + sprint cadence |
| Decision authority | Steering committee + change-control board | Product Owner + sponsor + working agreements | Steerco for phase decisions; PO for sprint decisions |
| Delivery style | `classical` recorded; references PRINCE2 PID conventions | `agile` recorded; references Scrum/SAFe ceremonies | `hybrid` recorded; phase + sprint cadence both named |

When `delivery_style` is unset (legacy or pre-config runs), default to `hybrid` — most real projects mix elements of both and `hybrid` reads as "honest about that".

**Dispatch mode hint:** *light*. Structured authoring against requirements + BUCs.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Project charter  | `<run-dir>/pm/charter/charter.json`                      |
| Summary          | `<run-dir>/pm/charter/summary.md`                        |

`charter.json` shape: `{ run_id, generated_at, delivery_style, purpose, scope: {in, out, future}, objectives, stakeholders_initial, deliverables, success_criteria, constraints, assumptions, communication_plan, decision_authority }`.

The JSON is canonical. The human-readable markdown form is produced by the bridge skill [`pm/render-charter`](../../../../specorigin/skills/pm/render-charter/SKILL.md) downstream — this spec skill emits only the structured artifact.

## Error Handling

- **Out-of-scope list empty** — emit but flag in summary; charters without explicit out-of-scope tend to fail.
- **Objective without measurement** — emit but flag.
- **No stakeholders identified** — fail.
- **`delivery_style` in conflict with implied cadence** (e.g. `classical` with daily-standup language; `agile` with stage-gate-baseline language) — fail with the conflict surfaced.

## Definition of Done

1. All ten sections populated.
2. Out-of-scope list is non-empty.
3. Every objective is measurable or has an explicit reason it can't be at this stage.
4. Stakeholders roster has at least project sponsor + project manager + each affected scope owner.
5. `summary.md` is ≤ 200 words; the charter overview suitable for an email update.
