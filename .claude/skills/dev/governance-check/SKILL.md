---
name: dev-governance-check
description: Final gate for the dev/ scope. PRP coverage, task traceability, policy completeness, and configured policy gates from configs/dev/.
metadata:
  canonical_name: dev/governance-check
  produces:
  - dev/governance-check/governance-report.json
  kind: capability
  exec: llm
---
# `dev/governance-check`

## When to Use

Use this skill as the **final action** of a `dev/` plan, before the development plan + policies are promoted from `<run-dir>/dev/` to `<artifacts-dir>/dev/`. The check produces a pass/fail verdict and a development-stage governance report.

This is a **gate**, not a fix-it pass. If governance fails, the planner re-invokes earlier `dev/*` skills or surfaces a clarification.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.prp_path` — `ProjectResourcePlan` from `dev/refine-prp`.
- `parameters.tasks_path` — task list from `dev/decompose-tasks`.
- `parameters.coding_standard_path` — from `dev/coding-standard`.
- `parameters.test_strategy_path` — from `dev/test-strategy`.
- `parameters.dependency_policy_path` — from `dev/dependency-policy`.
- `parameters.error_handling_policy_path` — from `dev/error-handling-policy`.
- `parameters.observability_design_path` — from `dev/observability-design`.
- `parameters.code_review_policy_path` — from `dev/code-review-policy`.
- `parameters.policy_path` (optional) — `configs/dev/governance.yaml`. v2 default policies (below) used otherwise.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — *(no single Foundation-Level body; aggregate-citation approach for dev/)*. Full catalog: `docs/methodology/dev-scope.md`. Execution is **script-first**: every check is a deterministic predicate.

### v2 default policies

| Policy id              | Severity | Check                                                                                                |
| ---------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `GD-PRP-COVERAGE`      | block    | Every component has at least one work unit in the PRP.                                               |
| `GD-TASK-COVERAGE`     | block    | Every work unit decomposes to ≥ 1 task; no unbalanced (> 12 tasks at fine granularity) work units.  |
| `GD-NO-CYCLES`         | block    | PRP has no `dependency_cycles[]`; tasks have no cyclic `depends_on[]`.                              |
| `GD-CODING-STANDARD`   | block    | Every named language has a coding-standard entry with formatter + linter + base_standard.            |
| `GD-TEST-STRATEGY`     | block    | Every component appears in at least one test-strategy level's `applies_to_components`.               |
| `GD-DEP-POLICY`        | block    | Dependency policy covers allowlist + pinning + cadence + license + CVE handling.                     |
| `GD-ERROR-POLICY`      | block    | Error-handling policy declares structured envelope + throw-vs-return rule + retry placement.         |
| `GD-OBS-COVERAGE`      | block    | Every `block`-severity fitness function with `measurement_method: runtime-monitor` has a metric.     |
| `GD-REVIEW-POLICY`     | warn     | Code-review policy has reviewer requirements per change-class for the declared team_size.            |
| `GD-INTEGRATION-COVER` | warn     | Every external integration in `IntegrationDesigns` has a corresponding allowlist entry in dep policy.|
| `GD-VENDOR-LOCK-FLAG`  | warn     | Vendor-specific dependencies are flagged in the allowlist (consistent with `arch/integrations.json`). |
| `GD-BRIEF-CAP`         | block    | Every `dev/emit-*` brief from a `delegation: subagent` skill carries `max_iterations` in its frontmatter, matching the producing skill's declared cap and ≤ the schema hard cap (20). |

### Verdict

- **`pass`** — all `block`-severity policies pass.
- **`fail`** — any `block`-severity policy fails. Promotion refused.

**Dispatch mode hint:** *light*. Structural cross-checks; no LLM judgment required.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Governance report  | `<run-dir>/dev/governance-check/governance-report.json` |
| Summary            | `<run-dir>/dev/governance-check/summary.md`             |

## Error Handling

- **Required input missing** — fail with `{ error: "missing_input", policy: "<which-needs-it>" }`.
- **Inputs from inconsistent run ids** — fail.
- **Policy file invalid** — fail (no silent fallback to defaults when the user authored a policy file).

## Definition of Done

1. Every active policy has been evaluated; report enumerates each with a result.
2. Verdict reflects the union of `block`-severity results.
3. `governance-report.json` validates against the (v2+) `DevGovernanceReport` schema.
4. `summary.md` is ≤ 200 words; verdict on first line; failed policies enumerated.
