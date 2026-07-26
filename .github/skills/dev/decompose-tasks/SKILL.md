---
name: dev-decompose-tasks
description: Decompose work units from the PRP into implementable tasks (≤ 1-day granularity).
metadata:
  canonical_name: dev/decompose-tasks
  produces:
  - dev/decompose-tasks/tasks.json
  promotes_to: tasks
  kind: capability
  exec: llm
---
# `dev/decompose-tasks`

## When to Use

Use this skill to break each `WorkUnit` from the PRP into concrete tasks small enough to be implemented in a day or less. Typical position: after `dev/refine-prp`, before any other `dev/*` policy work begins (because tasks reveal the working surface that policies apply to).

Do **not** use this skill to author code or detailed test cases. Tasks are *imperative work items* (e.g. "Implement `getInventoryLevel` endpoint with 200/404 handling"), not implementations.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.prp_path` — `ProjectResourcePlan` from `dev/refine-prp`.
- `parameters.component_set_path` — `ComponentSet` (for cross-reference of component responsibilities).
- `parameters.interfaces_path` — `InterfaceContracts` (tasks often map 1:1 with contracts).
- `parameters.target_granularity` (optional) — `coarse | fine`. Default `fine` (≤ 1-day tasks). `coarse` produces ≤ 3-day tasks for early-stage planning.
- `parameters.delivery_style` (optional) — `classical | agile | hybrid`. Default `hybrid`. Sourced from `<framework-root>/specorigin/configs/project.yaml` via the orchestrator's resolution summary; the planner sets this on emitted actions. Drives the emit-shape per the Delivery-style sensitivity subsection below.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary references: INVEST criteria (Independent, Negotiable, Valuable, Estimable, Small, Testable); standard story-decomposition patterns (vertical slicing, SPIDR, etc.). Full catalog: `docs/methodology/dev-scope.md` (aggregate-citation approach for dev/).

Procedure:

1. **For each work unit**, derive 1–N tasks. Common decomposition axes:
   - Per interface contract (one task per contract endpoint typically).
   - Per acceptance criterion (when BUCs and acceptance-criteria are available).
   - Per fitness function this component implements (one task per observability hook, per performance optimization).
   - Per error case the contract enumerates.
2. **For each task:**
   - `id` — `TSK-<NNNN>`.
   - `work_unit_id` — owning work unit.
   - `name` — short imperative phrase.
   - `acceptance` — bullet list of testable conditions (≥ 1).
   - `depends_on[]` — task ids within the same scope.
   - `effort_hint` — `≤2h | ≤1d | ≤3d`. Anything > 1d should be re-decomposed; > 3d is a structural failure.
   - `tags[]` — `frontend | backend | data | infra | docs | test` (test tasks here are *test infrastructure*; concrete test cases are `qa/test-cases`).
   - **`target_type`** — `api | view | ui | business-logic | data-access | worker | state | lib | infra | docs | test`. Drives which `dev/emit-*` bridge skill the planner dispatches for code emission. `infra` / `docs` / `test` are non-code targets handled inline by the operator or by `qa/emit-tests`; the rest map 1:1 to a sibling `dev/emit-<target_type>` bridge skill. The task may have additional code-emission hints under `target_metadata` (e.g. `{ "framework": "fastapi", "method": "POST", "endpoint": "/orders" }`) — the receiving emit-* skill consumes these.
3. **Anti-decomposition guard.** When a single work unit produces > 12 tasks at fine granularity, surface a clarification — likely the work unit is too large at the PRP level and should be split there, not over-decomposed here.

### Delivery-style sensitivity

The methodology body underwriting this skill is **the dev/ aggregate (INVEST + standard story-decomposition patterns) regardless of `delivery_style`** (see `docs/methodology/dev-scope.md`). `parameters.delivery_style` adjusts only the *artifact-template overlay* — task shape, decomposition axis, and effort-hint convention:

| Aspect | `classical` (PMBOK 6 + WBS-task templates) | `agile` (INVEST stories + vertical slicing) | `hybrid` (default) |
| ------ | ------------------------------------------ | ------------------------------------------- | ------------------- |
| Task shape | Deliverable-centric — each task produces a portion of a deliverable; phase-bound | INVEST user stories — each story is independently shippable, testable, valuable, sized, … | Phase tasks at boundaries + INVEST stories within phases |
| Decomposition axis | Per work unit, decomposed by deliverable component (UI piece, service piece, doc piece) | Per work unit, vertically sliced — each story spans frontend → backend → data → tests | Vertical slicing within each phase; task-level horizontal where phases require |
| Effort hint | Hours/days against a baseline schedule (`≤2h | ≤1d | ≤3d`); critical for EVM tracking | Story points (relative sizing); no hour estimate at this level — capacity is sprint-bound | Hours for phase-baseline tasks; story points for sprint-bound stories |
| Acceptance | Per-task acceptance bullet list (deliverable-shaped: "endpoint returns 200/404 with body X") | User-visible outcomes (Given-When-Then or behavior assertions); cross-references `qa/acceptance-criteria` | Both: deliverable-shaped for phase tasks, user-visible for sprint stories |
| Anti-decomposition guard | > 12 tasks/WU at fine granularity → split the WU at PRP level | > 8 stories/WU at fine granularity → split the WU at PRP level (smaller threshold; agile favors smaller batches) | Use the relevant threshold per task/story type |
| `tags[]` semantics | Tag by SDLC phase (design / implement / test / document) | Tag by skill (frontend / backend / data / test / docs) on each story; phase-tags meaningless | Mix: phase-tags on phase tasks; skill-tags on sprint stories |

**Dispatch mode hint:** *heavy* on PRPs with > 8 work units (each work unit gets its own decomposition). Parallel replicas (one per work unit) pay off.

## Outputs

| Output         | Path                                                          |
| -------------- | ------------------------------------------------------------- |
| Task list      | `<run-dir>/dev/decompose-tasks/tasks.json`           |
| Summary        | `<run-dir>/dev/decompose-tasks/summary.md`           |

`tasks.json` shape: `{ run_id, generated_at, delivery_style, tasks: [Task...], unbalanced_work_units: [WU-ids that exceeded fine-granularity threshold] }`. Agile-style outputs add `story_point_scale: [...]` (e.g. modified Fibonacci: 1, 2, 3, 5, 8, 13) when story-point estimation is used.

Each `Task` includes a `target_type` driving bridge-skill routing (added 2026-05-11 per the dev/ bridge-catalog decision). When the planner reaches the bridge layer, each task with `target_type` ∈ `{api, view, ui, business-logic, data-access, worker, state, lib}` is dispatched to the corresponding `dev/emit-<target_type>` skill; `target_type: infra | docs | test` tasks are not dispatched to code-emission skills (they're handled inline or by other scopes).

## Error Handling

- **PRP missing or invalid** — fail.
- **Task references unknown work unit** — fail.
- **Task acceptance list empty** — fail (every task must have testable acceptance).
- **Effort > 3d on a fine-granularity task** — emit but flag as `unbalanced: true`.

## Definition of Done

1. Every work unit has at least one task.
2. Every task has non-empty `acceptance[]` and `effort_hint`.
3. Task ids are unique and stable.
4. Critical-path tasks (those in the PRP's critical path's work units) are tagged for downstream visibility.
5. `summary.md` is ≤ 200 words and lists task counts by component and by tag.
