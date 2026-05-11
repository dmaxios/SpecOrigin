# SpecOrigin cross-scope manifest

The meta-orchestrator and scope-planners read this file to discover what is available without pre-loading every planner spec or SKILL.md body. **Name + one-line description per entry.** Detailed bodies are loaded only when needed.

The manifest is the lightweight discovery surface; chaining logic lives in planners, not here.

**Profiles:** customization artifacts for industry + technology axes are catalogued in [`profiles/MANIFEST.md`](../profiles/MANIFEST.md). Planners read project pinning from `.specorigin/config.yaml` and inject `parameters.industry_profile_path` / `parameters.tech_profile_path` into actions whose skills declare profile sensitivity.

## Planners

| Planner          | Description                                                                                   | Status        |
| ---------------- | --------------------------------------------------------------------------------------------- | ------------- |
| `re/planner`     | Stateless planner for the requirements-engineering scope. Consults `sec/planner` on triggers. | v1       |
| `arch/planner`   | Stateless planner for the architecture scope. Consults `sec/planner` on triggers.             | v1       |
| `sec/planner`    | Stateless planner for security. Primary for standalone reviews; consulted from `re/`+`arch/`. | v1       |
| `dev/planner`    | Stateless planner for the development scope. Consults `arch/planner` and `sec/planner` on triggers. | v2            |
| `qa/planner`     | Stateless planner for the quality-assurance scope. Consults `dev/planner` and `sec/planner`.  | v2            |
| `ux/planner`     | Stateless planner for the user-experience scope. Consults `re/`, `arch/`, `qa/` on triggers.  | v3            |
| `pm/planner`     | Stateless planner for the project-management scope. Consults all v1+v2 planners cross-cuttingly. | v3         |

## Skills

### `re/` — requirements engineering

| Skill                          | Description                                                                                       | Status         |
| ------------------------------ | ------------------------------------------------------------------------------------------------- | -------------- |
| `re/intake-triage`             | Triage incoming source documents — classify by type, complexity, readiness; emit routing recommendations. | v1.2           |
| `re/extract-requirements`      | Extract structured requirements from source documents (PDFs, transcripts, brownfield baselines).  | v1        |
| `re/reverse-engineering`       | Extract implicit requirements from an existing source-code base — observed behaviors, contracts, constraints. | v1.2           |
| `re/validate-requirements`     | Apply the SpecOrigin requirements-validation rule set; emit a defect list.                        | v1        |
| `re/business-use-cases`        | Derive Business Use Cases from a validated requirements set.                                      | v1        |
| `re/quality-scorer`            | Score a requirements set against the SpecOrigin RE quality rubric.                                | v1        |
| `re/governance-check`          | Final gate: completeness, traceability, and policy gates declared in `configs/re/`.               | v1        |
| `re/clarification-handler`     | Resolve outstanding ambiguities flagged by validation; update the requirements set.               | v1        |
| `re/change-request`            | Process a change request against an existing RequirementsSet; emit a proposed delta with traceability and a previewed post-CR set. | v1.1           |

### `arch/` — architecture

| Skill                       | Description                                                                                                       | Status  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------- |
| `arch/component-design`     | Derive the system component set from a validated requirements set and BUCs.                                       | v1 |
| `arch/decision-record`      | Author or update an Architecture Decision Record (Nygard format) for a non-trivial choice.                        | v1 |
| `arch/fitness-spec`         | Define fitness functions — measurable thresholds for architecture characteristics — derived from non-functional requirements. | v1 |
| `arch/interface-contract`   | Define interface contracts (sync/async, schemas) for every cross-component edge.                                  | v1 |
| `arch/data-architecture`    | Define data model, ownership boundaries, persistence model, and consistency guarantees per component.             | v1 |
| `arch/dependency-graph`     | Assemble and validate the component dependency graph; detect cycles and orphan components.                        | v1 |
| `arch/quality-attributes`   | Score the proposed architecture against the SpecOrigin architecture quality rubric.                               | v1 |
| `arch/integration-design`   | Design external integration patterns (sync/async, retry, idempotency, error semantics) for boundary interfaces.   | v1 |
| `arch/governance-check`     | Final gate: coverage, ADR completeness, dependency-graph health, fitness coverage, policy gates.                  | v1 |
| `arch/clarification-handler`| Resolve outstanding architecture clarifications; update affected artifacts.                                       | v1 |

### `sec/` — security

| Skill                  | Description                                                                                                       | Status  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- | ------- |
| `sec/threat-model`     | STRIDE-based threat model over the component graph and data flows.                                                | v1 |
| `sec/policy-check`     | Apply organizational and security policies (encryption, secrets-handling, deployment) to upstream artifacts.      | v1 |
| `sec/compliance-check` | Verify named regulatory frameworks (GDPR, HIPAA, PCI-DSS, SOC2, ISO27001) are addressed by upstream artifacts.    | v1 |
| `sec/secret-scan`      | Wrap secret-detection tooling (gitleaks/trufflehog/detect-secrets) and normalize findings.                        | v1 |
| `sec/sast-wrapper`     | Wrap SAST tooling (Semgrep/CodeQL/Bandit) and normalize findings to the SpecOrigin shape.                         | v1 |
| `sec/sca-wrapper`      | Wrap software composition analysis (Trivy/Snyk/npm-audit/pip-audit) for CVE findings on dependency manifests.     | v1 |

### `dev/` — development

| Skill                        | Description                                                                                                       | Status |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------ |
| `dev/refine-prp`             | Derive a Project Resource Plan (work units, dependencies, effort estimates) from architecture artifacts.          | v2     |
| `dev/decompose-tasks`        | Decompose work units from the PRP into implementable tasks (≤ 1-day granularity).                                 | v2     |
| `dev/coding-standard`        | Establish project coding standards (language conventions, formatter, linter) consistent with quality attributes.  | v2     |
| `dev/test-strategy`          | Outline the project's test approach (levels, ratios, tooling) consistent with quality attributes.                 | v2     |
| `dev/code-review-policy`     | Establish review standards (mandatory checks, reviewer requirements, change-size policy).                         | v2     |
| `dev/dependency-policy`      | Codify dependency management — allowlist, version pinning, update cadence, license guard.                         | v2     |
| `dev/error-handling-policy`  | Codify structured error patterns aligned to interface contracts and observability design.                         | v2     |
| `dev/observability-design`   | Define logging, metrics, tracing requirements derived from fitness functions and component responsibilities.      | v2     |
| `dev/governance-check`       | Final gate: PRP coverage, task traceability, policy completeness, configured policy gates from `configs/dev/`.    | v2     |
| `dev/clarification-handler`  | Resolve outstanding development-scope clarifications; update affected dev/ artifacts.                              | v2     |

### `qa/` — quality assurance

| Skill                       | Description                                                                                                       | Status |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------ |
| `qa/test-plan`              | Derive the project's test plan (scope, levels, entry/exit criteria, environments) from upstream artifacts.        | v2     |
| `qa/acceptance-criteria`    | Derive testable acceptance criteria for each BUC using Given-When-Then or rule-table patterns.                    | v2     |
| `qa/test-cases`             | Author concrete test cases against the test plan; cover positive, alternative, exception, negative paths.         | v2     |
| `qa/coverage-analysis`      | Analyze test-case coverage against requirements / BUCs / components / interfaces / fitness functions.             | v2     |
| `qa/test-data-strategy`     | Define test-data approach (fixtures, generation, masking, lifecycle) consistent with privacy and security policy. | v2     |
| `qa/regression-set`         | Select the regression test subset based on risk, change impact, and coverage criticality.                         | v2     |
| `qa/governance-check`       | Final gate: coverage thresholds, criterion completeness, regression-set health, configured policy gates.          | v2     |
| `qa/clarification-handler`  | Resolve outstanding QA-scope clarifications; update affected qa/ artifacts.                                       | v2     |

### `ux/` — user experience

| Skill                          | Description                                                                                                       | Status |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ------ |
| `ux/research-plan`             | Plan user research (interviews, observations, surveys, card sorts) tied to BUC actors.                            | v3     |
| `ux/personas`                  | Synthesize personas from research + requirements; ground each persona in evidence.                                | v3     |
| `ux/journey-map`               | Map end-to-end user journeys derived from BUCs + personas, with pain points and opportunities.                    | v3     |
| `ux/information-architecture`  | Define IA (taxonomy, navigation, content model) anchored on BUCs.                                                 | v3     |
| `ux/interaction-design`        | Specify interaction patterns and component states for user-facing components.                                     | v3     |
| `ux/wireframe-spec`            | Specify low-fidelity wireframes (page-level layout, content blocking) per IA entry point.                         | v3     |
| `ux/clickdummy-spec`           | Specify clickable prototype scenarios (click paths, transitions) per critical-path journey.                       | v3     |
| `ux/accessibility-spec`        | WCAG-aligned accessibility requirements per component / interaction.                                              | v3     |
| `ux/usability-test-plan`       | Plan usability testing against acceptance criteria, journey maps, and personas.                                   | v3     |
| `ux/governance-check`          | Final gate: persona evidence, journey coverage, IA traceability, accessibility coverage.                          | v3     |
| `ux/clarification-handler`     | Resolve outstanding UX-scope clarifications; update affected ux/ artifacts.                                       | v3     |

### `pm/` — project management

| Skill                          | Description                                                                                                       | Status |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ------ |
| `pm/charter`                   | Project charter (purpose, scope, stakeholders, communication plan, high-level objectives).                        | v3     |
| `pm/stakeholder-map`           | Detailed stakeholder analysis (RACI assignments, power-interest grid, communication preferences).                 | v3     |
| `pm/risk-register`             | Identify project risks (technical, schedule, security, compliance, organizational) + mitigation strategies.       | v3     |
| `pm/schedule`                  | Derive project schedule (milestones, critical path, buffer allocation) from dev PRP + risk register.              | v3     |
| `pm/decision-log`              | Record project-management decisions with rationale and outcome traceability.                                      | v3     |
| `pm/status-report`             | Author status report template + cadence; produce reports against the template per cadence.                        | v3     |
| `pm/governance-check`          | Final gate: charter completeness, RACI sanity, risk coverage, schedule viability.                                 | v3     |
| `pm/clarification-handler`     | Resolve outstanding PM-scope clarifications; update affected pm/ artifacts.                                       | v3     |

## Update protocol

- The manifest is **hand-edited**, not generated. Adding a skill or planner under `.specorigin/{skills,planners}/` requires a corresponding manifest line in the same change.
- CI lints the manifest against the actual `.specorigin/` tree. A skill or planner that exists on disk but not here, or vice versa, is a CI failure.
- Status values: SDLC scope version — `vN` (live), `vN.M` (incremental addition within version N), `vN (stub)` (placeholder authored, real content in flight), `vN (planned)` (scope identified, authoring deferred), `vN (deferred)`, or `superseded by <ref>`. The clean-room project-plan phases (0–6) are tracked separately in [README.md](../../README.md) and ADR-001 — they're not used in this manifest's status field.
