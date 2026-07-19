---
name: arch-state-model
description: Specify state machines for entities with non-trivial lifecycle — states, transitions, guards, side-effects — derived from the data model + SUC flows.
metadata:
  canonical_name: arch/state-model
  produces:
  - arch/state-model/coverage.json
  - arch/state-model/state-models.json
  kind: capability
  exec: llm
---
# `arch/state-model`

## When to Use

Use this skill to author the project's `StateModels` — explicit state machines for every entity with a non-trivial lifecycle (orders progress new → placed → fulfilled → shipped → delivered; accounts go registered → verified → active → suspended → closed; subscriptions go trial → active → past-due → canceled). Each state machine declares states, allowed transitions, guards, and side-effects.

Position: after `arch/data-architecture` + `arch/system-use-cases`; before `arch/fitness-spec` (which derives state-coverage fitness functions). Consumed by `dev/emit-business-logic`, `dev/emit-data-access`, `dev/emit-worker`, `dev/emit-state` (Wave B), and `qa/emit-tests`.

Why it exists: without explicit state models, state-driven entities have no canonical lifecycle declaration. SUC primary flows imply transitions; `data-model.json` may have a `status` attribute; but the full transition graph (which transitions are legal, what triggers them, what side-effects fire) is implicit. AI-assisted code generation can't reliably reconstruct it.

Skip this skill (or emit an empty StateModels artifact) when all entities are simple CRUD records with no meaningful lifecycle. Most projects of any complexity have at least 2-3 stateful entities.

## Prerequisites

- `parameters.run_id`
- `parameters.data_model_path` — `DataModel` (identifies entities)
- `parameters.system_use_cases_path` — `SystemUseCaseSet` (SUC flow steps imply transitions)
- `parameters.bucs_path` — `BUCSet` (BUC lifecycle stages provide hints)

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary references: UML 2.x state machines; David Harel's *Statecharts: A Visual Formalism for Complex Systems* (1987) for hierarchical-state notation when needed. Full catalog: `docs/methodology/arch-scope.md`.

Procedure:

1. **Identify stateful entities.** An entity is stateful if any of:
   - Its `data-model.json` definition has a `status`-style attribute with multiple discrete values
   - It appears as an `data_entity_modified` in multiple SUCs with different `operation` types
   - Its BUC primary flow has multiple stages affecting the same entity
   - Skipping criteria: entities created and read but never updated mid-lifecycle are CRUD, not stateful
2. **For each stateful entity, derive a `StateModel`:**
   - `entity` — entity name (matches `data-model.json` entry)
   - `initial_state` — state on creation
   - `terminal_states[]` — states from which no outbound transitions exist (canceled, completed, archived)
   - `states[]` — each state: `name`, `description`, `invariants[]` (what must hold while in this state), `is_terminal`
   - `transitions[]` — each transition:
     - `id` — `TRN-N` per entity
     - `from_state`
     - `to_state`
     - `trigger` — event or SUC step that fires the transition (cite SUC id + step number when applicable)
     - `guard` — predicate that must hold for transition to be legal (e.g. `payment.status == "captured"`)
     - `side_effects[]` — what happens on transition (publish event, decrement counter, send notification)
3. **Hierarchical states (optional, when needed).** For complex entities (orders with sub-states like `awaiting-payment` and `awaiting-fulfillment` inside `placed`), use Harel statecharts: a parent state contains child states; transitions can exit the parent or transition between siblings. Indicate via `parent_state` field on child state entries.
4. **SUC cross-references.** Every transition's `trigger` cites the SUC + step that fires it. SUCs without a corresponding transition surface as `clarifications_needed[]` (either the SUC implies a transition that the state model is missing, or the entity isn't actually stateful in that flow).
5. **Anti-explosion guard.** Entities with > 20 states or > 50 transitions usually mean either (a) the entity should be decomposed, or (b) the model has been over-specified. Surface as a clarification.
6. **Reachability check.** Every non-initial, non-terminal state must be reachable from `initial_state` via some transition path. Unreachable states are dead code; flag them.

**Dispatch mode hint:** *light* per entity; *heavy* overall when entity count > 5 (parallel replicas per entity pay off).

## Outputs

| Output       | Path                                                                |
| ------------ | ------------------------------------------------------------------- |
| State models | `<run-dir>/arch/state-model/state-models.json`            |
| Coverage map | `<run-dir>/arch/state-model/coverage.json`                |
| Summary      | `<run-dir>/arch/state-model/summary.md`                   |

`state-models.json` shape:

```json
{
  "run_id": "...",
  "state_models": [{
    "entity": "Order",
    "initial_state": "new",
    "terminal_states": ["delivered", "canceled"],
    "states": [
      { "name": "new", "description": "Created but not yet submitted", "invariants": ["payment is null"], "is_terminal": false },
      { "name": "placed", "description": "Submitted and inventory reserved", "invariants": ["payment is not null", "inventory_reservation_id is not null"], "is_terminal": false },
      { "name": "delivered", "description": "Order received by customer", "invariants": [], "is_terminal": true },
      { "name": "canceled", "description": "Order canceled before delivery", "invariants": [], "is_terminal": true }
    ],
    "transitions": [{
      "id": "TRN-1",
      "from_state": "new",
      "to_state": "placed",
      "trigger": "SUC-0001 step 5 (Persist order)",
      "guard": "all inventory reserved AND payment captured",
      "side_effects": ["publish OrderPlaced event"]
    }]
  }]
}
```

`coverage.json` shape: `{ entity_coverage: [...], orphan_transitions: [], unreachable_states: [] }`.

`summary.md` is ≤ 150 words: stateful entity count; per-entity state + transition counts; orphan/unreachable flags.

## Error Handling

- **Inputs missing or schema-invalid** — fail.
- **Transition references unknown state** — fail.
- **Unreachable non-terminal state** — emit but flag in `coverage.json#unreachable_states`. Not necessarily fatal; may indicate state planned for future use.
- **SUC implies transition not in model** — emit but flag in `clarifications_needed[]`.
- **Cycle including all terminal states** — fail (terminal states by definition have no outbound transitions).

## Definition of Done

1. Every stateful entity has a `StateModel` (or is flagged "stateless intentionally" in coverage).
2. Every state has `name` + `description` + `invariants` + `is_terminal`.
3. Every transition has `from_state` + `to_state` + `trigger` + `guard` + `side_effects`.
4. Every transition's `trigger` references a SUC step (or is flagged as autonomous-system transition).
5. Reachability check passes for every state model.
6. `state-models.json` validates against the (Phase 2+) `StateModelSet` schema.

## Downstream consumers

- `dev/emit-business-logic` (Wave B) — state machines drive aggregate-method generation (each transition becomes a method)
- `dev/emit-data-access` (Wave B) — state column + transition-validation logic in repository
- `dev/emit-worker` (Wave B) — event handlers fire transitions
- `dev/emit-state` (Wave B) — FE state machines mirror BE state where applicable
- `qa/emit-tests` (Wave B) — generates transition-coverage tests
- Bridge skill `arch/render-state-diagrams` (future Wave A addendum) — Mermaid stateDiagram per entity
