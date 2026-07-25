# `dev/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `specorigin/scripts/build-manifest.ts`. The `dev/planner` reads this slice rather than the full cross-scope MANIFEST so its prompt-cache prefix stays compact and stable across consultations.

## `dev/` skills

| Skill                           | Description                                                                                                                                                                                                                         | Status          |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `dev/clarification-handler`     | Resolve outstanding development-scope clarifications; update affected dev/ artifacts with traceability.                                                                                                                             | v2              |
| `dev/code-review-policy`        | Establish review standards (mandatory checks, reviewer requirements, change-size policy) consistent with project quality attributes.                                                                                                | v2              |
| `dev/coding-standard`           | Establish the project's coding standards (language conventions, formatting, lint rules) consistent with the architecture's quality attributes.                                                                                      | v2              |
| `dev/decompose-tasks`           | Decompose work units from the PRP into implementable tasks (≤ 1-day granularity).                                                                                                                                                   | v2              |
| `dev/dependency-policy`         | Codify dependency management — allowlist, version pinning, update cadence, license guard.                                                                                                                                           | v2              |
| `dev/emit-api`                  | Emit API endpoint code (REST / gRPC / GraphQL) from arch/interface-contract + system-use-cases + error-catalog + access-control-model. Subagent-delegated; brief.md is the canonical artifact.                                      | v4 (bridge)     |
| `dev/emit-business-logic`       | Emit domain logic / services / use-case orchestration code from system-use-cases + state-models + components. The "what the system does" implementation — orchestrations across data, integrations, and events. Subagent-delegated. | v4 (bridge)     |
| `dev/emit-ci-config`            | Emit the CI pipeline config (GitHub Actions / GitLab CI) from the declared policies — lint, tests, review gates, coverage thresholds — so the pipeline enforces what the policies state. Templated emission; inline.                | v1              |
| `dev/emit-data-access`          | Emit repository / ORM / query code from data-model + state-models. The "how data is stored and retrieved" tier. Subagent-delegated.                                                                                                 | v4 (bridge)     |
| `dev/emit-dependency-config`    | Emit framework-specific dependency manifests + lockfile policy + auto-update config from dev/dependency-policy. Inline (templated transformation; no subagent).                                                                     | v4 (bridge)     |
| `dev/emit-error-templates`      | Emit per-language error-class templates / base classes / error-handling middleware from dev/error-handling-policy + arch/error-catalog. Inline.                                                                                     | v4 (bridge)     |
| `dev/emit-lib`                  | Emit cross-side shared library code — types / DTOs / validation schemas / enums / shared utilities consumed by both FE and BE. Inline (templated emission; no subagent).                                                            | v4 (bridge)     |
| `dev/emit-lint-config`          | Emit framework-specific lint + formatter config files from dev/coding-standard. Inline (templated transformation; no subagent).                                                                                                     | v4 (bridge)     |
| `dev/emit-observability-config` | Emit OpenTelemetry SDK config + structured logger config + dashboard-as-code from dev/observability-design. Inline (templated transformation; no subagent).                                                                         | v4 (bridge)     |
| `dev/emit-review-config`        | Emit code-review automation (CODEOWNERS / PR templates / branch-protection / required-checks) from dev/code-review-policy. Inline.                                                                                                  | v4 (bridge)     |
| `dev/emit-state`                | Emit FE state-management code (Redux / Zustand / Pinia / Signals / Compose state holders / SwiftUI ObservableObjects) from state-models + interactions + IA. Subagent-delegated.                                                    | v4 (bridge)     |
| `dev/emit-test-config`          | Emit test-framework config (vitest.config / jest.config / pytest.ini / cargo-nextest / dotnet-test-runsettings) from dev/test-strategy. Inline.                                                                                     | v4 (bridge)     |
| `dev/emit-ui`                   | Emit reusable UI component code (buttons, modals, cards, form fields) — the building blocks shared across views — from interactions + accessibility-spec + content-strategy. Subagent-delegated.                                    | v4 (bridge)     |
| `dev/emit-view`                 | Emit top-level view / screen / page code (web pages, mobile screens, desktop windows) from wireframes + IA + content-strategy + interactions. Subagent-delegated.                                                                   | v4 (bridge)     |
| `dev/emit-worker`               | Emit background-job / async-consumer / scheduled-task code from integrations + system-use-cases + state-models + error-catalog. Subagent-delegated.                                                                                 | v4 (bridge)     |
| `dev/error-handling-policy`     | Codify structured error patterns aligned to interface contracts and observability design.                                                                                                                                           | v2              |
| `dev/governance-check`          | Final gate for the dev/ scope. PRP coverage, task traceability, policy completeness, and configured policy gates from configs/dev/.                                                                                                 | v2              |
| `dev/observability-design`      | Define logging, metrics, and tracing requirements derived from fitness functions and component responsibilities.                                                                                                                    | v2              |
| `dev/prompt-standard`           | House conventions for prompt-shaped artifacts — packaging and required metadata, structure, voice, terseness, untrusted-content delimiting, versioning, and review rules. The coding-standard analogue for promptware.              | v5 (promptware) |
| `dev/refactoring-plan`          | Risk-ordered brownfield refactoring backlog — hotspot-driven increments, each gated on characterization coverage, with explicit safety preconditions and rollback notes. Plans the safe change the opening chain discovered.        | v1              |
| `dev/refine-prp`                | Derive a Project Resource Plan (work units, dependencies, effort estimates) from architecture artifacts.                                                                                                                            | v2              |
| `dev/scaffold-project`          | Emit the project's skeleton — build config, source/test directory structure, lint + formatter + type-check config, package manifests — per the resolved tech profile + dev coding-standard + dependency-policy.                     | v4 (bridge)     |
| `dev/test-strategy`             | Outline the project's test approach (levels, ratios, tooling) consistent with the architecture's quality attributes.                                                                                                                | v2              |

## Applicability

Skills below are **aspect-gated** (ADR-012 D3): applicable only when the project's effective tech profile declares the named aspect with a value other than `none`. Every skill not listed here is universally applicable.

Do not emit an action for a gated skill whose aspect is unmet. When the user's goal implies one, surface that it was skipped and why — a silent omission reads as "nothing to do here".

- `agent_runtime` — `dev/prompt-standard`
- `frontend` — `dev/emit-state`, `dev/emit-ui`, `dev/emit-view`

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `<framework-root>/specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
