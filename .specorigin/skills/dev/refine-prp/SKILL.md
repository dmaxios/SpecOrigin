---
name: dev/refine-prp
description: Derive a Project Resource Plan (work units, dependencies, effort estimates) from architecture artifacts.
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

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated `spor/artifacts/` / `spor/runs/` paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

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

**Dispatch mode hint:** *heavy* for typical multi-component sets; *light* for ≤ 3 components.

## Outputs

| Output                   | Path                                                              |
| ------------------------ | ----------------------------------------------------------------- |
| Project Resource Plan    | `spor/runs/<run-id>/dev/refine-prp/prp.json`                      |
| Critical-path summary    | `spor/runs/<run-id>/dev/refine-prp/summary.md`                    |

`prp.json` shape: `{ run_id, generated_at, work_units: [WorkUnit...], dependency_cycles: [], critical_path: [WU-ids] }`.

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
