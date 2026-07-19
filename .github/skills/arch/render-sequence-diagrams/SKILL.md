---
name: arch-render-sequence-diagrams
description: Render sequence diagrams (Mermaid sequenceDiagram) per integration flow from integration design + interface contracts.
metadata:
  canonical_name: arch/render-sequence-diagrams
  layer: bridge
  consumes:
  - arch/integration-design/integrations.json
  - arch/interface-contract/interfaces.json
  - arch/component-design/component-set.json
  produces:
  - arch/render-sequence-diagrams/index.md
  - arch/render-sequence-diagrams/manifest.json
  kind: capability
  exec: llm
---
# `arch/render-sequence-diagrams`

## When to Use

Use this skill to produce **viewable sequence diagrams** — one Mermaid `.mmd` file per integration flow (per entry in `integrations.json`), showing the request/response or event-publication sequence across components and external systems. Each diagram includes timeouts, retries, circuit-breaker behavior, and compensation paths where they're declared in the integration design.

Sequence diagrams are the right view for understanding *time-ordered* component behavior — what's the request path, what happens on failure, what's the retry semantics. This is information that lives in `integrations.json` as JSON; the rendered diagram makes the temporal structure visible.

This is a *bridge-layer* skill: it consumes the integration-design and interface-contract specs and renders them; it does not modify the underlying specs.

Position: after `arch/integration-design` + `arch/interface-contract` have produced their canonical artifacts.

Do **not** use this skill to design integration semantics. If the diagram reveals integration-design problems (missing timeout, no idempotency on async, no compensation), update the upstream spec via `arch/clarification-handler` and re-render.

## Prerequisites

- `parameters.integrations_path` — path to `arch/integration-design/integrations.json`.
- `parameters.interfaces_path` — path to `arch/interface-contract/interfaces.json`.
- `parameters.component_set_path` — path to `arch/component-design/component-set.json` (for component names).
- `parameters.run_id` — active run id.
- `parameters.integration_id` (optional) — render only this integration. Default: render all.
- `parameters.detail_level` (optional) — `happy-path | with-failures | full`. Default `with-failures`.
  - `happy-path` — request → response (or event publish → ack) only
  - `with-failures` *(default)* — adds timeout / retry / circuit-breaker / failure paths
  - `full` — adds compensation, replay-protection, full vendor-specific notes

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: iSAQB CPSA-F §2/§3 (designing + specifying SWA — integration patterns and view techniques) + C4 §Dynamic (dynamic diagrams at any abstraction level). Sequence-diagram conventions follow UML 2.x sequence notation (which Mermaid sequenceDiagram syntax tracks). Full catalog: [`docs/methodology/arch-scope.md`](../../../../docs/methodology/arch-scope.md).

Procedure for each integration:

1. **Identify participants.** Read `integrations.json#integrations[N]`. Participants come from:
   - The interface contract (`interface_id` → lookup in `interfaces.json` for `from_component_id` + `to_component_id`)
   - The component-set (component IDs → human names from `component-set.json`)
   - The external system (`integrations.json#integrations[N].external_system` if vendor-bound)
2. **Map sync vs async to Mermaid syntax:**
   - Sync request → `Component A->>+Component B: request` (active arrow) followed by `Component B-->>-Component A: response`
   - Async event → `Component A-)Component B: event` (no return)
3. **Render the happy path** first:
   - If sync: caller →(activate) callee →(deactivate)
   - If async: publisher → broker → consumer
4. **Add timeout indication** (always when sync, since timeout is required): note over the caller `Note over Component A: timeout 5000ms` near the request.
5. **Add retry path** when retry policy is non-trivial: render the retry as a `loop` block showing the retry attempts with the backoff delay between them. Annotate the loop with `max_attempts` and `base_delay_ms`.
6. **Add circuit-breaker** when enabled: include a participant `CircuitBreaker` (a notional actor sitting on the caller side) and show the breaker state transition (closed → open → half-open) as an `alt` block.
7. **Add compensation path** at detail `full`: show the failure-handling branch via `alt` / `else` blocks, with the compensation action.
8. **Add idempotency annotation**: when `idempotency_strategy` is non-trivial (client-key / natural-key / upsert), include a `Note left of Component B: idempotency: client-key` near the request.
9. **Add webhook replay-protection** at detail `full` when applicable: show the verifier participant validating signature + nonce before acceptance.
10. **Emit Mermaid `sequenceDiagram`** syntax. Example for one integration:

   ```mermaid
   sequenceDiagram
     autonumber
     participant Caller as "Order Service"
     participant Callee as "Payment Gateway"

     Note over Caller: timeout 5000ms
     Note left of Callee: idempotency: client-key
     Caller->>+Callee: charge(amount, client_key)

     alt success
       Callee-->>-Caller: 200 OK (transaction_id)
     else timeout / failure
       loop retry x3 (backoff 200ms exponential, jitter)
         Caller->>+Callee: charge(amount, client_key)
         Callee-->>-Caller: 503
       end
       Note over Caller: circuit-breaker opens after 5 failures
     end
   ```

11. **One file per integration.** Each integration gets `integration-<ID>.mmd`. Plus an `index.md` listing all rendered integrations with one-sentence summaries.

**Dispatch mode hint:** *inline*. Pure transformation.

## Outputs

| Output                | Path                                                                          |
| --------------------- | ----------------------------------------------------------------------------- |
| Sequence diagrams     | `<run-dir>/arch/render-sequence-diagrams/integration-<ID>.mmd` (one per integration) |
| Diagram index         | `<run-dir>/arch/render-sequence-diagrams/index.md`                   |
| Bridge manifest       | `<run-dir>/arch/render-sequence-diagrams/manifest.json`              |
| Summary               | `<run-dir>/arch/render-sequence-diagrams/summary.md`                 |

`manifest.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "arch/render-sequence-diagrams",
  "detail_level": "with-failures",
  "inputs": {
    "integrations": "<run-dir>/.../integrations.json",
    "interfaces": "<run-dir>/.../interfaces.json",
    "component_set": "<run-dir>/.../component-set.json"
  },
  "outputs": [
    { "path": "integration-INT-0001.mmd", "format": "mermaid-sequenceDiagram", "canonical": true, "integration_id": "INT-0001" },
    { "path": "integration-INT-0002.mmd", "format": "mermaid-sequenceDiagram", "canonical": true, "integration_id": "INT-0002" },
    { "path": "index.md", "format": "markdown", "canonical": true }
  ],
  "stats": {
    "integration_count": 8,
    "diagrams_rendered": 8,
    "sync_integrations": 5,
    "async_integrations": 3,
    "with_circuit_breaker": 3,
    "with_compensation": 2
  }
}
```

`summary.md` is ≤ 100 words: integration count, sync vs async, integrations with circuit-breaker, integrations with compensation. Flag any integration missing a timeout (sync) or idempotency (async) — these are upstream-spec bugs.

`index.md` lists every rendered integration with: integration ID, interface ID, participants, one-sentence summary, link to the `.mmd` file.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Integration references unknown interface** — fail with `{ error: "orphan_integration", integration_id, missing_interface_id }`.
- **Interface references unknown component** — fail with `{ error: "orphan_interface", interface_id, missing_component_id }`.
- **No integrations to render** — emit empty `index.md` + summary noting "no integrations defined"; do not fail (some projects legitimately have no external boundaries).
- **`integration_id` parameter specifies an unknown integration** — fail with `{ error: "integration_not_found", id }`.

## Definition of Done

1. Each `.mmd` file is syntactically valid Mermaid sequenceDiagram (renders without errors).
2. Every integration in `integrations.json` has a corresponding diagram file (unless filtered via `integration_id`).
3. Timeouts are visualized on every sync integration.
4. Retry policies (when non-trivial) are visualized as `loop` blocks with annotations.
5. Circuit-breakers (when enabled) are visualized as `alt` blocks with state transitions.
6. Idempotency annotations are present on every async integration.
7. Compensation paths (when present and detail level allows) are visualized as `alt`/`else` blocks.
8. `index.md` is complete; each entry links to its `.mmd` file.
9. Quality gate (`arch/governance-check`) can verify: every integration has a rendered diagram; every diagram covers all the integration's declared behaviors (timeout, retry, idempotency, circuit-breaker, compensation).

## Wave A bridge skill family — arch/ complete after this

This is the **fourth and last** arch/ Wave A bridge skill. Together with `render-component-diagram` + `render-er-diagram` + `render-dependency-graph`, the four cover iSAQB CPSA-F's primary view techniques (§3):

| View | Skill | Mermaid format |
| --- | --- | --- |
| Building Block (component view) | `render-component-diagram` | flowchart / C4Component |
| Information Model (data view) | `render-er-diagram` | erDiagram |
| Building Block Relationships (dependency view) | `render-dependency-graph` | flowchart |
| Dynamic (sequence / runtime view) | `render-sequence-diagrams` | sequenceDiagram |

Five Wave A skills remain — all under `ux/`: render-wireframes, render-mockups, render-clickdummy, render-journey-maps, render-ia-tree.
