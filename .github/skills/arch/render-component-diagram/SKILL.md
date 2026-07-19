---
name: arch-render-component-diagram
description: Render a component diagram (Mermaid flowchart, with optional C4 view) from the architecture component set + dependency graph + interface contracts.
metadata:
  canonical_name: arch/render-component-diagram
  layer: bridge
  consumes:
  - arch/component-design/component-set.json
  - arch/dependency-graph/graph.json
  - arch/interface-contract/interfaces.json
  produces:
  - arch/render-component-diagram/components.mmd
  - arch/render-component-diagram/manifest.json
  kind: capability
  exec: llm
---
# `arch/render-component-diagram`

## When to Use

Use this skill to produce a **viewable component diagram** — a Mermaid `.mmd` file that opens directly in VS Code's built-in Mermaid preview, showing components, their relationships, and ownership boundaries. This is a *bridge-layer* skill: it consumes architecture specs and renders them; it does not change the underlying spec.

Position: after `arch/component-design` + `arch/dependency-graph` + `arch/interface-contract` have produced their canonical artifacts. The diagram is derived, not authored.

Do **not** use this skill to make architectural decisions. If the diagram suggests a different component set, the right action is to re-run `arch/clarification-handler` against the upstream spec, then re-render — never edit the diagram independently of the spec.

## Prerequisites

- `parameters.component_set_path` — path to `arch/component-design/component-set.json`.
- `parameters.dependency_graph_path` — path to `arch/dependency-graph/graph.json`.
- `parameters.interfaces_path` — path to `arch/interface-contract/interfaces.json` (optional; used to label edges with interface types).
- `parameters.run_id` — active run id.
- `parameters.style` (optional) — `flowchart | c4` (default: `flowchart`). The `c4` style uses Mermaid's C4Component syntax; the `flowchart` style is broadly compatible and is the default since not every Mermaid renderer supports C4 yet.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: C4 §Component (level-3 component view) + iSAQB CPSA-F §3 (specifying and communicating SWA via view techniques). C4 was promoted to a co-baseline 2026-05-11 because it pairs naturally with CPSA-F's view-type vocabulary and is the diagramming convention this skill emits. Full catalog: [`docs/methodology/arch-scope.md`](../../../../docs/methodology/arch-scope.md).

Procedure:

1. **Read the component set.** Each component has `id`, `name`, `responsibility`, `owned_requirement_ids[]`, `data_owned[]`.
2. **Read the dependency graph.** Each edge is `{from: CMP-XXXX, to: CMP-YYYY, kind: sync|async|data}`. Map kinds to Mermaid edge styles:
   - `sync` → solid arrow `-->`
   - `async` → dashed arrow `-.->`
   - `data` → solid arrow with double head `==>`
3. **Read the interface contracts** (when present). For each `(from, to)` edge, append the interface name as the edge label.
4. **Emit Mermaid syntax** in the chosen style:

   **flowchart style** (default):

   ```mermaid
   flowchart TB
     subgraph external["External actors"]
       direction TB
       ACT1[User]
       ACT2[Admin]
     end

     CMP-0001["InventoryService<br/>(owns inventory model)"]
     CMP-0002["SupplierRegistry<br/>(owns supplier model)"]
     CMP-0003["ReportGenerator<br/>(generates reports)"]

     ACT1 -->|"places order"| CMP-0001
     CMP-0001 -.->|"OrderEvents"| CMP-0003
     CMP-0001 -->|"GetSupplier"| CMP-0002
   ```

   **c4 style** (when requested via `parameters.style: c4`):

   ```mermaid
   C4Component
     title Component diagram for <SystemName>
     Person(user, "User")
     Container_Boundary(api, "System") {
       Component(inv, "InventoryService", "Tech", "Owns inventory")
       Component(sup, "SupplierRegistry", "Tech", "Owns suppliers")
     }
     Rel(user, inv, "places order", "HTTPS")
     Rel(inv, sup, "GetSupplier", "RPC")
   ```

5. **Label discipline.**
   - Component label: `<name><br/>(<responsibility-first-clause>)` — the responsibility is truncated at the first sentence-clause to keep diagrams readable.
   - Edge label: interface name when known, else edge kind (`sync` / `async` / `data`).
6. **Group external actors** in a `subgraph external` block when the dependency graph includes nodes flagged `kind: actor` (these come from BUC actor lists, not from `component-set.json`'s component list).
7. **Add legend** at the bottom of the diagram (Mermaid `subgraph legend`) showing the meaning of each edge style. Always present so a viewer who doesn't know the conventions can decode the diagram.

**Dispatch mode hint:** *inline*. Pure transformation; no subagent needed. Output is text.

## Outputs

| Output                | Path                                                                          |
| --------------------- | ----------------------------------------------------------------------------- |
| Component diagram     | `<run-dir>/arch/render-component-diagram/components.mmd`             |
| Bridge manifest       | `<run-dir>/arch/render-component-diagram/manifest.json`              |
| Summary               | `<run-dir>/arch/render-component-diagram/summary.md`                 |

`components.mmd` is the rendered Mermaid source. VS Code's built-in Mermaid preview opens it directly (right-click → "Open Preview" or `Cmd/Ctrl+Shift+V`). Other Mermaid renderers (GitHub markdown, mermaid.live, etc.) also accept this format.

`manifest.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "arch/render-component-diagram",
  "style": "flowchart",
  "inputs": {
    "component_set": "<run-dir>/.../component-set.json",
    "dependency_graph": "<run-dir>/.../graph.json",
    "interfaces": "<run-dir>/.../interfaces.json"
  },
  "outputs": [
    { "path": "components.mmd", "format": "mermaid-flowchart", "canonical": true }
  ],
  "stats": { "component_count": 5, "edge_count": 12, "actor_count": 3 }
}
```

`summary.md` is ≤ 100 words: component count, edge breakdown by kind, any rendering caveats (e.g. "3 actors inferred from BUCs since no actor list in component-set.json").

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Component referenced in dependency graph but not in component-set** — fail with `{ error: "orphan_edge", from, to }`. Drift between spec artifacts is a bug, not something the render papers over.
- **Empty component set** — fail with `{ error: "empty_input" }`. A zero-component diagram is not useful; the upstream spec needs investigation.
- **C4 style requested but Mermaid C4 syntax exceeds renderer support** — emit both `components.mmd` (C4) and `components.fallback.mmd` (flowchart equivalent); flag in manifest.

## Definition of Done

1. `components.mmd` is syntactically valid Mermaid (renders without errors in `mermaid-cli` or VS Code preview).
2. Every component in `component-set.json` appears as a node.
3. Every edge in `dependency-graph/graph.json` appears with the correct style for its kind.
4. Edge labels match interface contracts when contracts exist for the edge.
5. Legend present and complete.
6. `manifest.json` lists `components.mmd` as canonical; `summary.md` ≤ 100 words.
7. Quality gate (`arch/governance-check`) can verify: component count in `.mmd` equals component count in `component-set.json`; no orphan nodes or edges.

