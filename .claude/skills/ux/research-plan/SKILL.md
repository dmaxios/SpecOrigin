---
name: ux-research-plan
description: Plan user research (interviews, observations, surveys, card sorts) tied to BUC actors and research questions.
metadata:
  canonical_name: ux/research-plan
  produces:
  - ux/research-plan/research-plan.json
  kind: capability
  exec: llm
---
# `ux/research-plan`

## When to Use

Use this skill to author the project's `ResearchPlan`: which research methods will be used, with whom, against what questions, and how findings will feed downstream UX work. Typical position: first action of a greenfield UX plan, or revisited when a major scope change introduces new actors.

Do **not** use this skill to actually conduct research (that's an operational task) or to score existing research findings (a separate analysis activity).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.bucs_path` — `BUCSet`. BUC primary actors are the research participant pool.
- `parameters.requirements_path` (optional) — `RequirementsSet`. Used to derive research questions tied to ambiguous or assumption-heavy requirements.
- `parameters.research_questions[]` (optional) — pre-stated questions the project owner wants answered. Default: derive from BUC + requirements ambiguity.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §2 (Understanding the context of use). Full catalog + supplementary references (ISO 9241-210 *understand context* phase; Sharon Bowman *Right Research, Right Method* matrix; Nielsen Norman Group method library): `docs/methodology/ux-scope.md`.

Procedure:

1. **Derive research questions.** From `requirements.notes`, `BUC.alternative_flows[].trigger`, and any explicit `research_questions[]` parameter. Each question:
   - `id` — `RQ-<NNNN>`.
   - `text` — single sentence ending in `?`.
   - `linked_to` — `requirement_ids[] | buc_ids[]`.
   - `priority` — `must-answer | should-answer | could-answer`.
2. **Choose methods per question.** Common pairings:
   - "Who does X today?" → contextual inquiry / observation.
   - "How do users decide between A and B?" → semi-structured interview.
   - "What labels make sense for these categories?" → card sort.
   - "Which of two flows is faster?" → comparative usability test.
   - "How frequent is X behavior across the user base?" → survey.
3. **For each method invocation:**
   - `id` — `RM-<NNNN>`.
   - `method` — name from a closed set (`interview | observation | survey | card-sort | diary-study | usability-test | a-b-test`).
   - `questions[]` — `RQ-<NNNN>` ids addressed.
   - `participants` — `count_target` + `recruitment_criteria` (which BUC actors).
   - `duration_estimate` — per-session minutes + total study weeks.
   - `output_artifact` — what gets produced (transcripts, observation notes, survey results).
4. **Sequence the methods.** Generative methods (interview / observation) before evaluative methods (usability test). Survey *after* qualitative work to validate hypotheses, not as cold discovery.

**Dispatch mode hint:** *light*. Structured authoring against the BUC actors.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Research plan    | `<run-dir>/ux/research-plan/research-plan.json`          |
| Summary          | `<run-dir>/ux/research-plan/summary.md`                  |

`research-plan.json` shape: `{ run_id, generated_at, research_questions: [...], methods: [...], sequence: [...] }`.

## Error Handling

- **BUCs missing or empty** — fail (no participants to recruit against).
- **Research question without linked requirement or BUC** — emit but flag in summary; orphan questions risk scope creep.
- **Method-question mismatch** (e.g. "how frequent" answered by interview alone) — fail with the suggested method.

## Definition of Done

1. Every `must-answer` research question has at least one method addressing it.
2. Every method names participants + duration + output artifact.
3. Generative methods come before evaluative in the sequence.
4. `summary.md` is ≤ 200 words; question count + method breakdown.
