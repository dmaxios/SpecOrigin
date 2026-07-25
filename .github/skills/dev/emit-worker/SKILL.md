---
name: dev-emit-worker
description: Emit background-job / async-consumer / scheduled-task code from integrations + system-use-cases + state-models + error-catalog. Subagent-delegated.
metadata:
  canonical_name: dev/emit-worker
  layer: bridge
  consumes:
  - dev/decompose-tasks/tasks.json
  - arch/integration-design/integrations.json
  - arch/system-use-cases/system-use-cases.json
  - arch/state-model/state-models.json
  - arch/error-catalog/error-catalog.json
  - dev/coding-standard/standard.json
  - dev/error-handling-policy/policy.json
  delegation: subagent
  max_iterations: 5
  produces:
  - dev/emit-worker/<task-id>/brief.md
  kind: capability
  exec: llm
---
# `dev/emit-worker`

## When to Use

Use this skill to emit **background-job / async-consumer / scheduled-task code** — code that runs *outside* the request/response cycle: message-bus consumers, queue workers, scheduled jobs (cron / @Scheduled), event handlers, webhook receivers. Dispatched per task in `tasks.json` whose `target_type` is `worker`.

Distinct from `dev/emit-api` (which handles inbound HTTP/RPC) and `dev/emit-business-logic` (synchronous orchestration). Workers consume domain events, publish events, or react to time triggers.

Subagent-delegated. Wave B subagent contract from [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) applies.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections (worker-specific)

1. **Task metadata** — `target_metadata` declares the trigger (event-consumed, cron-schedule, webhook-endpoint, queue-name)
2. **Integration pattern** — `integrations.json` entry for the source of work: idempotency strategy (critical for at-least-once delivery), retry policy + backoff, circuit-breaker, dead-letter strategy, compensation
3. **System Use Case** — the SUC whose async branch this worker handles (or whose event triggers it)
4. **State models** — entities the worker transitions (e.g. order-placed-event → transition `placed → awaiting-fulfillment`)
5. **Error catalog** — error responses; retry semantics from catalog drive worker's retry-vs-DLQ decisions
6. **Coding-standard guardrails** — idempotent operations; no synchronous calls in handlers that can timeout the consumer; metrics instrumentation per observability-design
7. **Tech-stack context** — language + framework (Spring `@KafkaListener` / BullMQ / Celery / SQS+Lambda / etc.); deserialization format (JSON / Avro / Protobuf); message envelope (CloudEvents if declared)
8. **Concurrency model** — single-consumer-per-partition vs concurrent vs ordered; the worker honors the integration's declared concurrency requirements
9. **Existing-code context** — sibling workers; business-logic services the worker invokes

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-worker/<task-id>/brief.md`                    |
| Bridge manifest    | `<run-dir>/dev/emit-worker/<task-id>/manifest.json`               |
| Summary            | `<run-dir>/dev/emit-worker/<task-id>/summary.md`                  |
| Subagent transcript | `<run-dir>/dev/emit-worker/<task-id>/subagent-transcript.jsonl`  |
| Emitted source     | `<scaffold-project>/<workers-dir>/...` (downstream-derived)                |

## Quality gates

- **brief_completeness_check** — all 9 sections; integration pattern valid; idempotency strategy declared; retry policy specified
- **code_consistency_check** — emitted handler is idempotent (uses the declared idempotency key); retry/DLQ logic matches catalog retry semantics; state transitions match state-model; concurrency annotations match integration's declared concurrency model; observability hooks (metrics + logging) present per observability-design

## Definition of Done

1. `brief.md` includes all 9 sections
2. Subagent dispatched (within `max_iterations=5` cap)
3. Handler emitted with idempotency + retry + DLQ logic per spec
4. State transitions limited to those declared in state-model
5. Quality gates ran

See [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) for shared Wave B subagent contract.
