---
name: arch-render-system-use-cases
description: Render System Use Cases as Mermaid sequence diagrams + HTML tabular views (Cockburn-style use-case templates), one per SUC.
metadata:
  canonical_name: arch/render-system-use-cases
  layer: bridge
  consumes:
  - arch/system-use-cases/system-use-cases.json
  - arch/component-design/component-set.json
  produces:
  - arch/render-system-use-cases/index.html
  - arch/render-system-use-cases/manifest.json
  - arch/render-system-use-cases/suc.css
  kind: capability
  exec: llm
---
# `arch/render-system-use-cases`

## When to Use

Use this skill to produce **viewable System Use Case renderings** — for each SUC in `system-use-cases.json`, emit:
- A Mermaid `sequenceDiagram` showing the primary + alternative + exception flows with `alt`/`else` branching
- A Cockburn-style **HTML tabular template** showing the full SUC structure (preconditions, primary flow, alternative flows, exception flows, postconditions, invariants) in a printable, reviewable format

The two formats serve different audiences: the sequence diagram makes the *temporal* structure visible at a glance (good for design reviews); the tabular HTML makes the *full SUC content* navigable (good for spec walkthroughs and for downstream code-gen subagents to consume as input context).

This is a *bridge-layer* skill: it consumes the SUC spec and renders it; it does not change the underlying spec.

Position: after `arch/system-use-cases` has produced `system-use-cases.json`. Often Wave A's final arch/ skill in a given run.

## Prerequisites

- `parameters.system_use_cases_path` — path to `arch/system-use-cases/system-use-cases.json`.
- `parameters.component_set_path` — path to `arch/component-design/component-set.json` (for participant names in sequence diagrams).
- `parameters.run_id` — active run id.
- `parameters.suc_id` (optional) — render only this SUC. Default: render all.
- `parameters.format` (optional) — `mermaid-only | html-only | both`. Default `both`.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: OOSE Use Cases (Jacobson) + Cockburn *Writing Effective Use Cases* tabular template + UML 2.x sequence diagram notation (which Mermaid sequenceDiagram syntax tracks). Full catalog: [`docs/methodology/arch-scope.md`](../../../../docs/methodology/arch-scope.md).

Procedure:

1. **Per SUC in `system-use-cases.json#system_use_cases[]`**, emit two files: `<SUC-id>.mmd` (Mermaid sequence diagram) + `<SUC-id>.html` (Cockburn-style tabular view).
2. **Mermaid sequence diagram** mirrors the SUC's flow structure:
   - Participants: primary actor + each `component` mentioned in primary-flow steps + supporting actors
   - Primary flow: each step renders as a message from the step's actor to the next actor (sync `->>` or async `-)` based on cross-trust-boundary heuristic; integrations.json can refine if available)
   - Alternative flows: render as `alt` block with the condition as label
   - Exception flows: render as separate `alt` block (typically nested or following the primary alt)
   - Postconditions: render as `Note over` comments at the end
   - Preconditions: render as `Note over` comments at the start

   ```mermaid
   sequenceDiagram
     autonumber
     participant Customer
     participant OrderAPI as "Order API (CMP-0001)"
     participant OrderSvc as "Order Service (CMP-0002)"
     participant InventorySvc as "Inventory Service (CMP-0003)"
     participant PaymentSvc as "Payment Service (CMP-0004)"

     Note over Customer: Pre: authenticated; cart non-empty

     Customer->>OrderAPI: POST /orders (cart contents)
     OrderAPI->>OrderAPI: Validate schema + auth
     OrderAPI->>InventorySvc: Reserve inventory (IFC-0007)

     alt all items in stock
       InventorySvc-->>OrderAPI: OK
       OrderAPI->>PaymentSvc: Charge payment (IFC-0011)

       alt payment success
         PaymentSvc-->>OrderAPI: OK
         OrderAPI->>OrderSvc: Persist order
         OrderSvc-)+ Customer: OrderPlaced event
         OrderAPI-->>Customer: 201 Created (order_id)
       else payment failure
         PaymentSvc-->>OrderAPI: 402
         OrderAPI->>InventorySvc: Release reservation (compensating)
         OrderAPI-->>Customer: 402 Payment Required
       end
     else partial inventory (AF-1)
       InventorySvc-->>OrderAPI: 409 with available quantities
       OrderAPI-->>Customer: 409 Conflict
     end

     Note over Customer: Post (success): order placed; inventory held; payment captured
   ```

3. **HTML tabular view** uses the Cockburn template:

   ```
   ┌─────────────────────────────────────────────────────────────┐
   │ SUC-0001: PlaceOrder                                        │
   ├─────────────────────────────────────────────────────────────┤
   │ Primary Actor:        Customer                              │
   │ Supporting Actors:    PaymentGateway, InventoryService      │
   │ Scope:                OrderManagement                       │
   │ Level:                user-goal                             │
   │ Linked BUC Flows:     BUC-0001 (primary)                    │
   ├─────────────────────────────────────────────────────────────┤
   │ Trigger:                                                    │
   │ Customer submits the order-submission form.                 │
   ├─────────────────────────────────────────────────────────────┤
   │ Preconditions:                                              │
   │ • Customer is authenticated                                 │
   │ • Cart has at least one item                                │
   │ • Inventory service is reachable                            │
   ├─────────────────────────────────────────────────────────────┤
   │ Primary Flow:                                               │
   │ 1. Customer submits POST /orders with cart contents         │
   │ 2. System validates order schema + customer auth   [CMP-0001] │
   │ 3. System reserves inventory                       [CMP-0003 / IFC-0007] │
   │ ... (table continues with one row per step)                 │
   ├─────────────────────────────────────────────────────────────┤
   │ Alternative Flows:                                          │
   │ AF-1: Partial inventory available (triggers after step 3)   │
   │   Condition: Inventory service reports partial availability │
   │   3a.1. System returns 409 Conflict with available qty      │
   │   3a.2. Customer accepts partial OR aborts                  │
   ├─────────────────────────────────────────────────────────────┤
   │ Exception Flows:                                            │
   │ EF-1: Payment failure (triggers after step 4)               │
   │   Condition: Payment gateway returns failure                │
   │   4e.1. System releases inventory reservation [CMP-0003]    │
   │   4e.2. System returns 402 Payment Required                 │
   ├─────────────────────────────────────────────────────────────┤
   │ Postconditions:                                             │
   │ • On success: order persisted, inventory reserved, payment  │
   │   captured, OrderPlaced event published                     │
   │ • On payment failure: no order, no inventory, no charge     │
   ├─────────────────────────────────────────────────────────────┤
   │ Invariants:                                                 │
   │ • Inventory reservation + order creation are atomic OR have │
   │   compensating action on failure                            │
   ├─────────────────────────────────────────────────────────────┤
   │ Cross-references:                                           │
   │ Requirements: REQ-0001, REQ-0014                            │
   │ Components:   CMP-0001, CMP-0002, CMP-0003, CMP-0004        │
   │ Interfaces:   IFC-0007, IFC-0011                            │
   │ Entities:     Order (create), InventoryReservation (c/d),   │
   │               Payment (create)                              │
   └─────────────────────────────────────────────────────────────┘
   ```

   Render this as semantic HTML (table or definition-list), styled so it's printable and screen-readable. WCAG 2.1 AA compliant: every section has a heading, the structure is linearized for screen readers.

4. **Index `index.html`** lists every SUC with: ID, name, linked BUCs, primary-actor, flow-step count, alt-flow count, exception-flow count. Links to each SUC's HTML view and Mermaid file.

5. **BUC-coverage cross-reference**: in the index, show which BUC flows have SUCs (green dot) and which don't (yellow flag). Pulls from `coverage.json` if accessible.

**Dispatch mode hint:** *inline*. Pure transformation. For projects with > 20 SUCs, consider parallel emission.

## Outputs

| Output                | Path                                                                       |
| --------------------- | -------------------------------------------------------------------------- |
| SUC sequence diagrams | `<run-dir>/arch/render-system-use-cases/<SUC-id>.mmd` (one per SUC) |
| SUC tabular views     | `<run-dir>/arch/render-system-use-cases/<SUC-id>.html` (one per SUC) |
| Index                 | `<run-dir>/arch/render-system-use-cases/index.html`               |
| Shared stylesheet     | `<run-dir>/arch/render-system-use-cases/suc.css`                  |
| Bridge manifest       | `<run-dir>/arch/render-system-use-cases/manifest.json`            |
| Summary               | `<run-dir>/arch/render-system-use-cases/summary.md`               |

`manifest.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "arch/render-system-use-cases",
  "format": "both",
  "inputs": {
    "system_use_cases": "<run-dir>/.../system-use-cases.json",
    "component_set": "<run-dir>/.../component-set.json"
  },
  "outputs": [
    { "path": "SUC-0001.mmd", "format": "mermaid-sequenceDiagram", "canonical": true, "suc_id": "SUC-0001" },
    { "path": "SUC-0001.html", "format": "html5", "canonical": true, "suc_id": "SUC-0001" },
    { "path": "index.html", "format": "html5", "canonical": true }
  ],
  "stats": {
    "suc_count": 8,
    "total_primary_flow_steps": 47,
    "total_alternative_flows": 6,
    "total_exception_flows": 11,
    "average_flow_depth": 6.0
  }
}
```

`summary.md` is ≤ 100 words: SUC count, primary-flow step count, alt + exception flow counts, BUC-coverage flags.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **SUC references unknown component** — emit with placeholder participant + flag in manifest as `{ warning: "orphan_component_reference", suc_id, missing_id }`.
- **Empty SUC set** — emit empty index + summary; do not fail (early-stage projects legitimately have no SUCs yet).
- **`suc_id` parameter specifies unknown SUC** — fail with `{ error: "suc_not_found", id }`.

## Definition of Done

1. Each `.mmd` is valid Mermaid sequenceDiagram syntax.
2. Each `.html` is valid HTML5 + renders in any modern browser.
3. Every SUC in `system-use-cases.json` has both files (when `format=both`).
4. Sequence diagrams correctly use `alt`/`else` blocks for alternative + exception flows.
5. HTML views follow Cockburn template structure consistently.
6. Index links to every rendered SUC + reports BUC coverage.
7. Quality gate (`arch/governance-check`) can verify: every SUC has rendered files; sequence-diagram step count = SUC primary-flow step count + alt-flow steps + exception-flow steps; HTML view has all required Cockburn sections.

## Wave A bridge skill family

Authored as a Wave A addendum (2026-05-11) after `arch/system-use-cases` was added as a new spec skill. This brings the arch/ bridge-skill count from 4 to 5. Together with the original four (component-diagram, er-diagram, dependency-graph, sequence-diagrams) the arch/ bridge layer now covers iSAQB CPSA-F's primary view techniques **plus** OOSE's behavioral view.

The behavioral view (this skill) closes the loop on the "too abstracted" complaint for arch/ — a developer or designer running the full arch/ pipeline now sees:
- Structural views (component / data / dependency)
- Dynamic views (integration sequences)
- Behavioral views (system use cases) — this skill

All viewable directly in VS Code's Mermaid preview or in a browser.
