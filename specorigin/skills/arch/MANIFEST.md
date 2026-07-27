# `arch/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `specorigin/scripts/build-manifest.ts`. The `arch/planner` reads this slice rather than the full cross-scope MANIFEST so its prompt-cache prefix stays compact and stable across consultations.

## `arch/` skills

| Skill | Description | Status |
| --- | --- | --- |
| `arch/agent-topology` | The agent view for promptware targets — which agents exist, what each is responsible for, how work is dispatched and delegated, where contexts are isolated, and which tools each may call. Runs alongside component-design, never instead of it. | v5 (promptware) |
| `arch/architecture-recovery` | Interpretive as-found architecture — style and patterns in use, module concepts and technical vocabulary, cross-cutting solutions, and the specialities (in-house frameworks, convention deviations) newcomers trip over. | v1 |
| `arch/change-hotspots` | Git-history mining — churn hotspots, co-change coupling, recency-weighted risk concentration. Deterministic signal for where brownfield work and review attention should focus first. | v1 |
| `arch/clarification-handler` | Resolve outstanding architecture clarifications; update affected artifacts (component set, contracts, data model, fitness specs). | v1 |
| `arch/component-design` | Derive the system component set from a validated requirements set and BUCs. | v1 |
| `arch/context-architecture` | The context view for promptware targets — per-surface token budget, load order, what is eager vs on-demand, cache-prefix layout, memory and retrieval strategy, and eviction policy. The resource architecture of the context window. | v5 (promptware) |
| `arch/data-architecture` | Define the data model, ownership boundaries, persistence model, and consistency guarantees per component. | v1 |
| `arch/data-model-recovery` | Recover the as-found data model from schemas, migrations, and ORM definitions — entities, relationships, constraints, and where stored structure contradicts code assumptions. Brownfield counterpart of arch/data-architecture. | v1 |
| `arch/decision-record` | Author or update an Architecture Decision Record (ADR) for a non-trivial architectural choice. | v1 |
| `arch/dependency-graph` | Assemble and validate the component dependency graph; detect cycles and orphan components. | v1 |
| `arch/deployment-architecture` | The deployment view (fourth iSAQB view) — topology, environments, scaling and availability decisions, mapped from components and quality attributes onto the pinned deployment profile. Greenfield and brownfield as-found alike. | v1 |
| `arch/emit-api-specs` | Emit machine-readable API contract files (OpenAPI / AsyncAPI / Protobuf) from arch/interface-contract + system-use-cases + error-catalog + access-control-model. | v4 (bridge) |
| `arch/emit-fitness-tests` | Emit executable architecture-fitness-function tests (ArchUnit / NetArchTest / dependency-cruiser / custom) from arch/fitness-spec. Inline (templated emission). | v4 (bridge) |
| `arch/error-catalog` | Produce the project's system-wide error catalog — a unified taxonomy of error codes, semantic categories, HTTP status mappings, user messages, and recovery hints derived from interfaces + SUCs + threat-model. | v1.3 |
| `arch/fitness-spec` | Define fitness functions — measurable thresholds for architecture characteristics — derived from non-functional requirements. | v1 |
| `arch/governance-check` | Final gate for the arch/ scope. Coverage, ADR completeness, dependency-graph health, fitness coverage, and policy gates from configs/arch/. | v1 |
| `arch/integration-design` | Design external integration patterns — sync/async, retry, idempotency, error semantics — for boundary interfaces. | v1 |
| `arch/interface-contract` | Define interface contracts (sync/async, schemas) for every cross-component edge in the dependency graph. | v1 |
| `arch/interface-recovery` | Recover the as-found API surface — routes/endpoints/messages from code and configs, with auth expectations and consumer hints. Reverse of emit-api-specs; brownfield input for interface-contract alignment and integration work. | v1 |
| `arch/migration-plan` | As-found to to-be transition plan — strangler-style increments from architecture-recovery toward the selected target stack, each independently shippable with coexistence strategy and rollback. The bridge from discovery to transformation. | v1 |
| `arch/project-map` | Brownfield structural inventory — directory roles, entry points, module boundaries, build/test surfaces and their health. The "where is what" map every downstream skill navigates by. | v1 |
| `arch/quality-attributes` | Score the proposed architecture against the SpecOrigin architecture quality rubric. | v1 |
| `arch/render-component-diagram` | Render a component diagram (Mermaid flowchart, with optional C4 view) from the architecture component set + dependency graph + interface contracts. | v4 (bridge) |
| `arch/render-dependency-graph` | Render the component dependency graph as a Mermaid flowchart with cycle + orphan highlighting. | v4 (bridge) |
| `arch/render-er-diagram` | Render an entity-relationship diagram (Mermaid erDiagram syntax) from the architecture data model. | v4 (bridge) |
| `arch/render-sequence-diagrams` | Render sequence diagrams (Mermaid sequenceDiagram) per integration flow from integration design + interface contracts. | v4 (bridge) |
| `arch/render-system-use-cases` | Render System Use Cases as Mermaid sequence diagrams + HTML tabular views (Cockburn-style use-case templates), one per SUC. | v4 (bridge) |
| `arch/state-model` | Specify state machines for entities with non-trivial lifecycle — states, transitions, guards, side-effects — derived from the data model + SUC flows. | v1.3 |
| `arch/system-use-cases` | Derive OOSE-style System Use Cases (preconditions, primary flow, alternative + exception flows, postconditions) from BUCs + components + interfaces. The behavioral bridge between business intent (re/) and code generation (dev/). | v1.3 |
| `arch/tech-inventory` | Detect the stack from manifests and lockfiles — languages, frameworks, datastores, IAM, deployment. Facts only; emits a suggested project_description pinning for the ADR-004 profile resolver. Human confirms. | v1 |
| `arch/tech-selection` | Greenfield stack decision support — evaluate candidate technologies against requirements, quality attributes, and constraints; emit a reasoned recommendation + suggested project_description pinning + decision-record input. Proposes; the human pins. | v1 |

## Applicability

Skills below are **aspect-gated** (ADR-012 D3): applicable only when the project's effective tech profile declares the named aspect with a value other than `none`. Every skill not listed here is universally applicable.

Do not emit an action for a gated skill whose aspect is unmet. When the user's goal implies one, surface that it was skipped and why — a silent omission reads as "nothing to do here".

- `agent_runtime` — `arch/agent-topology`, `arch/context-architecture`

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `<framework-root>/specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
