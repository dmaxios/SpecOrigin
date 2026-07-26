---
name: dev-refine-prp
description: Derive a Project Resource Plan (work units, dependencies, effort estimates) from architecture artifacts.
metadata:
  canonical_name: dev/refine-prp
  produces:
  - dev/refine-prp/prp.json
  promotes_to: prp
  kind: capability
  exec: llm
---
# `dev/refine-prp`

## When to Use

Use this skill to produce a `ProjectResourcePlan` artifact: ordered work units derived from the architecture, with declared dependencies and effort estimates. Typical position: first action of a greenfield `dev/` plan, after `arch/` artifacts have been promoted.

Do **not** use this skill to author code or sprint backlogs — the PRP is a *plan*, not a backlog. Sprint planning is a downstream operational concern.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.component_set_path` — `ComponentSet` from `arch/component-design`.
- `parameters.interfaces_path` — `InterfaceContracts` from `arch/interface-contract`.
- `parameters.fitness_specs_path` (optional) — `FitnessSpecs`. Used to size NFR-driven work units (e.g. observability, performance).
- `parameters.bucs_path` (optional) — `BUCSet`. Used to size acceptance-flow work units.
- `parameters.delivery_style` (optional) — `classical | agile | hybrid`. Default `hybrid`. Sourced from `<framework-root>/specorigin/configs/project.yaml` via the orchestrator's resolution summary; the planner sets this on emitted actions. Drives the emit-shape per the Delivery-style sensitivity subsection below.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary references: WBS (Work Breakdown Structure); Cone of Uncertainty; dependency-graph reasoning. Full catalog: `docs/methodology/dev-scope.md` (aggregate-citation approach for dev/). The PRP is component-anchored: each component's responsibility maps to one or more work units.

Procedure:

1. **For each component**, derive 1–N work units covering: scaffold (basic structure), domain logic (per owned requirement), interface implementation (per outbound contract), persistence integration (per owned entity), observability hooks (per fitness function targeting this component).
2. **For each work unit:**
   - `id` — `WU-<NNNN>`.
   - `component_id` — owning component.
   - `name` — short imperative phrase.
   - `description` — one-paragraph scope.
   - `depends_on[]` — work-unit ids that must complete first (within the scope, not external).
   - `effort_estimate` — `S | M | L | XL` ordinal (avoid hour estimates at this level; those belong in sprint planning).
   - `risk` — `low | medium | high` based on novelty, dependency on external systems, security implications.
   - `source_artifact_refs[]` — back-references to component_id, interface_ids, fitness_function_ids, BUC_ids.
3. **Topological order.** Emit work units in a valid topological order based on `depends_on[]`; surface cycles as defects rather than choosing arbitrarily.
4. **Critical path.** Identify the critical path (longest dependency chain) and surface in the summary so downstream sprint planning has a starting point.

### Delivery-style sensitivity

The methodology body underwriting this skill is **the dev/ aggregate (WBS + Cone of Uncertainty + dependency-graph reasoning) regardless of `delivery_style`** (see `docs/methodology/dev-scope.md`). `parameters.delivery_style` adjusts only the *artifact-template overlay* — work-unit granularity, decomposition depth, and effort-estimate convention:

| Aspect | `classical` (PMBOK 6 + WBS templates) | `agile` (Scrum / SAFe rolling-wave templates) | `hybrid` (default) |
| ------ | ------------------------------------- | --------------------------------------------- | ------------------- |
| Work-unit decomposition | Full upfront — every component decomposed end-to-end at PRP authoring time | Rolling-wave — only the next 1–2 release horizons fully decomposed; deeper-future components carry placeholder `WU-FUTURE-*` buckets with single-sentence intent | Phase-level decomposition is full upfront; sprint-level detail is rolling-wave inside each phase |
| Effort estimation | T-shirt sizes anchored on detailed work; PERT or 3-point estimation acceptable | T-shirt sizes acceptable for far-future work; story-point sizing is `dev/decompose-tasks`'s job, not the PRP's | Phase-bound work uses T-shirt sizes; sprint-bound future placeholders carry only relative ordering |
| Dependency declaration | Comprehensive — every cross-component dependency in the graph | Walking-skeleton-first — declare the minimum dependency chain that produces a vertical slice; defer non-skeleton dependencies to later refinements | Hybrid: skeleton-first for sprint-planned work, full graph for phase-planned work |
| Critical path | Computed across the entire PRP; baseline-locked at PRP approval | Computed for the current decomposition horizon only; expected to evolve | Computed for the phase boundary; sprint-internal CP tracked separately |
| Re-run trigger | Significant scope change or change-control board outcome | End of each release/PI; significant backlog refinement | Phase boundary or significant sprint-level discovery |

**Dispatch mode hint:** *heavy* for typical multi-component sets; *light* for ≤ 3 components.

## Outputs

| Output                   | Path                                                              |
| ------------------------ | ----------------------------------------------------------------- |
| Project Resource Plan    | `<run-dir>/dev/refine-prp/prp.json`                      |
| Critical-path summary    | `<run-dir>/dev/refine-prp/summary.md`                    |

`prp.json` shape: `{ run_id, generated_at, delivery_style, work_units: [WorkUnit...], dependency_cycles: [], critical_path: [WU-ids] }`. Agile-style PRPs add `decomposition_horizon: { current, deferred }` and `placeholder_work_units: [WU-ids]`. Classical-style PRPs add `baseline: { locked_at, approver }` once the PRP is approved.

## Error Handling

- **Required input missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Work-unit dependency cycle** — fail with `{ error: "wu_cycle", cycle_node_ids }`. PRPs with cycles are unschedulable.
- **Work unit references unknown component / interface** — fail.

## Definition of Done

1. Every component has at least one work unit.
2. Every work unit has a non-empty `source_artifact_refs[]`.
3. Topological order is consistent with `depends_on[]`.
4. `critical_path` is non-empty if there are ≥ 2 work units.
5. `prp.json` validates against the (v2+) `ProjectResourcePlan` schema.
6. `summary.md` is ≤ 200 words and surfaces the critical path + work-unit count by component.
