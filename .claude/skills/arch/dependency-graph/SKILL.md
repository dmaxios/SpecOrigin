---
name: arch-dependency-graph
description: Assemble and validate the component dependency graph; detect cycles and orphan components.
metadata:
  canonical_name: arch/dependency-graph
  produces:
  - arch/dependency-graph/defects.json
  - arch/dependency-graph/graph.json
  kind: capability
  exec: llm
---
# `arch/dependency-graph`

## When to Use

Use this skill after components, data architecture, and interface contracts are in place. The skill consumes those three artifacts and produces a `DependencyGraph`: nodes (components) + edges (interfaces) + structural validation. Typical position: midway through `arch/` plans, before `arch/quality-attributes` and `arch/governance-check`.

Do **not** use this skill standalone in early plans — without contracts, edges are speculative.

## Prerequisites

- `parameters.component_set_path` — `ComponentSet`.
- `parameters.interfaces_path` — `InterfaceContracts` from `arch/interface-contract`.
- `parameters.data_flow_path` (optional) — `DataFlow` from `arch/data-architecture` (cross-component reads contribute edges even when no explicit RPC interface exists).
- `parameters.run_id` — active run id.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §3 (Specifying and communicating SWA — view techniques). Full catalog + supplementary references (graph theory; Tarjan's strongly-connected-components; public-domain coupling/cohesion patterns): `docs/methodology/arch-scope.md`. The skill performs deterministic structural analysis: cycle detection, reachability, fan-in/fan-out tallies. Most of this skill is script-first; LLM judgment is reserved for *interpreting* the structure (e.g. "this cycle implies a missing event bus") not detecting it.

Procedure:

1. **Build the graph.** Nodes = components from `component-set.json`. Edges = interfaces from `interfaces.json`, plus implicit edges from `data-flow.json` (cross-component reads).
2. **Tally per-node:**
   - `fan_in` — count of incoming edges.
   - `fan_out` — count of outgoing edges.
   - `interface_count_in` / `interface_count_out` — same but only counting explicit interface contracts.
3. **Detect cycles.** Find every strongly-connected component (SCC) of size > 1. Each SCC is a cycle. Annotate each cycle with:
   - `nodes[]` — the components involved.
   - `edge_kinds[]` — kinds of edges in the cycle (`sync-request`, `event`, etc.).
   - `severity` — derived: cycles via `event` are *acceptable* (asynchronous decoupling); cycles via `sync-request` are *critical* (deadlock potential, tight coupling).
4. **Detect orphans.** Components with `fan_in == 0 AND fan_out == 0` are orphans. Annotate each.
5. **Detect "god components".** Components with `fan_in + fan_out > median * 2.5` are flagged as `over-connected: true`. Not always a defect, but surfaces for review.
6. **Reachability.** From the system entry points (components with `fan_in == 0` AND owned-requirements that include at least one `kind: interface` requirement), compute reachable subgraphs. Anything in the component set but not reachable is flagged as `unreachable: true`.

**Dispatch mode hint:** *light*. The structural analysis is fast deterministic work. LLM is invoked only for cycle-interpretation prose in `summary.md`.

## Outputs

| Output             | Path                                                                |
| ------------------ | ------------------------------------------------------------------- |
| Dependency graph   | `<run-dir>/arch/dependency-graph/graph.json`              |
| Graph defects      | `<run-dir>/arch/dependency-graph/defects.json`            |
| Summary + diagram  | `<run-dir>/arch/dependency-graph/summary.md`              |

`graph.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "nodes": [{ "component_id": "CMP-0001", "fan_in": 2, "fan_out": 3, "over_connected": false, "unreachable": false }],
  "edges": [{ "from": "CMP-0002", "to": "CMP-0001", "kind": "sync-request", "interface_id": "IFC-0001" }],
  "cycles": [{ "id": "CYC-0001", "nodes": ["CMP-0002", "CMP-0003"], "edge_kinds": ["sync-request"], "severity": "critical" }],
  "orphans": []
}
```

`summary.md` includes a Mermaid `graph TD` block (PlantUML alternative on request) for human consumption — runtime does not consume the diagram.

## Error Handling

- **Edge references unknown component or interface** — fail with `{ error: "dangling_edge", edge_id, missing_ref }`. Graphs with dangling edges are unsound.
- **Component referenced in interfaces but not in component set** — fail (interfaces should be authored *after* components).
- **Pathological graph** (every node fan-out > 50% of node count) — emit graph anyway but flag with severity `degenerate`; this signals deeper component-design issues.

## Definition of Done

1. Every component is a node; every interface is an edge.
2. Cycle list is complete (every SCC > 1 enumerated).
3. Orphan list is complete.
4. Reachability annotation is present per node.
5. `graph.json` validates against the (Phase 2+) `DependencyGraph` schema.
6. `summary.md` is ≤ 200 words and includes the Mermaid diagram.
