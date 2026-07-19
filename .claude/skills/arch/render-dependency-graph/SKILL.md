---
name: arch-render-dependency-graph
description: Render the component dependency graph as a Mermaid flowchart with cycle + orphan highlighting.
metadata:
  canonical_name: arch/render-dependency-graph
  layer: bridge
  consumes:
  - arch/dependency-graph/graph.json
  - arch/component-design/component-set.json
  produces:
  - arch/render-dependency-graph/dependencies.mmd
  - arch/render-dependency-graph/manifest.json
  kind: capability
  exec: deterministic
---
# `arch/render-dependency-graph`

## When to Use

Use this skill to produce a **viewable component dependency graph** — a Mermaid `.mmd` flowchart where nodes are components, edges are dependencies (typed by kind), cycles are highlighted, and orphans (zero-degree nodes) are visually separated.

The diagram surfaces three signals that `graph.json` carries as data but humans can only see when rendered:
- **Cycles** — strongly-connected components that should be broken or accepted with a documented exception
- **Hubs** — nodes with disproportionate fan-in or fan-out (over-connected)
- **Orphans** — components with no edges (probably misclassified or vestigial)

This is a *bridge-layer* skill: it consumes the dependency-graph spec and renders it; it does not modify the underlying spec.

Do **not** use this skill to make architecture decisions. If the rendered graph reveals architectural problems (a critical cycle, an over-connected hub), re-run `arch/clarification-handler` against the upstream `component-design` + `interface-contract` specs and then re-derive `dependency-graph`.

## Prerequisites

- `parameters.graph_path` — path to `arch/dependency-graph/graph.json`.
- `parameters.component_set_path` — path to `arch/component-design/component-set.json` (needed for component names; graph.json carries only IDs).
- `parameters.run_id` — active run id.
- `parameters.layout` (optional) — `TB | LR | TD | BT`. Default `TB` (top-to-bottom). Use `LR` (left-to-right) for wide, shallow graphs; `TB` for deep, hierarchical graphs.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: iSAQB CPSA-F §3 (specifying and communicating SWA via view techniques) + C4 §System (system-level dependency view). When the framework is used in DDD-aware contexts (`tech/_fragments/ddd-bounded-contexts` composed), components are bounded contexts and the graph is a context-map. Full catalog: [`docs/methodology/arch-scope.md`](../../../../docs/methodology/arch-scope.md).

Procedure:

1. **Read graph + components.** `graph.json` has nodes (component IDs + fan-in/out + flags), edges (from, to, kind, interface_id), cycles, orphans. `component-set.json` has the names — join on component ID.
2. **Map edge kinds to Mermaid edge styles:**
   - `sync-request` → solid arrow `-->`
   - `async-event` → dashed arrow `-.->`
   - `data-flow` → thick solid arrow `==>`
   - `inheritance` / `composition` (when present) → solid arrow with diamond at the parent end — use Mermaid class diagram syntax if it helps; otherwise fall back to plain arrow with a label
3. **Highlight cycles.** For each cycle in `graph.json#cycles`:
   - Group the cycle's nodes in a `subgraph` with a label like `Cycle CYC-0001 (severity: critical)`
   - Color the cycle subgraph red for `critical`, yellow for `warning`, gray for `info` via Mermaid `style` directives
4. **Mark over-connected nodes.** Components with `over_connected: true` get a thicker border (`stroke-width: 3px`) and an asterisk in their label.
5. **Group orphans separately.** Components in `graph.json#orphans` go in a `subgraph orphans["Orphans"]` block at the bottom of the diagram, visually disconnected from the main graph.
6. **Edge labels.** When `edge.interface_id` is present, label the edge with the interface ID (e.g. `IFC-0001`); when absent, label with the edge kind.
7. **Emit Mermaid `flowchart`** syntax with the requested layout:

   ```mermaid
   flowchart TB
     subgraph orphans["Orphans"]
       direction TB
       CMP-0099["LegacyReporter"]
     end

     subgraph cycle_CYC-0001["Cycle CYC-0001 — critical"]
       direction TB
       CMP-0002["OrderService*"]
       CMP-0003["InventoryService"]
     end

     CMP-0001["AuthService"]
     CMP-0002 -->|"IFC-0007"| CMP-0003
     CMP-0003 -.->|"IFC-0011"| CMP-0002
     CMP-0001 -->|"IFC-0001"| CMP-0002

     style cycle_CYC-0001 fill:#fdd,stroke:#c00,stroke-width:2px
     style orphans fill:#eee,stroke:#999
     style CMP-0002 stroke-width:3px
   ```

8. **Add legend** at the top of the `.mmd` file (as Mermaid comments + a small legend subgraph) showing: edge-kind notation, cycle severity colors, over-connected marker.

**Dispatch mode hint:** *inline*. Pure transformation; no subagent.

## Outputs

| Output                | Path                                                                          |
| --------------------- | ----------------------------------------------------------------------------- |
| Dependency graph     | `<run-dir>/arch/render-dependency-graph/dependencies.mmd`            |
| Bridge manifest       | `<run-dir>/arch/render-dependency-graph/manifest.json`               |
| Summary               | `<run-dir>/arch/render-dependency-graph/summary.md`                  |

`dependencies.mmd` is the rendered Mermaid source.

`manifest.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "arch/render-dependency-graph",
  "layout": "TB",
  "inputs": {
    "graph": "<run-dir>/.../graph.json",
    "component_set": "<run-dir>/.../component-set.json"
  },
  "outputs": [
    { "path": "dependencies.mmd", "format": "mermaid-flowchart", "canonical": true }
  ],
  "stats": {
    "node_count": 12,
    "edge_count": 23,
    "cycle_count": 2,
    "critical_cycles": 1,
    "orphan_count": 1,
    "over_connected_count": 0
  }
}
```

`summary.md` is ≤ 100 words: node + edge counts; cycle count by severity; orphan list; over-connected list. Critical cycles MUST be called out in the summary so the reader doesn't miss them.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Edge references unknown component** — fail with `{ error: "orphan_edge", from, to }`. Drift between graph and component-set is a spec bug.
- **Cycle references unknown component** — same; fail with `{ error: "orphan_cycle", cycle_id, missing_node }`.
- **Empty graph** (no nodes) — fail with `{ error: "empty_input" }`.
- **Component-name collision after Mermaid-id normalization** — emit a normalization table in the manifest; rendering still succeeds.

## Definition of Done

1. `dependencies.mmd` is syntactically valid Mermaid (renders without errors).
2. Every node in `graph.json#nodes` appears exactly once.
3. Every edge in `graph.json#edges` appears with the correct style for its kind.
4. Every cycle in `graph.json#cycles` is visually grouped + colored by severity.
5. Every orphan in `graph.json#orphans` appears in the orphans subgraph.
6. Edge labels match the `interface_id` when present.
7. Legend present (edge-kind notation + cycle severity colors + over-connected marker).
8. `summary.md` calls out critical cycles explicitly.
9. Quality gate (`arch/governance-check`) can verify: rendered node count = `graph.json#nodes` length; rendered edge count = `graph.json#edges` length; rendered cycle count = `graph.json#cycles` length.

## Wave A bridge skill family

Third of 8 Wave A bridge skills (after `render-component-diagram` and `render-er-diagram`). The three arch/ render-* skills share input-source-spec lineage:
- `render-component-diagram` consumes `component-set.json` + `graph.json` + `interfaces.json` for the full component view
- `render-er-diagram` consumes `data-model.json` for the entity-relationship view
- `render-dependency-graph` (this skill) consumes `graph.json` + `component-set.json` for the dependency-only view

Together they form the *iSAQB CPSA-F §3 view-techniques* baseline (Building Block View + Information Model + Building Block Relationships).
