---
name: arch-data-model-recovery
description: Recover the as-found data model from schemas, migrations, and ORM definitions — entities, relationships, constraints, and where stored structure contradicts code assumptions. Brownfield counterpart of arch/data-architecture.
metadata:
  canonical_name: arch/data-model-recovery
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

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
