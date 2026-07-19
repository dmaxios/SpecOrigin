---
name: arch-render-er-diagram
description: Render an entity-relationship diagram (Mermaid erDiagram syntax) from the architecture data model.
metadata:
  canonical_name: arch/render-er-diagram
  layer: bridge
  consumes:
  - arch/data-architecture/data-model.json
  produces:
  - arch/render-er-diagram/entities.mmd
  - arch/render-er-diagram/manifest.json
  kind: capability
  exec: deterministic
---
# `arch/render-er-diagram`

## When to Use

Use this skill to produce a **viewable entity-relationship diagram** — a Mermaid `.mmd` file showing entities, their attributes, and their relationships (cardinality + naming). Opens directly in VS Code's Mermaid preview, GitHub markdown, or any standard Mermaid renderer.

This is a *bridge-layer* skill: it consumes the data-model spec and renders it; it does not change the underlying spec.

Position: after `arch/data-architecture` has produced `data-model.json`. The diagram is derived, not authored.

Do **not** use this skill to make data-model decisions. If the diagram reveals modeling issues (orphan entities, missing relationships, cardinality mistakes), re-run `arch/clarification-handler` against the upstream spec, then re-render — never edit the diagram independently of the spec.

## Prerequisites

- `parameters.data_model_path` — path to `arch/data-architecture/data-model.json`.
- `parameters.run_id` — active run id.
- `parameters.granularity` (optional) — `attributes-full | attributes-key-only | entities-only`. Default: `attributes-key-only`. Controls how much detail is rendered:
  - `attributes-full` — every attribute on every entity. Best for small models (≤ 10 entities).
  - `attributes-key-only` *(default)* — only PK/FK attributes on each entity. Most diagrams for 10–30 entities should use this.
  - `entities-only` — entity boxes + relationships only, no attributes shown. Best for executive-overview diagrams or models > 30 entities.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: iSAQB CPSA-F §3 (specifying and communicating SWA via view techniques) + Chen's entity-relationship modeling (the foundational ER notation). When the data model includes DDD aggregates (composed from `tech/_fragments/ddd-bounded-contexts`), aggregate boundaries are rendered as Mermaid subgraphs. Full catalog: [`docs/methodology/arch-scope.md`](../../../../docs/methodology/arch-scope.md).

Procedure:

1. **Read the data model.** Each entity has `id`, `name`, `attributes[]` (with `name`, `type`, optional `is_pk`, `is_fk_to`), `aggregate_root` (optional, when DDD is in scope), `owned_by_component` (cross-link to arch/component-design).
2. **Read relationships.** Each relationship has `from`, `to`, `cardinality` (one-to-one / one-to-many / many-to-many), `label` (verb phrase describing the relationship).
3. **Map cardinality to Mermaid ER syntax:**
   - `one-to-one` → `||--||`
   - `one-to-many` → `||--o{`
   - `many-to-many` → `}o--o{`
   - `zero-or-one-to-many` (optional relationship) → `|o--o{`
4. **Apply granularity filter:**
   - `entities-only` — emit `Entity { }` blocks (empty bodies).
   - `attributes-key-only` — emit only PK attributes (`is_pk: true`) and FK attributes (`is_fk_to` present), with `PK` / `FK` markers.
   - `attributes-full` — emit every attribute with type.
5. **Group by aggregate** (when DDD is in scope). Aggregates become Mermaid subgraphs labeled with the aggregate root's name. Cross-aggregate relationships use a different edge style to highlight the boundary (use a comment annotation `%% cross-aggregate`).
6. **Group by component** (alternative grouping). When DDD is not in scope but components are present, group entities by `owned_by_component` via subgraphs labeled with the component name.
7. **Emit Mermaid `erDiagram`** syntax:

   ```mermaid
   erDiagram
     CUSTOMER ||--o{ ORDER : places
     ORDER ||--|{ LINE_ITEM : contains
     CUSTOMER {
       string customer_id PK
       string email
     }
     ORDER {
       string order_id PK
       string customer_id FK
       date placed_at
     }
     LINE_ITEM {
       string line_item_id PK
       string order_id FK
       int quantity
     }
   ```

8. **Add legend** at the top of the `.mmd` file (as a comment block) describing cardinality notation. Always present so a viewer who doesn't know Mermaid ER syntax can decode.

**Dispatch mode hint:** *inline*. Pure transformation; no subagent needed.

## Outputs

| Output                | Path                                                                       |
| --------------------- | -------------------------------------------------------------------------- |
| ER diagram            | `<run-dir>/arch/render-er-diagram/entities.mmd`                   |
| Bridge manifest       | `<run-dir>/arch/render-er-diagram/manifest.json`                  |
| Summary               | `<run-dir>/arch/render-er-diagram/summary.md`                     |

`entities.mmd` is the rendered Mermaid source. VS Code's Mermaid preview opens it directly.

`manifest.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "arch/render-er-diagram",
  "granularity": "attributes-key-only",
  "inputs": {
    "data_model": "<run-dir>/.../data-model.json"
  },
  "outputs": [
    { "path": "entities.mmd", "format": "mermaid-erDiagram", "canonical": true }
  ],
  "stats": {
    "entity_count": 12,
    "relationship_count": 18,
    "aggregate_count": 3,
    "cross_aggregate_relationships": 4
  },
  "grouping": "by-aggregate"
}
```

`summary.md` is ≤ 100 words: entity count, relationship count, grouping strategy used (by-aggregate / by-component / flat), any rendering caveats.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Relationship references unknown entity** — fail with `{ error: "orphan_relationship", from, to }`. Drift between data-model entities and relationships is a spec bug, not something the render papers over.
- **Empty data model** — fail with `{ error: "empty_input" }`. A zero-entity diagram is not useful.
- **Mermaid syntax conflict** — if an entity name contains characters Mermaid disallows (spaces, special chars), normalize: `User Profile` → `USER_PROFILE` for the node id, keep the original as the rendered label via Mermaid's `Entity["Original Name"]` syntax. Record normalizations in the manifest.

## Definition of Done

1. `entities.mmd` is syntactically valid Mermaid (renders without errors in `mermaid-cli` or VS Code preview).
2. Every entity in `data-model.json` appears as a node.
3. Every relationship in `data-model.json` appears with the correct cardinality notation.
4. PK and FK markers are present per the granularity setting.
5. When DDD is in scope, aggregate boundaries are visible as subgraphs; cross-aggregate relationships are annotated.
6. Legend present and complete.
7. `manifest.json` lists `entities.mmd` as canonical; `summary.md` ≤ 100 words.
8. Quality gate (`arch/governance-check`) can verify: entity count in `.mmd` equals entity count in `data-model.json`; no orphan nodes or relationships.

