---
name: arch-interface-contract
description: Define interface contracts (sync/async, schemas) for every cross-component edge in the dependency graph.
metadata:
  canonical_name: arch/interface-contract
  produces:
  - arch/interface-contract/coverage.json
  - arch/interface-contract/interfaces.json
  kind: capability
  exec: llm
---
# `arch/interface-contract`

## When to Use

Use this skill to author the contract for every interaction surface a component exposes to or consumes from other components. Typical position: after `arch/component-design` and `arch/data-architecture`, before `arch/dependency-graph` (which uses these contracts to assemble the graph).

The skill covers both **sync** (request/response over HTTP, gRPC, function calls) and **async** (events, queues, streams) interactions. Each component edge becomes one contract; bidirectional edges become two contracts.

## Prerequisites

- `parameters.component_set_path` — `ComponentSet` from `arch/component-design`.
- `parameters.requirements_path` — `RequirementsSet` (interfaces should trace back to requirements that necessitate them).
- `parameters.fitness_specs_path` (optional) — `FitnessSpecs`. When present, contracts inherit relevant fitness constraints (latency, throughput).
- `parameters.run_id` — active run id.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §3 (Specifying and communicating SWA — interface specification). Full catalog + supplementary references (OpenAPI 3.x, AsyncAPI, Protocol Buffers, CloudEvents envelope): `docs/methodology/arch-scope.md`. The skill produces **runtime-neutral contracts** in JSON Schema 2020-12 + a thin metadata wrapper; concrete OpenAPI/AsyncAPI emission is a downstream concern.

Procedure:

1. **Enumerate edges.** For each component, identify every other component it must interact with. Edges come from:
   - Component A consumes data owned by Component B (read-side).
   - Component A triggers a state change in Component B (write-side or command).
   - Component A subscribes to events emitted by Component B (event-side).
   - External edges (component ↔ external system) — record but flag as `boundary: external`.
2. **Classify each edge.**
   - `kind: sync-request` — caller waits for response. Strong consistency needed.
   - `kind: async-command` — caller fires-and-forgets a command; receiver acknowledges via callback or message.
   - `kind: event` — broadcast; producer doesn't know consumers; consumers are responsible for idempotency.
   - `kind: stream` — continuous flow (logs, metrics, change-data-capture).
3. **For each edge, define the contract:**
   - `id` — `IFC-<NNNN>`.
   - `producer_component_id` / `consumer_component_id` — endpoints of the edge.
   - `kind` — one of the above.
   - `name` — short verb-phrase (`getInventoryLevel`, `inventoryReceiptRecorded`).
   - `payload_schema` — JSON Schema for the request/event body.
   - `response_schema` (sync only) — JSON Schema for the response body.
   - `errors[]` (sync only) — enumerated error codes + meanings.
   - `idempotency` — `required | optional | not-applicable`. Async commands and events default to `required`.
   - `slo_ref[]` — fitness-function ids that govern this edge (latency, throughput, error budget).
   - `auth_required` — `none | authenticated | role:<role-name>`.
   - `source_requirement_ids[]` — requirements that drive this contract.
4. **Idempotency discipline.** Async commands and events MUST declare an idempotency strategy (idempotency key, deduplication window). The skill refuses to emit an async contract without one.
5. **Reuse, don't duplicate.** When two contracts are structurally identical (same payload, same semantics), they are the same contract used twice — assign one id and reference it from both producer/consumer pairs.

**Dispatch mode hint:** *heavy* on component sets > 5 (each component's edges multiply). Single-shot subagent typical.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Interface contracts | `<run-dir>/arch/interface-contract/interfaces.json`     |
| Coverage map       | `<run-dir>/arch/interface-contract/coverage.json`        |
| Summary            | `<run-dir>/arch/interface-contract/summary.md`           |

`interfaces.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "interfaces": [{
    "id": "IFC-0001",
    "producer_component_id": "CMP-0002", "consumer_component_id": "CMP-0001",
    "kind": "sync-request", "name": "getInventoryLevel",
    "payload_schema": { "...": "JSON Schema" },
    "response_schema": { "...": "JSON Schema" },
    "errors": [{ "code": "NOT_FOUND", "meaning": "..." }],
    "idempotency": "not-applicable",
    "slo_ref": ["FF-0001"],
    "auth_required": "role:Operations",
    "source_requirement_ids": ["RE-0003"]
  }]
}
```

## Error Handling

- **Async contract without idempotency** — fail with `{ error: "idempotency_required", ifc_id }`. Async + non-idempotent is a known anti-pattern.
- **Component referenced but not in component set** — fail with `{ error: "unknown_component", id }`.
- **Untraceable contract** (no requirement justifies it) — emit with a `notes: "no source requirement; contract is implementation-driven"`. This is allowed but flagged for governance review.

## Definition of Done

1. Every cross-component edge in the implied dependency graph has at least one interface contract.
2. Every async contract declares an idempotency strategy.
3. Every contract has a payload schema (and response schema if sync).
4. `interfaces.json` validates against the (Phase 2+) `InterfaceContracts` schema.
5. `summary.md` is ≤ 200 words and lists contract counts by `kind` plus the boundary contracts (component ↔ external).
