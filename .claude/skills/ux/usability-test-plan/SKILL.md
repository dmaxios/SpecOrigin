---
name: ux-usability-test-plan
description: Plan usability testing against acceptance criteria, journey maps, and personas; emit a structured test plan + recruitment + tasks.
metadata:
  canonical_name: ux/usability-test-plan
  produces:
  - ux/usability-test-plan/tasks.json
  - ux/usability-test-plan/test-plan.json
  kind: capability
  exec: llm
---
# `ux/usability-test-plan`

## When to Use

Use this skill to author the project's `UsabilityTestPlan`: who will be tested, against what tasks, with what success criteria, on which artifacts (clickdummy / staging / production). Typical position: late in the UX flow, after `ux/interaction-design` and `ux/accessibility-spec`, in coordination with `qa/test-plan`.

Do **not** use this skill to actually conduct tests (operational), to write moderator scripts (an output of the plan, not the plan itself), or to author A/B test plans (different methodology — usability is qualitative; A/B is quantitative).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.personas_path` — `PersonaSet`.
- `parameters.journey_maps_path` — `JourneyMaps`.
- `parameters.bucs_path` — `BUCSet`.
- `parameters.acceptance_criteria_path` (optional) — `qa/acceptance-criteria` to coordinate with `qa/test-plan`.
- `parameters.test_artifact` — what's being tested: `wireframe | clickdummy | staging | production`. Determines participant tooling + task realism.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §6 (Conducting usability evaluation). Full catalog + supplementary references (Krug *Rocket Surgery Made Easy* lightweight protocol; Nielsen *Usability Engineering*; "small N, frequent" principle): `docs/methodology/ux-scope.md`.

Procedure:

1. **Per persona, derive participant pool:**
   - 5 participants per persona is the Nielsen / Krug standard for catching ~85% of usability issues.
   - `recruitment_criteria` — pulls from persona behaviors + tools_today.
   - `compensation_basis` — fair-rate placeholder; concrete amounts are operational.
2. **Derive tasks from journey maps + acceptance criteria.**
   - Pick critical-path journeys (high-frequency or high-stakes).
   - For each journey, derive 1–3 tasks ranging in difficulty.
   - Each task: `id`, `linked_journey`, `linked_acceptance_criterion?`, `prompt` (what to ask the participant), `success_criterion` (when is the task complete?), `expected_duration`.
3. **Define success metrics per task:**
   - `completion_rate` — % of participants completing the task.
   - `time_on_task` — median; calibrate against journey-map step timing.
   - `error_rate` — defined per task; e.g. wrong-path navigations / total path attempts.
   - `satisfaction` — post-task likert or SUS (System Usability Scale) at end of session.
4. **Define rejection criteria.** What constitutes a usability failure that *must* be addressed before launch (vs. a finding to backlog):
   - < 60% completion rate on a `must`-priority criterion-linked task → blocker.
   - > 1 standard deviation over expected time-on-task on critical paths → investigation required.
   - SUS < 60 → blocker.
5. **Schedule placeholder.** Phases: pilot session (1 participant to debug protocol), main sessions (per persona), analysis, debrief. Real schedule lives in PM.

**Dispatch mode hint:** *light*. Structured authoring against persona + journey artifacts.

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Usability test plan   | `<run-dir>/ux/usability-test-plan/test-plan.json`        |
| Tasks                 | `<run-dir>/ux/usability-test-plan/tasks.json`            |
| Summary               | `<run-dir>/ux/usability-test-plan/summary.md`            |

`test-plan.json` shape: `{ run_id, generated_at, test_artifact, participants: { per_persona: {count, criteria} }, success_metrics, rejection_criteria, schedule_phases }`.
`tasks.json` shape: `{ tasks: [Task...] }`.

## Error Handling

- **Personas missing** — fail.
- **No critical-path journeys identified** — emit but flag for review (likely the journeys are too uniform).
- **Test artifact `wireframe` selected but interactions imply state changes that wireframes can't show** — flag in summary; consider escalating to clickdummy.
- **Task without linked journey** — fail (every task must trace to a journey).

## Definition of Done

1. Every persona has a participant pool target.
2. Every task has linked journey + success criterion + expected duration.
3. Every success metric has a measurement method + threshold for "rejection."
4. Schedule has at least pilot + main + analysis phases.
5. `summary.md` is ≤ 200 words; participant count + task count + rejection thresholds.
