# `arch/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `.specorigin/scripts/build-manifest.ts`. The `arch/planner` reads this slice rather than the full cross-scope MANIFEST so its prompt-cache prefix stays compact and stable across consultations.

## Planner

| Planner        | Description                                                                                                                                                             | Status |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `arch/planner` | Stateless planner for the architecture scope. Emits ordered action lists composed of `arch/*` skill invocations. Consults `sec/planner` on declared trigger conditions. | v1     |

## `arch/` skills

| Skill                           | Description                                                                                                                                                                                                                          | Status      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `arch/clarification-handler`    | Resolve outstanding architecture clarifications; update affected artifacts (component set, contracts, data model, fitness specs).                                                                                                    | v1          |
| `arch/component-design`         | Derive the system component set from a validated requirements set and BUCs.                                                                                                                                                          | v1          |
| `arch/data-architecture`        | Define the data model, ownership boundaries, persistence model, and consistency guarantees per component.                                                                                                                            | v1          |
| `arch/decision-record`          | Author or update an Architecture Decision Record (ADR) for a non-trivial architectural choice.                                                                                                                                       | v1          |
| `arch/dependency-graph`         | Assemble and validate the component dependency graph; detect cycles and orphan components.                                                                                                                                           | v1          |
| `arch/emit-api-specs`           | Emit machine-readable API contract files (OpenAPI / AsyncAPI / Protobuf) from arch/interface-contract + system-use-cases + error-catalog + access-control-model.                                                                     | v4 (bridge) |
| `arch/emit-fitness-tests`       | Emit executable architecture-fitness-function tests (ArchUnit / NetArchTest / dependency-cruiser / custom) from arch/fitness-spec. Inline (templated emission).                                                                      | v4 (bridge) |
| `arch/error-catalog`            | Produce the project's system-wide error catalog — a unified taxonomy of error codes, semantic categories, HTTP status mappings, user messages, and recovery hints derived from interfaces + SUCs + threat-model.                     | v1.3        |
| `arch/fitness-spec`             | Define fitness functions — measurable thresholds for architecture characteristics — derived from non-functional requirements.                                                                                                        | v1          |
| `arch/governance-check`         | Final gate for the arch/ scope. Coverage, ADR completeness, dependency-graph health, fitness coverage, and policy gates from configs/arch/.                                                                                          | v1          |
| `arch/integration-design`       | Design external integration patterns — sync/async, retry, idempotency, error semantics — for boundary interfaces.                                                                                                                    | v1          |
| `arch/interface-contract`       | Define interface contracts (sync/async, schemas) for every cross-component edge in the dependency graph.                                                                                                                             | v1          |
| `arch/quality-attributes`       | Score the proposed architecture against the SpecOrigin architecture quality rubric.                                                                                                                                                  | v1          |
| `arch/render-component-diagram` | Render a component diagram (Mermaid flowchart, with optional C4 view) from the architecture component set + dependency graph + interface contracts.                                                                                  | v4 (bridge) |
| `arch/render-dependency-graph`  | Render the component dependency graph as a Mermaid flowchart with cycle + orphan highlighting.                                                                                                                                       | v4 (bridge) |
| `arch/render-er-diagram`        | Render an entity-relationship diagram (Mermaid erDiagram syntax) from the architecture data model.                                                                                                                                   | v4 (bridge) |
| `arch/render-sequence-diagrams` | Render sequence diagrams (Mermaid sequenceDiagram) per integration flow from integration design + interface contracts.                                                                                                               | v4 (bridge) |
| `arch/render-system-use-cases`  | Render System Use Cases as Mermaid sequence diagrams + HTML tabular views (Cockburn-style use-case templates), one per SUC.                                                                                                          | v4 (bridge) |
| `arch/state-model`              | Specify state machines for entities with non-trivial lifecycle — states, transitions, guards, side-effects — derived from the data model + SUC flows.                                                                                | v1.3        |
| `arch/system-use-cases`         | Derive OOSE-style System Use Cases (preconditions, primary flow, alternative + exception flows, postconditions) from BUCs + components + interfaces. The behavioral bridge between business intent (re/) and code generation (dev/). | v1.3        |

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
