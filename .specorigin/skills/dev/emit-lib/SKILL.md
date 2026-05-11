---
name: dev/emit-lib
description: Emit cross-side shared library code — types / DTOs / validation schemas / enums / shared utilities consumed by both FE and BE. Inline (templated emission; no subagent).
layer: bridge
consumes:
  - dev/decompose-tasks/tasks.json
  - arch/data-architecture/data-model.json
  - arch/interface-contract/interfaces.json
  - arch/error-catalog/error-catalog.json
  - arch/state-model/state-models.json
  - sec/access-control-model/access-control.json
  - dev/coding-standard/standard.json
---

# `dev/emit-lib`

## When to Use

Use this skill to emit **cross-side shared library code** — types, DTOs, validation schemas, error-class definitions, enums, role/permission constants — that both FE and BE consume to stay in sync. Dispatched per task in `tasks.json` whose `target_type` is `lib`.

This is the **only inline Wave B emit-* skill** (the others are subagent-delegated). Reason: shared types are *templated transformations* from upstream specs. There's no iterative compile/test loop; the output is fully determined by the inputs. Subagent dispatch would add cost without value.

Position: typically early in Wave B emission order — `emit-api`, `emit-view`, `emit-business-logic`, `emit-data-access`, `emit-state` all *import* from the shared lib, so emitting it first means downstream subagents have the types ready.

## Brief sections (lib-specific)

Even though inline, the manifest still records a `brief.md` for audit consistency. The brief is short:

1. **Task metadata** — `target_metadata` specifies the lib scope (`shared-types`, `error-classes`, `role-constants`, `validation-schemas`)
2. **Source artifacts** — pointers to which upstream specs the lib derives from (data-model entities → DTO types; error-catalog → error classes; access-control roles → role-constant enums; state-models → state-enum types; interfaces → request/response type aliases)
3. **Tech-stack context** — TypeScript: emit `*.ts` types + `zod` schemas; Python: emit `pydantic` models; Java: emit `record` types; .NET: emit `record` types; Rust: emit `serde`-annotated structs
4. **Coding-standard guardrails** — strict mode flags; export conventions; naming (PascalCase for types; SCREAMING_SNAKE_CASE for constants; etc.)
5. **Existing-code context** — when re-running, preserve manually-added utilities the operator may have added (the manifest's `source_hash` per output detects what's framework-emitted vs user-added)

## Emission procedure

1. **Entity DTOs** — for every entity in `data-model.json`, emit a typed DTO. Per ecosystem: TypeScript interface + Zod schema; Pydantic model; Java record; .NET record. Include validation rules from attribute constraints.
2. **Error classes / codes** — emit a typed error hierarchy per `error-catalog.json`. Each error class has the code + http_status + retry_semantics as static metadata. Used by `dev/emit-api` (responses), `dev/emit-business-logic` (throws), `dev/emit-worker` (retry decisions), FE error handling.
3. **Role + permission constants** — emit string-union or enum types per `access-control.json`. FE uses these to gate UI affordances; BE uses them in middleware.
4. **State enums** — for every state-model entity, emit a state enum + transition predicate (`canTransition(from, to): boolean`).
5. **Interface request/response types** — emit type aliases per `interfaces.json` so `dev/emit-api` (BE) and `dev/emit-api-client` (FE optional extension) share the same type definitions.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `spor/runs/<run-id>/dev/emit-lib/<task-id>/brief.md`                       |
| Bridge manifest    | `spor/runs/<run-id>/dev/emit-lib/<task-id>/manifest.json`                  |
| Summary            | `spor/runs/<run-id>/dev/emit-lib/<task-id>/summary.md`                     |
| Emitted lib files  | `<scaffold-project>/<shared-or-lib-dir>/...` (templated, framework-emitted) |

Manifest follows the **inline** Wave B contract (matching `arch/emit-api-specs` + `dev/scaffold-project`):

```json
{
  "layer": "bridge",
  "skill": "dev/emit-lib",
  "wave": "B",
  "delegation": "inline",
  "brief_canonical": false,
  "outputs": [{
    "path": "<scaffold-project>/packages/shared/src/types/order.ts",
    "format": "source-typescript",
    "canonical": true,
    "downstream_derived": false,
    "source_inputs": ["data-model.json#Order"],
    "source_hash": "sha256:..."
  }]
}
```

Note: unlike subagent-delegated skills, here `brief_canonical: false` (the emitted files are canonical, not the brief) — same as inline skills `arch/emit-api-specs` and `dev/scaffold-project`.

## Quality gates

- **brief_completeness_check** — sections present; source artifacts referenced exist
- **emission_consistency_check** — every entity in `data-model.json` has a DTO; every error in catalog has a class; every role in access-control has a constant; every state in state-model has an enum entry

(Note: no `code_consistency_check` because no subagent. Instead `emission_consistency_check` validates against upstream specs directly.)

## Definition of Done

1. `brief.md` populated
2. Per-spec emission complete (every entity, error, role, state, interface covered)
3. Files emitted in the shared-lib dir; ready for FE + BE import
4. Re-runs idempotent (per source_hash)
5. Quality gates ran
6. `manifest.json` matches inline Wave B contract

## Why this one is inline (vs the other emit-*)

Shared-lib emission has these properties:
- **Pure transformation** — no iteration needed. Output is fully determined by inputs.
- **No compile/test loop** — types either compile or don't; no failure paths to iterate over.
- **High frequency** — re-emitted on every spec change; subagent dispatch overhead would compound.
- **Templatable** — each ecosystem's type system has a stable emission pattern.

Subagent dispatch adds value when there's *judgment* needed (how to structure a controller, how to compose state handlers). Here there's no judgment — the type system is a deterministic mapping from spec. Inline is right.

## Wave B status after this skill

Wave B emit-* family now complete in spec form:
- **Inline (3)**: `arch/emit-api-specs`, `dev/scaffold-project`, `dev/emit-lib`
- **Subagent-delegated (6)**: `dev/emit-api`, `dev/emit-view`, `dev/emit-ui`, `dev/emit-business-logic`, `dev/emit-data-access`, `dev/emit-worker`, `dev/emit-state` (7 actually — emit-api already counted)

Remaining Wave B: 3 qa/ skills (`emit-bdd-features`, `emit-tests`, `emit-fixtures`).
