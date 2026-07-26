---
name: arch-system-use-cases
description: Derive OOSE-style System Use Cases (preconditions, primary flow, alternative + exception flows, postconditions) from BUCs + components + interfaces. The behavioral bridge between business intent (re/) and code generation (dev/).
metadata:
  canonical_name: arch/system-use-cases
  produces:
  - arch/system-use-cases/coverage.json
  - arch/system-use-cases/system-use-cases.json
  promotes_to: system-use-cases
  kind: capability
  exec: llm
---
# `arch/system-use-cases`

## When to Use

Use this skill to author the project's `SystemUseCaseSet` — OOSE-style System Use Cases (SUCs) that describe **how the system fulfills business intent step-by-step**. Each SUC sits between a Business Use Case (from `re/business-use-cases`) and the interface contracts that realize it (`arch/interface-contract`), giving every downstream code-generation skill a concrete behavioral specification to consume.

Position: after `arch/component-design` + `arch/data-architecture` + `arch/interface-contract` are complete; before `arch/fitness-spec` and `arch/integration-design` (both consume SUCs).

Why this skill exists: the framework's `re/business-use-cases` describes user-level intent ("Customer places an order"); arch/'s `interface-contract` describes wire-level signatures (POST /orders → 201 / 4xx / 5xx). The behavioral middle — *when this endpoint is called, what does the system do step-by-step, what can go wrong, what state changes happen* — was missing. SUCs are that middle. Without them, `dev/emit-api` and `dev/emit-business-logic` have to invent endpoint behavior from indirect signals.

Do **not** use this skill to:
- Re-author BUCs (those are re/ scope; SUCs reference BUCs, not duplicate them)
- Author UI flow descriptions (that's `ux/journey-map` + `ux/clickdummy-spec`)
- Specify wire formats (that's `arch/interface-contract`)
- Specify QA test scenarios (that's `qa/acceptance-criteria` — which *consumes* SUCs)

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.bucs_path` — `BUCSet` (from `re/business-use-cases`).
- `parameters.component_set_path` — `ComponentSet` (from `arch/component-design`).
- `parameters.interfaces_path` — `InterfaceContracts` (from `arch/interface-contract`).
- `parameters.data_model_path` — `DataModel` (from `arch/data-architecture`).
- `parameters.scope[]` (optional) — BUC ids or names to derive SUCs for. Default: all primary BUC flows + critical alternative flows.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: OOSE Use Cases (Jacobson, Booch, Rumbaugh 1992); cross-referenced by Cockburn's *Writing Effective Use Cases* (2001) for the structured-template approach (primary actor, scope, level, preconditions, primary flow, extensions). Use-case granularity is **system-level** (Cockburn's "sea level"): each SUC represents a single user-system interaction goal achievable in one session. Full catalog + supplementary references: `docs/methodology/arch-scope.md`.

Procedure:

1. **Identify SUC candidates from BUC flows.** Each BUC primary flow → one or more SUCs. A BUC like "Customer places an order" might decompose into SUCs `PlaceOrder` (the order-creation interaction) + `ReviewOrderHistory` (the listing interaction) + `CancelOrder` (the cancellation interaction). Aim for one SUC per discrete user-system goal.
2. **For each SUC, populate the OOSE-style structure:**
   - `id` — `SUC-<NNNN>` allocated sequentially.
   - `name` — verb-noun imperative (`PlaceOrder`, `AuthenticateUser`, `GenerateReport`).
   - `linked_buc_flows[]` — array of `{ buc_id, flow_name }` references.
   - `primary_actor` — the actor initiating the interaction (typically from BUC's actors).
   - `supporting_actors[]` — other actors or external systems involved.
   - `scope` — the system or subsystem boundary (typically the application name + a sub-scope if applicable).
   - `level` — `user-goal | system | sub-function` (Cockburn's level taxonomy).
   - `trigger` — the initiating event (e.g. "Customer submits the order-submission form").
   - `preconditions[]` — assertions that MUST hold before the SUC starts (auth state, data state, system state).
3. **Primary flow.** Ordered steps describing the success path:
   - Each step has: `step` (number or letter), `actor` (Customer / System / ExternalSystem), `action` (the operation performed), and optional cross-references:
     - `component` — `CMP-XXXX` performing the action
     - `interface` — `IFC-XXXX` the action invokes
     - `data_entity` — entity touched, with operation (read / create / update / delete)
   - Each step is a single, observable operation. Don't combine "validate then persist" into one step — they're two.
4. **Alternative flows.** Decision points where the primary flow branches based on data or state:
   - `id` — `AF-N` per SUC.
   - `name` — short description.
   - `triggers_after_step` — the primary-flow step number that's the decision point.
   - `condition` — the predicate (e.g. "Customer's inventory exceeds available stock").
   - `steps[]` — ordered alternative steps (numbering: `Na.1`, `Na.2`, …).
   - `rejoins_primary_flow_at` — optional; some alternatives rejoin (e.g. step Na.3 → primary step N+1), some terminate.
5. **Exception flows.** Failure handling:
   - Same shape as alternative flows but for *errors* not branches.
   - Include compensating actions when state has been changed (e.g. "release inventory reservation").
6. **Postconditions.** What's true when the SUC completes — separately for success path and each exception flow.
7. **Invariants.** Constraints that must hold throughout (e.g. "Inventory reservation and order creation are atomic OR have compensating action on failure").
8. **Cross-references.** Compute and record:
   - `addresses_requirements[]` — `REQ-XXXX` ids the SUC's behavior satisfies (derive from linked BUC's owned requirements).
   - `components_touched[]` — `CMP-XXXX` ids from primary-flow steps.
   - `interfaces_used[]` — `IFC-XXXX` ids.
   - `data_entities_modified[]` — entity names + operations.
9. **Coverage check.** Every BUC primary flow has at least one SUC. Surface any uncovered BUC as a `clarifications_needed[]` entry.
10. **Granularity guard.** A SUC with > 15 primary-flow steps usually means it should be decomposed into multiple SUCs. Surface as clarification rather than padding.

**Dispatch mode hint:** *heavy* on inputs with > 5 BUCs; SUC derivation requires global reasoning over BUCs + components + interfaces. Parallel replicas don't pay off (BUC interdependencies make per-BUC isolation lossy).

## Outputs

| Output                 | Path                                                                  |
| ---------------------- | --------------------------------------------------------------------- |
| System use case set    | `<run-dir>/arch/system-use-cases/system-use-cases.json`      |
| Coverage map (BUC→SUC) | `<run-dir>/arch/system-use-cases/coverage.json`              |
| Summary                | `<run-dir>/arch/system-use-cases/summary.md`                 |

`system-use-cases.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "system_use_cases": [{
    "id": "SUC-0001",
    "name": "PlaceOrder",
    "linked_buc_flows": [{ "buc_id": "BUC-0001", "flow_name": "primary" }],
    "primary_actor": "Customer",
    "supporting_actors": ["PaymentGateway", "InventoryService"],
    "scope": "OrderManagement",
    "level": "user-goal",
    "trigger": "Customer submits the order-submission form",
    "preconditions": [
      "Customer is authenticated",
      "Customer's cart has at least one item",
      "Inventory service is reachable"
    ],
    "primary_flow": [
      { "step": 1, "actor": "Customer", "action": "Submits POST /orders with cart contents" },
      { "step": 2, "actor": "System", "action": "Validates order schema + customer auth",
        "component": "CMP-0001" },
      { "step": 3, "actor": "System", "action": "Reserves inventory for each line item",
        "component": "CMP-0003", "interface": "IFC-0007" },
      { "step": 4, "actor": "System", "action": "Charges payment",
        "component": "CMP-0004", "interface": "IFC-0011" },
      { "step": 5, "actor": "System", "action": "Persists order",
        "component": "CMP-0002", "data_entity": "Order", "operation": "create" },
      { "step": 6, "actor": "System", "action": "Publishes OrderPlaced event",
        "component": "CMP-0002" },
      { "step": 7, "actor": "System", "action": "Returns 201 Created with order ID",
        "component": "CMP-0001" }
    ],
    "alternative_flows": [{
      "id": "AF-1",
      "name": "Partial inventory available",
      "triggers_after_step": 3,
      "condition": "Inventory service reports partial availability for one or more items",
      "steps": [
        { "step": "3a.1", "actor": "System", "action": "Returns 409 Conflict with available quantities" },
        { "step": "3a.2", "actor": "Customer", "action": "Accepts partial fulfillment OR aborts" }
      ],
      "rejoins_primary_flow_at": null
    }],
    "exception_flows": [{
      "id": "EF-1",
      "name": "Payment failure",
      "triggers_after_step": 4,
      "condition": "Payment gateway returns failure",
      "steps": [
        { "step": "4e.1", "actor": "System", "action": "Releases inventory reservation",
          "component": "CMP-0003", "interface": "IFC-0007" },
        { "step": "4e.2", "actor": "System", "action": "Returns 402 Payment Required",
          "component": "CMP-0001" }
      ]
    }],
    "postconditions": [
      { "scenario": "success",
        "assertion": "Order persisted with status=PLACED; inventory reserved; payment captured; OrderPlaced event published" },
      { "scenario": "payment-failure",
        "assertion": "No order persisted; no inventory held; no charge to customer" }
    ],
    "invariants": [
      "Inventory reservation and order creation are atomic OR have compensating action on failure"
    ],
    "addresses_requirements": ["REQ-0001", "REQ-0014"],
    "components_touched": ["CMP-0001", "CMP-0002", "CMP-0003", "CMP-0004"],
    "interfaces_used": ["IFC-0007", "IFC-0011"],
    "data_entities_modified": [
      { "entity": "Order", "operations": ["create"] },
      { "entity": "InventoryReservation", "operations": ["create", "delete"] },
      { "entity": "Payment", "operations": ["create"] }
    ]
  }]
}
```

`coverage.json` shape: `{ buc_to_sucs: [{ buc_id, flow_name, suc_ids: [...] }], uncovered_buc_flows: [{ buc_id, flow_name, reason }] }`.

`summary.md` is ≤ 200 words: SUC count; per-BUC coverage; average primary-flow step count; alternative + exception flow counts; any uncovered BUCs flagged.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **SUC primary flow references unknown component / interface / entity** — fail with `{ error: "orphan_reference", suc_id, missing_id }`. SUCs depend on arch artifacts being consistent.
- **BUC primary flow with no SUC** — emit but flag in `coverage.json#uncovered_buc_flows[]`. Don't block; some BUCs may be intentionally not-yet-implemented.
- **SUC with > 15 primary-flow steps** — emit with a `partial_with_clarifications` status and a clarifications_needed entry suggesting decomposition.
- **Exception flow with state changes but no compensating action** — emit but flag (the SUC has an integrity risk).

## Definition of Done

1. Every BUC primary flow in scope has at least one SUC (or is explicitly flagged uncovered).
2. Every SUC primary-flow step has an `actor` + `action` populated; system steps cite the `component` performing them.
3. Every SUC declares preconditions + postconditions + at least one exception flow (no-failure SUCs are suspect — surface as clarification).
4. Cross-references (`components_touched`, `interfaces_used`, `data_entities_modified`) are computed and validated against the input arch artifacts.
5. `system-use-cases.json` validates against the (Phase 2+) `SystemUseCaseSet` schema.
6. `coverage.json` lists every BUC flow + the SUCs covering it (or flags uncovered).
7. `summary.md` is ≤ 200 words and includes BUC-coverage percentage.

## Downstream consumers

Many skills consume SUCs:

- **`arch/fitness-spec`** — derives per-step latency budgets + per-flow availability targets
- **`arch/integration-design`** — confirms every external-system reference in SUC flows has an integration design
- **`qa/acceptance-criteria`** — derives Given-When-Then test scenarios from primary + alternative + exception flows
- **`dev/emit-api`** *(Wave B)* — generates endpoint code that matches the SUC's primary flow + handles its exception flows
- **`dev/emit-business-logic`** *(Wave B)* — generates domain-service code that orchestrates SUC steps
- **`qa/emit-tests`** *(Wave B)* — generates behavioral tests covering all SUC flow paths
- **`arch/render-system-use-cases`** — renders SUCs as Mermaid sequence diagrams + tabular HTML view

This skill is a structural keystone: it provides the behavioral middle between BUCs and interface contracts that downstream code-emission consumes.
