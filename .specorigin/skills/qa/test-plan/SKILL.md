---
name: qa/test-plan
description: Derive the project's test plan (scope, levels, entry/exit criteria, environment) from upstream requirements, components, and dev test-strategy.
---

# `qa/test-plan`

## When to Use

Use this skill once per project (and on revisions when scope changes materially) to author the `TestPlan`: an IEEE 829-style test-plan document that names what is being tested, at which levels, by whom, against what entry/exit criteria, in what environments. Typical position: first action of a greenfield `qa/` plan, after `re/`, `arch/`, and (ideally) `dev/test-strategy` have landed.

Do **not** confuse this with the dev test-strategy: dev's strategy declares the *target shape* (pyramid ratios, tooling, coverage targets); qa's plan declares the *operational reality* (what gets tested, when, in which environments, with what gating).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.requirements_path` — `RequirementsSet`.
- `parameters.bucs_path` — `BUCSet`.
- `parameters.component_set_path` — `ComponentSet`.
- `parameters.interfaces_path` — `InterfaceContracts`.
- `parameters.test_strategy_path` (optional) — `dev/test-strategy.json`. If present, the plan inherits levels + tooling + coverage targets.
- `parameters.environments[]` (optional) — list of test environments (e.g. `["local", "ci", "staging"]`). Default: `[ci]`.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated `spor/artifacts/` / `spor/runs/` paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

## Skill Execution

**Methodology** — primary: ISTQB CTFL §5 (Managing the test activities — test planning) + §1 (Fundamentals). Full catalog + supplementary references (IEEE 829 / ISO/IEC/IEEE 29119 test documentation; risk-based testing): `docs/methodology/qa-scope.md`.

Procedure:

1. **Scope statement.** What's in / out of scope. Inherit from BUCs (in: BUC primary + alt flows; out: BUC negative cases not covered by stated requirements). Document explicitly to prevent scope creep.
2. **Test levels** (inherited from `dev/test-strategy` when present; otherwise default per the test pyramid):
   - Unit / Integration / Contract / System / Acceptance / Non-functional.
3. **Entry criteria per level** — what must be true before testing starts:
   - Unit: code committed, unit-test framework configured.
   - Integration: components individually unit-tested; test environment provisioned.
   - Contract: interfaces stabilized (no in-flight schema changes).
   - System: all components deployed to test environment; data fixtures seeded.
   - Acceptance: system tests passing; stakeholders ready to evaluate.
4. **Exit criteria per level** — what must be true to call testing complete:
   - Coverage targets met (per dev test-strategy).
   - All `block`-severity defects closed.
   - Acceptance criteria (from `qa/acceptance-criteria`) satisfied.
5. **Test environment** per level + per environment named in parameters (local, ci, staging). For each:
   - Infrastructure declared (containers, services).
   - Test data sourcing (per `qa/test-data-strategy` once authored; placeholder until then).
   - Configuration (env vars, secrets handling — secrets via `sec/policy-check`-aligned mechanisms only).
6. **Risk assessment** — risk-based prioritization per BUC + per fitness function:
   - High-risk areas (security-relevant, financial impact, regulatory) get prioritized test coverage.
   - Low-risk areas may have lighter coverage with explicit acceptance.
7. **Schedule placeholder** — phases (test design / test execution / test closure) without committing to dates. Operational schedule lives in sprint planning.

**Dispatch mode hint:** *light*. Structured authoring against the architecture.

## Outputs

| Output       | Path                                                              |
| ------------ | ----------------------------------------------------------------- |
| Test plan    | `spor/runs/<run-id>/qa/test-plan/test-plan.json`                  |
| Summary      | `spor/runs/<run-id>/qa/test-plan/summary.md`                      |

`test-plan.json` shape: `{ run_id, generated_at, scope: {in, out}, levels: [...], environments: [...], entry_criteria: {level: [...]}, exit_criteria: {level: [...]}, risk_assessment: [...], schedule_phases: [...] }`.

## Error Handling

- **Required upstream artifact missing** — fail.
- **No test levels in scope** (test-strategy declares zero levels and dev hasn't authored one) — fail with hint to author `dev/test-strategy` first.
- **Environments named but not configurable** — emit plan with environments listed but configuration entries marked `tbd` and surface in summary.

## Definition of Done

1. Scope statement is explicit (in + out lists).
2. Every level has entry + exit criteria.
3. Every level has at least one environment.
4. Risk assessment covers all BUCs + all `block`-severity fitness functions.
5. `summary.md` is ≤ 200 words.
