# SpecOrigin cross-scope manifest

The meta-orchestrator and scope-planners read this file to discover what is available without pre-loading every planner spec or SKILL.md body. **Name + one-line description per entry.** Detailed bodies are loaded only when needed.

**Authority:** [ADR-001 §Roles-and-contracts](../../docs/decisions/ADR-001-specorigin-architecture.md). The manifest is the lightweight discovery surface; chaining logic lives in planners, not here.

## Planners

| Planner          | Description                                                                                   | Status        |
| ---------------- | --------------------------------------------------------------------------------------------- | ------------- |
| `re/planner`     | Stateless planner for the requirements-engineering scope. Consults `sec/planner` on triggers. | Phase 1       |
| `arch/planner`   | Stateless planner for the architecture scope. Consults `sec/planner` on triggers.             | Phase 2       |
| `sec/planner`    | Stateless planner for security. Primary for standalone reviews; consulted from `re/`+`arch/`. | Phase 2       |
| `dev/planner`    | Stateless planner for the development scope. Consults `arch/planner` and `sec/planner` on triggers. | v2            |
| `qa/planner`     | Stateless planner for the quality-assurance scope. Consults `dev/planner` and `sec/planner`.  | v2            |
| `ux/planner`     | User-experience scope planner.                                                                | v3 (deferred) |
| `pm/planner`     | Project-management scope planner.                                                             | v3 (deferred) |

## Skills

### `re/` — requirements engineering

| Skill                          | Description                                                                                       | Status         |
| ------------------------------ | ------------------------------------------------------------------------------------------------- | -------------- |
| `re/extract-requirements`      | Extract structured requirements from source documents (PDFs, transcripts, brownfield baselines).  | Phase 1        |
| `re/validate-requirements`     | Apply the SpecOrigin requirements-validation rule set; emit a defect list.                        | Phase 1        |
| `re/business-use-cases`        | Derive Business Use Cases from a validated requirements set.                                      | Phase 1        |
| `re/quality-scorer`            | Score a requirements set against the SpecOrigin RE quality rubric.                                | Phase 1        |
| `re/governance-check`          | Final gate: completeness, traceability, and policy gates declared in `configs/re/`.               | Phase 1        |
| `re/clarification-handler`     | Resolve outstanding ambiguities flagged by validation; update the requirements set.               | Phase 1        |
| `re/change-request`            | Process a change request against an existing RequirementsSet; emit a proposed delta with traceability and a previewed post-CR set. | v1.1           |

### `arch/` — architecture

| Skill                       | Description                                                                                                       | Status  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------- |
| `arch/component-design`     | Derive the system component set from a validated requirements set and BUCs.                                       | Phase 2 |
| `arch/decision-record`      | Author or update an Architecture Decision Record (Nygard format) for a non-trivial choice.                        | Phase 2 |
| `arch/fitness-spec`         | Define fitness functions — measurable thresholds for architecture characteristics — derived from non-functional requirements. | Phase 2 |
| `arch/interface-contract`   | Define interface contracts (sync/async, schemas) for every cross-component edge.                                  | Phase 2 |
| `arch/data-architecture`    | Define data model, ownership boundaries, persistence model, and consistency guarantees per component.             | Phase 2 |
| `arch/dependency-graph`     | Assemble and validate the component dependency graph; detect cycles and orphan components.                        | Phase 2 |
| `arch/quality-attributes`   | Score the proposed architecture against the SpecOrigin architecture quality rubric.                               | Phase 2 |
| `arch/integration-design`   | Design external integration patterns (sync/async, retry, idempotency, error semantics) for boundary interfaces.   | Phase 2 |
| `arch/governance-check`     | Final gate: coverage, ADR completeness, dependency-graph health, fitness coverage, policy gates.                  | Phase 2 |
| `arch/clarification-handler`| Resolve outstanding architecture clarifications; update affected artifacts.                                       | Phase 2 |

### `sec/` — security

| Skill                  | Description                                                                                                       | Status  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- | ------- |
| `sec/threat-model`     | STRIDE-based threat model over the component graph and data flows.                                                | Phase 2 |
| `sec/policy-check`     | Apply organizational and security policies (encryption, secrets-handling, deployment) to upstream artifacts.      | Phase 2 |
| `sec/compliance-check` | Verify named regulatory frameworks (GDPR, HIPAA, PCI-DSS, SOC2, ISO27001) are addressed by upstream artifacts.    | Phase 2 |
| `sec/secret-scan`      | Wrap secret-detection tooling (gitleaks/trufflehog/detect-secrets) and normalize findings.                        | Phase 2 |
| `sec/sast-wrapper`     | Wrap SAST tooling (Semgrep/CodeQL/Bandit) and normalize findings to the SpecOrigin shape.                         | Phase 2 |
| `sec/sca-wrapper`      | Wrap software composition analysis (Trivy/Snyk/npm-audit/pip-audit) for CVE findings on dependency manifests.     | Phase 2 |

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

### v3 scopes

*`ux/`, `pm/` (v3) — deferred. Architecture supports them from day 1 per ADR-001 §Roles-and-contracts; implementation phased.*

## Update protocol

- The manifest is **hand-edited**, not generated. Adding a skill or planner under `.specorigin/{skills,planners}/` requires a corresponding manifest line in the same change.
- CI lints the manifest against the actual `.specorigin/` tree. A skill or planner that exists on disk but not here, or vice versa, is a CI failure.
- Status values: `Phase N` (active), `Phase N (stub)` (placeholder authored, real content in flight), `vN.M (planned)` (scope identified, authoring deferred), `vN (deferred)`, or `superseded by <ref>`.
