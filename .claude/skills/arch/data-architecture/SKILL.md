---
name: arch-data-architecture
description: Define the data model, ownership boundaries, persistence model, and consistency guarantees per component.
metadata:
  canonical_name: arch/data-architecture
  produces:
  - arch/data-architecture/data-flow.json
  - arch/data-architecture/data-model.json
  kind: capability
  exec: llm
---
# `arch/data-architecture`

## When to Use

Use this skill to author the data model: what entities exist, which component owns each (system-of-record), how they persist, and what consistency guarantees apply across boundaries. Typical position: after `arch/component-design`, before `arch/interface-contract` (which depends on data shapes).

Do **not** use this skill for entity-level field-list bikeshedding — derive the *minimum* shape needed to answer the requirements. Detailed schema is a downstream implementation concern.

## Prerequisites

- `parameters.component_set_path` — `ComponentSet` from `arch/component-design`.
- `parameters.requirements_path` — `RequirementsSet` (data-related requirements drive the model).
- `parameters.bucs_path` (optional) — `BUCSet`. BUC postconditions reveal data side effects.
- `parameters.run_id` — active run id.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §2 (Designing software architecture; data architecture patterns). Full catalog + supplementary references (DDD tactical patterns: entities, value objects, aggregates; CAP/PACELC reasoning): `docs/methodology/arch-scope.md`. The skill produces a **logical data model** (entities + relationships + ownership), not a physical one (no DDL, no storage-engine selection).

Procedure:

1. **Identify entities.** Scan requirements + BUCs for nouns the system needs to remember between operations: persistent things (inventory record, supplier, audit-log entry) vs. transient things (a single API request). Persistent things are entities.
2. **For each entity:**
   - `id` — `ENT-<NNNN>`.
   - `name` — singular noun (`InventoryRecord`, `Supplier`).
   - `owner_component_id` — exactly one component is the system-of-record. Other components may cache/replicate but are not authoritative.
   - `attributes[]` — minimum fields the system needs (each: `name`, `type`, `required: bool`, `notes`). Do not enumerate every conceivable field.
   - `lifecycle` — `created-once | mutable | append-only`. Append-only entities (audit log entries) cannot be edited or deleted; mutable entities can; created-once entities cannot change after creation.
   - `derived_from[]` — when an entity is computed from others (e.g. *current stock level* derived from *receipts* and *shipments*), record the source entities.
3. **Define relationships.** For each pair of related entities:
   - `id` — `REL-<NNNN>`.
   - `from_entity` / `to_entity`.
   - `cardinality` — `1:1 | 1:N | N:M`.
   - `lifecycle_rule` — `cascade-delete | restrict-delete | nullify` when the parent is removed.
4. **Cross-component data flow.** For each entity owned by component A but read by component B:
   - Decide *consistency level*: `strong` (synchronous read-through) | `eventual` (eventually consistent replica) | `cached` (local copy with TTL).
   - Record this in the data flow map; it constrains `arch/interface-contract`'s contract for that edge.
5. **Reject premature persistence selection.** If the user asks for "PostgreSQL", "DynamoDB", etc., surface a clarification: persistence-engine selection is an `arch/decision-record` concern, not a data-architecture concern.

**Dispatch mode hint:** *heavy* — entity identification is global judgment over the requirements set.

## Outputs

| Output           | Path                                                                 |
| ---------------- | -------------------------------------------------------------------- |
| Data model       | `<run-dir>/arch/data-architecture/data-model.json`         |
| Data flow map    | `<run-dir>/arch/data-architecture/data-flow.json`          |
| Summary          | `<run-dir>/arch/data-architecture/summary.md`              |

`data-model.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "entities": [{ "id": "ENT-0001", "name": "InventoryRecord", "owner_component_id": "CMP-0001",
                  "attributes": [], "lifecycle": "mutable", "derived_from": [] }],
  "relationships": [{ "id": "REL-0001", "from_entity": "ENT-0002", "to_entity": "ENT-0001",
                       "cardinality": "1:N", "lifecycle_rule": "restrict-delete" }]
}
```

## Error Handling

- **Multiple owners for an entity** — fail with `{ error: "ambiguous_ownership", entity_id, candidates }`. System-of-record is structural.
- **Append-only entity edited by a flow** — fail with `{ error: "lifecycle_violation", entity_id, flow_id }`.
- **Entity referenced by interface contract that has no owner** — fail with `{ error: "ownerless_entity", entity_id }`.

## Definition of Done

1. Every persistent entity has exactly one owner component and a defined lifecycle.
2. Every cross-component data read has a declared consistency level.
3. Every relationship has cardinality and a lifecycle rule.
4. `data-model.json` and `data-flow.json` validate against their (Phase 2+) schemas.
5. `summary.md` is ≤ 200 words; entity count, relationship count, cross-component flows summarized.
