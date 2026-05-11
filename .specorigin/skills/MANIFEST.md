# SpecOrigin cross-scope manifest

The meta-orchestrator and scope-planners read this file to discover what is available without pre-loading every planner spec or SKILL.md body. **Name + one-line description per entry.** Detailed bodies are loaded only when needed.

The manifest is the lightweight discovery surface; chaining logic lives in planners, not here.

**Per-scope slices:** for prompt-cache Tier 2 reuse (per [ADR-005](../../docs/decisions/ADR-005-prompt-cache-strategy.md)), per-scope slice manifests live at `.specorigin/skills/<scope>/MANIFEST.md`. Each scope-planner reads its own slice rather than this cross-scope index.

**Profiles:** customization artifacts for industry + technology + delivery axes are catalogued in [`profiles/MANIFEST.md`](../profiles/MANIFEST.md). Planners read project pinning from `.specorigin/configs/project.yaml` and inject `parameters.industry_profile_path` / `parameters.tech_profile_path` / `parameters.delivery_profile_path` into actions whose skills declare profile sensitivity.

## Planners

| Planner        | Description                                                                                                                                                                                                               | Status |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `re/planner`   | Stateless planner for the requirements-engineering scope. Emits ordered action lists composed of `re/*` skill invocations. Consults `sec/planner` on declared trigger conditions.                                         | v1     |
| `arch/planner` | Stateless planner for the architecture scope. Emits ordered action lists composed of `arch/*` skill invocations. Consults `sec/planner` on declared trigger conditions.                                                   | v1     |
| `sec/planner`  | Stateless planner for the security scope. Primary planner for standalone security reviews; consulted from re/ and arch/ on declared trigger conditions.                                                                   | v1     |
| `dev/planner`  | Stateless planner for the development scope. Emits ordered action lists composed of `dev/*` skill invocations. Consults `arch/planner` on architectural-precommit triggers and `sec/planner` on security-design triggers. | v2     |
| `qa/planner`   | Stateless planner for the quality-assurance scope. Emits ordered action lists composed of `qa/*` skill invocations. Consults `dev/planner` for implementation surface and `sec/planner` for security-test triggers.       | v2     |
| `ux/planner`   | Stateless planner for the user-experience scope. Emits ordered action lists composed of `ux/*` skill invocations. Consults `re/planner`, `arch/planner`, `qa/planner` on declared triggers.                               | v3     |
| `pm/planner`   | Stateless planner for the project-management scope. Emits ordered action lists composed of `pm/*` skill invocations. Consults all v1+v2 planners on cross-cutting triggers.                                               | v3     |

## Skills

### `re/` — requirements engineering

| Skill                      | Description                                                                                                                                           | Status |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `re/business-use-cases`    | Derive Business Use Cases from a validated RequirementsSet.                                                                                           | v1     |
| `re/change-request`        | Process a change request against an existing RequirementsSet; emit a proposed delta with traceability and a previewed post-CR set.                    | v1.1   |
| `re/clarification-handler` | Resolve outstanding ambiguities flagged by validation; update the RequirementsSet.                                                                    | v1     |
| `re/extract-requirements`  | Extract structured requirements from source documents (PDFs, transcripts, brownfield baselines).                                                      | v1     |
| `re/governance-check`      | Final gate for the re/ scope. Completeness, traceability, and policy gates from configs/re/.                                                          | v1     |
| `re/intake-triage`         | Triage incoming source documents — classify by type, complexity, and extraction-readiness; emit routing recommendations.                              | v1.2   |
| `re/quality-scorer`        | Score a RequirementsSet against the SpecOrigin RE quality rubric.                                                                                     | v1     |
| `re/reverse-engineering`   | Extract implicit requirements from an existing source-code base — observed behaviors, contracts, and constraints that documentation does not capture. | v1.2   |
| `re/validate-requirements` | Apply the SpecOrigin requirements-validation rule set to a RequirementsSet; emit a defect list.                                                       | v1     |

### `arch/` — architecture

| Skill                           | Description                                                                                                                                                                                                                          | Status      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `arch/clarification-handler`    | Resolve outstanding architecture clarifications; update affected artifacts (component set, contracts, data model, fitness specs).                                                                                                    | v1          |
| `arch/component-design`         | Derive the system component set from a validated requirements set and BUCs.                                                                                                                                                          | v1          |
| `arch/data-architecture`        | Define the data model, ownership boundaries, persistence model, and consistency guarantees per component.                                                                                                                            | v1          |
| `arch/decision-record`          | Author or update an Architecture Decision Record (ADR) for a non-trivial architectural choice.                                                                                                                                       | v1          |
| `arch/dependency-graph`         | Assemble and validate the component dependency graph; detect cycles and orphan components.                                                                                                                                           | v1          |
| `arch/emit-api-specs`           | Emit machine-readable API contract files (OpenAPI / AsyncAPI / Protobuf) from arch/interface-contract + system-use-cases + error-catalog + access-control-model.                                                                     | v4 (bridge) |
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

### `sec/` — security

| Skill                      | Description                                                                                                                                                                                                                | Status |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `sec/access-control-model` | Specify the project's explicit access-control model — actors, roles, permissions, role-to-permission matrix, and per-resource access rules — derived from BUC actors + interfaces + SUC actor-action pairs + threat-model. | v1.3   |
| `sec/compliance-check`     | Verify named regulatory frameworks (GDPR, HIPAA, PCI-DSS, SOC2, ISO27001) are addressed by the upstream artifacts; emit gap report.                                                                                        | v1     |
| `sec/policy-check`         | Apply organizational and security policies (encryption, secrets-handling, deployment) to upstream artifacts; emit policy violations.                                                                                       | v1     |
| `sec/sast-wrapper`         | Run static application security testing (SAST) tools over a source tree; normalize findings to the SpecOrigin shape.                                                                                                       | v1     |
| `sec/sca-wrapper`          | Run software composition analysis (SCA) over a project's dependency manifests; normalize CVE findings to the SpecOrigin shape.                                                                                             | v1     |
| `sec/secret-scan`          | Scan source trees for hardcoded credentials, tokens, and other secrets via wrapped tooling.                                                                                                                                | v1     |
| `sec/threat-model`         | STRIDE-based threat model over the component graph and data flows.                                                                                                                                                         | v1     |

### `dev/` — development

| Skill                       | Description                                                                                                                                                                                                                                              | Status      |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `dev/clarification-handler` | Resolve outstanding development-scope clarifications; update affected dev/ artifacts with traceability.                                                                                                                                                  | v2          |
| `dev/code-review-policy`    | Establish review standards (mandatory checks, reviewer requirements, change-size policy) consistent with project quality attributes.                                                                                                                     | v2          |
| `dev/coding-standard`       | Establish the project's coding standards (language conventions, formatting, lint rules) consistent with the architecture's quality attributes.                                                                                                           | v2          |
| `dev/decompose-tasks`       | Decompose work units from the PRP into implementable tasks (≤ 1-day granularity).                                                                                                                                                                        | v2          |
| `dev/dependency-policy`     | Codify dependency management — allowlist, version pinning, update cadence, license guard.                                                                                                                                                                | v2          |
| `dev/emit-api`              | Emit API endpoint code (REST / gRPC / GraphQL) from arch/interface-contract + system-use-cases + error-catalog + access-control-model. Subagent-delegated per ADR-006 Option B; brief.md is the canonical artifact.                                      | v4 (bridge) |
| `dev/emit-business-logic`   | Emit domain logic / services / use-case orchestration code from system-use-cases + state-models + components. The "what the system does" implementation — orchestrations across data, integrations, and events. Subagent-delegated per ADR-006 Option B. | v4 (bridge) |
| `dev/emit-data-access`      | Emit repository / ORM / query code from data-model + state-models. The "how data is stored and retrieved" tier. Subagent-delegated per ADR-006 Option B.                                                                                                 | v4 (bridge) |
| `dev/emit-lib`              | Emit cross-side shared library code — types / DTOs / validation schemas / enums / shared utilities consumed by both FE and BE. Inline (templated emission; no subagent).                                                                                 | v4 (bridge) |
| `dev/emit-state`            | Emit FE state-management code (Redux / Zustand / Pinia / Signals / Compose state holders / SwiftUI ObservableObjects) from state-models + interactions + IA. Subagent-delegated per ADR-006 Option B.                                                    | v4 (bridge) |
| `dev/emit-ui`               | Emit reusable UI component code (buttons, modals, cards, form fields) — the building blocks shared across views — from interactions + accessibility-spec + content-strategy. Subagent-delegated per ADR-006 Option B.                                    | v4 (bridge) |
| `dev/emit-view`             | Emit top-level view / screen / page code (web pages, mobile screens, desktop windows) from wireframes + IA + content-strategy + interactions. Subagent-delegated per ADR-006 Option B.                                                                   | v4 (bridge) |
| `dev/emit-worker`           | Emit background-job / async-consumer / scheduled-task code from integrations + system-use-cases + state-models + error-catalog. Subagent-delegated per ADR-006 Option B.                                                                                 | v4 (bridge) |
| `dev/error-handling-policy` | Codify structured error patterns aligned to interface contracts and observability design.                                                                                                                                                                | v2          |
| `dev/governance-check`      | Final gate for the dev/ scope. PRP coverage, task traceability, policy completeness, and configured policy gates from configs/dev/.                                                                                                                      | v2          |
| `dev/observability-design`  | Define logging, metrics, and tracing requirements derived from fitness functions and component responsibilities.                                                                                                                                         | v2          |
| `dev/refine-prp`            | Derive a Project Resource Plan (work units, dependencies, effort estimates) from architecture artifacts.                                                                                                                                                 | v2          |
| `dev/scaffold-project`      | Emit the project's skeleton — build config, source/test directory structure, lint + formatter + type-check config, package manifests — per the resolved tech profile + dev coding-standard + dependency-policy.                                          | v4 (bridge) |
| `dev/test-strategy`         | Outline the project's test approach (levels, ratios, tooling) consistent with the architecture's quality attributes.                                                                                                                                     | v2          |

### `qa/` — quality assurance

| Skill                      | Description                                                                                                                                     | Status |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `qa/acceptance-criteria`   | Derive testable acceptance criteria for each BUC using Given-When-Then or rule-table patterns.                                                  | v2     |
| `qa/clarification-handler` | Resolve outstanding QA-scope clarifications; update affected qa/ artifacts with traceability.                                                   | v2     |
| `qa/coverage-analysis`     | Analyze test-case coverage against requirements, BUCs, components, interfaces, fitness functions; surface gaps.                                 | v2     |
| `qa/governance-check`      | Final gate for the qa/ scope. Coverage thresholds, criterion completeness, regression-set health, configured policy gates from configs/qa/.     | v2     |
| `qa/regression-set`        | Select the regression test subset based on risk, change impact, and coverage criticality.                                                       | v2     |
| `qa/test-cases`            | Author concrete test cases against the test plan and acceptance criteria; cover positive, alternative, exception, and negative paths.           | v2     |
| `qa/test-data-strategy`    | Define test-data approach (fixtures, generation, masking, lifecycle) consistent with privacy and security policies.                             | v2     |
| `qa/test-plan`             | Derive the project's test plan (scope, levels, entry/exit criteria, environment) from upstream requirements, components, and dev test-strategy. | v2     |

### `ux/` — user experience

| Skill                         | Description                                                                                                                                                                                | Status      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `ux/accessibility-spec`       | Specify WCAG-aligned accessibility requirements per component / interaction.                                                                                                               | v3          |
| `ux/clarification-handler`    | Resolve outstanding UX-scope clarifications; update affected ux/ artifacts with traceability.                                                                                              | v3          |
| `ux/clickdummy-spec`          | Specify clickable prototype scenarios (click paths, transitions, state changes) per journey for usability testing.                                                                         | v3          |
| `ux/content-strategy`         | Specify the project's content strategy — voice, tone, terminology, microcopy patterns, error-message style, empty-state language — derived from personas + IA + accessibility constraints. | v3.1        |
| `ux/governance-check`         | Final gate for the ux/ scope. Persona evidence, journey coverage, IA traceability, accessibility coverage, configured policy gates from configs/ux/.                                       | v3          |
| `ux/information-architecture` | Define the information architecture (taxonomy, navigation, content model) anchored on BUCs and personas.                                                                                   | v3          |
| `ux/interaction-design`       | Specify interaction patterns and component states for user-facing components.                                                                                                              | v3          |
| `ux/journey-map`              | Map end-to-end user journeys derived from BUCs + personas, including pain points, opportunities, and emotional arc.                                                                        | v3          |
| `ux/personas`                 | Synthesize personas from research findings + requirements; ground each persona in evidence, not stereotypes.                                                                               | v3          |
| `ux/render-clickdummy`        | Render a clickable static-site clickdummy from clickdummy-spec scenarios, with hash-route navigation through the rendered wireframes.                                                      | v4 (bridge) |
| `ux/render-ia-tree`           | Render the information architecture as a Mermaid tree diagram + HTML sitemap with content-type annotations.                                                                                | v4 (bridge) |
| `ux/render-journey-maps`      | Render journey maps as visual swim-lane diagrams (Mermaid journey + HTML emotion timeline) showing phases, steps, pain points, opportunities, and emotional arc per persona.               | v4 (bridge) |
| `ux/render-wireframes`        | Render low-fidelity HTML+CSS wireframe pages from the wireframe specifications, one viewable page per wireframe spec, with responsive breakpoints honored.                                 | v4 (bridge) |
| `ux/research-plan`            | Plan user research (interviews, observations, surveys, card sorts) tied to BUC actors and research questions.                                                                              | v3          |
| `ux/usability-test-plan`      | Plan usability testing against acceptance criteria, journey maps, and personas; emit a structured test plan + recruitment + tasks.                                                         | v3          |
| `ux/wireframe-spec`           | Specify low-fidelity wireframes (page-level layout, content blocking, navigation placement) per IA entry point and interaction.                                                            | v3          |

### `pm/` — project management

| Skill                      | Description                                                                                                                                               | Status |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `pm/charter`               | Author the project charter (purpose, scope, stakeholders, communication plan, high-level objectives).                                                     | v3     |
| `pm/clarification-handler` | Resolve outstanding PM-scope clarifications; update affected pm/ artifacts with traceability.                                                             | v3     |
| `pm/decision-log`          | Record project-management decisions (process changes, scope adjustments, vendor selections, escalation outcomes) with rationale and outcome traceability. | v3     |
| `pm/governance-check`      | Final gate for the pm/ scope. Charter completeness, RACI sanity, risk coverage, schedule viability, configured policy gates from configs/pm/.             | v3     |
| `pm/risk-register`         | Identify project risks (technical, schedule, security, compliance, organizational); assign mitigation strategies.                                         | v3     |
| `pm/schedule`              | Derive the project schedule (milestones, critical path, buffer allocation) from the dev PRP and risk register.                                            | v3     |
| `pm/stakeholder-map`       | Detailed stakeholder analysis — RACI assignments, power-interest grid, communication preferences.                                                         | v3     |
| `pm/status-report`         | Author status report template + cadence; produce a single status report when invoked with current state.                                                  | v3     |

## Update protocol

- **Generated.** This file is emitted by `.specorigin/scripts/build-manifest.ts` from each SKILL.md / planner.md frontmatter plus statuses sidecar `.specorigin/configs/skill-statuses.yaml`. Hand-editing is detected by `npm run build:check` and fails CI.
- Adding a skill/planner: author the SKILL.md/planner.md, register its status in `skill-statuses.yaml`, run `npm run build` (or specifically `npm run build:manifest`).
- Status values: SDLC scope version — `vN` (live), `vN.M` (incremental addition within version N), `vN (stub)` (placeholder authored, real content in flight), `vN (planned)` (scope identified, authoring deferred), `vN (deferred)`, or `superseded by <ref>`. The clean-room project-plan phases (0–6) are tracked separately in [README.md](../../README.md) and ADR-001 — they're not used in this manifest's status field.
