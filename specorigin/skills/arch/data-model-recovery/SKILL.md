---
name: arch/data-model-recovery
description: Recover the as-found data model from schemas, migrations, and ORM definitions — entities, relationships, constraints, and where stored structure contradicts code assumptions. Brownfield counterpart of arch/data-architecture.
reads_workspace: true
kind: capability
exec: llm
standalone: true
consumes:
  - arch/project-map/project-map.json
produces:
  - arch/data-model-recovery/data-model.json
promotes_to: data-model
---
# `arch/data-model-recovery`

<!-- include: path-discipline.md -->

## When to Use

Recover what the data layer *actually is*: parse DDL/migrations/ORM models the project map located, and reconstruct entities, relationships, cardinalities, constraints, and ownership per module. Flags divergence — where migrations, ORM definitions, and code assumptions disagree (the classic brownfield data trap). Forward design of a new model is `arch/data-architecture`; this skill recovers the existing one.

## Prerequisites

- `parameters.workspace_root`; `parameters.output_dir`.
- `parameters.project_map_path` (declared consume — locates schema/migration/ORM surfaces).

## Skill Execution

1. From the map's surfaces, collect schema sources: migration files (ordered), DDL, ORM entity definitions, seed data hints.
2. Reconstruct the effective model: entities with attributes/types, relationships + cardinality, keys/uniques/constraints, per-module ownership.
3. Record divergences explicitly — migration-vs-ORM mismatches, orphan tables, constraints enforced only in code — each with evidence.
4. Emit the model; shape is render-ready for an ER view.

## Outputs

| Artifact | Path |
|---|---|
| `DataModelRecovery` (entities, relationships, constraints, ownership, divergences) | `<run-dir>/arch/data-model-recovery/data-model.json` |
| As-found data notes (rendered) | `<run-dir>/arch/data-model-recovery/data-model.md` |

## Error Handling

No schema sources found → structured error naming what was searched; never infer a model from variable names alone without flagging the weaker evidence class. Multiple stores: one model section per store, never merged silently.

## Definition of Done

Every discovered schema source parsed or listed unparseable; every entity carries its evidencing source; divergence list present (possibly an explicit "none found").

## Standalone

Invoked without a plan: ask for the workspace root (default: CWD), locate schema sources directly (no map required — noted as reduced targeting), and emit the model; findings advisory outside the envelope.

<!-- include: standalone-substitution.md -->
