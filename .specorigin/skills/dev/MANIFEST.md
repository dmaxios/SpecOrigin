# `dev/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `.specorigin/scripts/build-manifest.ts` for prompt-cache Tier 2 reuse (per [ADR-005](../../../docs/decisions/ADR-005-prompt-cache-strategy.md)). The `dev/planner` reads this slice rather than the full cross-scope MANIFEST so its Tier 2 cache prefix stays compact and stable across consultations.

## Planner

| Planner       | Description                                                                                                                                                                                                               | Status |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `dev/planner` | Stateless planner for the development scope. Emits ordered action lists composed of `dev/*` skill invocations. Consults `arch/planner` on architectural-precommit triggers and `sec/planner` on security-design triggers. | v2     |

## `dev/` skills

| Skill                       | Description                                                                                                                                                                                                         | Status      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `dev/clarification-handler` | Resolve outstanding development-scope clarifications; update affected dev/ artifacts with traceability.                                                                                                             | v2          |
| `dev/code-review-policy`    | Establish review standards (mandatory checks, reviewer requirements, change-size policy) consistent with project quality attributes.                                                                                | v2          |
| `dev/coding-standard`       | Establish the project's coding standards (language conventions, formatting, lint rules) consistent with the architecture's quality attributes.                                                                      | v2          |
| `dev/decompose-tasks`       | Decompose work units from the PRP into implementable tasks (≤ 1-day granularity).                                                                                                                                   | v2          |
| `dev/dependency-policy`     | Codify dependency management — allowlist, version pinning, update cadence, license guard.                                                                                                                           | v2          |
| `dev/emit-api`              | Emit API endpoint code (REST / gRPC / GraphQL) from arch/interface-contract + system-use-cases + error-catalog + access-control-model. Subagent-delegated per ADR-006 Option B; brief.md is the canonical artifact. | v4 (bridge) |
| `dev/error-handling-policy` | Codify structured error patterns aligned to interface contracts and observability design.                                                                                                                           | v2          |
| `dev/governance-check`      | Final gate for the dev/ scope. PRP coverage, task traceability, policy completeness, and configured policy gates from configs/dev/.                                                                                 | v2          |
| `dev/observability-design`  | Define logging, metrics, and tracing requirements derived from fitness functions and component responsibilities.                                                                                                    | v2          |
| `dev/refine-prp`            | Derive a Project Resource Plan (work units, dependencies, effort estimates) from architecture artifacts.                                                                                                            | v2          |
| `dev/scaffold-project`      | Emit the project's skeleton — build config, source/test directory structure, lint + formatter + type-check config, package manifests — per the resolved tech profile + dev coding-standard + dependency-policy.     | v4 (bridge) |
| `dev/test-strategy`         | Outline the project's test approach (levels, ratios, tooling) consistent with the architecture's quality attributes.                                                                                                | v2          |

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
