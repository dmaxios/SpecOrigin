---
name: dev-emit-business-logic
description: Emit domain logic / services / use-case orchestration code from system-use-cases + state-models + components. The "what the system does" implementation — orchestrations across data, integrations, and events. Subagent-delegated.
metadata:
  canonical_name: dev/emit-business-logic
  layer: bridge
  consumes:
  - dev/decompose-tasks/tasks.json
  - arch/system-use-cases/system-use-cases.json
  - arch/state-model/state-models.json
  - arch/component-design/component-set.json
  - arch/integration-design/integrations.json
  - arch/error-catalog/error-catalog.json
  - dev/coding-standard/standard.json
  - dev/error-handling-policy/policy.json
  delegation: subagent
  max_iterations: 5
  produces:
  - dev/emit-business-logic/<task-id>/brief.md
  kind: capability
  exec: llm
---
# `dev/emit-business-logic`

## When to Use

Use this skill to emit **domain logic** — service classes / use-case modules / aggregate methods / domain services that orchestrate across multiple components, data entities, and integrations to fulfill a System Use Case. Dispatched per task in `tasks.json` whose `target_type` is `business-logic`.

Distinct from `dev/emit-api` (which emits the *wire-level* endpoint glue calling business logic) and `dev/emit-data-access` (which emits the *persistence-level* repositories). emit-business-logic is the *middle* tier — pure orchestration; no HTTP concerns, no SQL.

Subagent-delegated. Wave B subagent contract from [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) applies.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections (business-logic-specific)

1. **Task metadata** — `target_metadata` typically references a SUC + a specific flow path (primary, alternative, exception)
2. **System Use Case** — the SUC's full structure from `system-use-cases.json`: preconditions, primary flow, alternative flows, exception flows, postconditions, invariants — this is the *behavior* to implement
3. **State models** — `state-models.json` entries for entities the SUC's flow steps modify; transition guards + side-effects drive the orchestration's state changes
4. **Component context** — the owning component's responsibility from `component-set.json`; sibling components this code orchestrates with
5. **Integration patterns** — `integrations.json` entries for external systems the SUC calls (idempotency strategy, retry policy, circuit-breaker behavior)
6. **Typed errors** — `error-catalog.json` entries for the SUC's exception flows; the subagent emits typed errors matching catalog codes
7. **Coding-standard guardrails** — domain layer imports only from domain types (per DDD if composed); pure functions where possible; no infrastructure leakage
8. **Tech-stack context** — language + DI pattern + transaction boundary convention (Spring `@Transactional`, EF Core `DbContext`, FastAPI dependency, etc.)
9. **Existing-code context** — sibling business-logic modules; the data-access interfaces the logic depends on (must be emitted by `dev/emit-data-access` first OR the brief declares them as expected dependencies)

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-business-logic/<task-id>/brief.md`            |
| Bridge manifest    | `<run-dir>/dev/emit-business-logic/<task-id>/manifest.json`       |
| Summary            | `<run-dir>/dev/emit-business-logic/<task-id>/summary.md`          |
| Subagent transcript | `<run-dir>/dev/emit-business-logic/<task-id>/subagent-transcript.jsonl` |
| Emitted source     | `<scaffold-project>/<domain-or-services-dir>/...` (downstream-derived)     |

## Quality gates

- **brief_completeness_check** — all 9 sections; SUC + linked state-models exist; integration patterns cover external calls; error codes from catalog
- **code_consistency_check** — emitted code's public methods match SUC flows 1:1 (one method per primary/alt/exception flow OR one method handling all branches); typed-error types match catalog; state transitions in code match state-model graph (no transitions not in the model); no infrastructure imports (per DDD if composed)

## Definition of Done

1. `brief.md` includes all 9 sections
2. Subagent dispatched (within `max_iterations=5` cap)
3. Emitted source files in domain layer; downstream_derived: true
4. Public method signatures map to SUC flows
5. State transitions match state-model
6. Quality gates ran

See [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) for shared Wave B subagent contract.
