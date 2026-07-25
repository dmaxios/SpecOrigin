---
name: dev-emit-data-access
description: Emit repository / ORM / query code from data-model + state-models. The "how data is stored and retrieved" tier. Subagent-delegated.
metadata:
  canonical_name: dev/emit-data-access
  layer: bridge
  consumes:
  - dev/decompose-tasks/tasks.json
  - arch/data-architecture/data-model.json
  - arch/state-model/state-models.json
  - arch/component-design/component-set.json
  - dev/coding-standard/standard.json
  - dev/error-handling-policy/policy.json
  delegation: subagent
  max_iterations: 5
  produces:
  - dev/emit-data-access/<task-id>/brief.md
  kind: capability
  exec: llm
---
# `dev/emit-data-access`

## When to Use

Use this skill to emit **persistence-tier code** — repository interfaces + implementations, ORM mappings, queries, migration helpers, transaction wrappers — from the data model + state models. Dispatched per task in `tasks.json` whose `target_type` is `data-access`.

Distinct from `dev/emit-business-logic` (which calls repositories) and `dev/emit-migration` (optional extension; manages schema versioning). emit-data-access produces the *runtime* persistence layer.

Subagent-delegated. Wave B subagent contract from [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) applies.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections (data-access-specific)

1. **Task metadata** — `target_metadata` references the entity (or entity group) the repository covers
2. **Entity definition** — full schema from `data-model.json` (attributes, types, constraints, indexes, relationships)
3. **State model** — when the entity is stateful (`state-models.json`), include the state machine: state column + transition validation in the repo enforces only legal transitions
4. **Component ownership** — which component owns this entity (from `component-set.json`); aggregate-root assignment if DDD is composed
5. **Coding-standard guardrails** — repository pattern conventions: interface in domain layer, impl in infrastructure (per DDD); ORM choice from tech profile (Drizzle / Prisma / SQLAlchemy / EF Core / JPA / etc.)
6. **Tech-stack context** — language + ORM + database (Postgres / MySQL / MongoDB / DynamoDB / etc.); migration tool; transaction boundary primitives
7. **Index + query hints** — common access patterns per the entity (lookups by id, range queries, full-text search if applicable)
8. **Existing-code context** — sibling repositories; shared base classes / mixins; the data-model's relationship targets

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-data-access/<task-id>/brief.md`               |
| Bridge manifest    | `<run-dir>/dev/emit-data-access/<task-id>/manifest.json`          |
| Summary            | `<run-dir>/dev/emit-data-access/<task-id>/summary.md`             |
| Subagent transcript | `<run-dir>/dev/emit-data-access/<task-id>/subagent-transcript.jsonl` |
| Emitted source     | `<scaffold-project>/<infra-or-data-dir>/...` (downstream-derived)          |

Per-entity output typically includes: a repository interface (in domain layer), a repository impl (in infrastructure layer), ORM model class / schema declaration, optionally a migration file template (or a TODO note for the operator to add one).

## Quality gates

- **brief_completeness_check** — all 8 sections; entity schema valid; state-model present when entity has state column; component ownership declared
- **code_consistency_check** — repository interface in domain layer (no infra imports); impl in infrastructure; ORM schema matches data-model (every attribute present, types match, constraints emitted); state-machine validation present when entity is stateful (transition guards in repo methods)

## Definition of Done

1. `brief.md` includes all 8 sections
2. Subagent dispatched (within `max_iterations=5` cap)
3. Repository interface + impl + ORM model emitted
4. Schema matches data-model 1:1
5. State validation enforced (when applicable)
6. Quality gates ran

See [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) for shared Wave B subagent contract.
