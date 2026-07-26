---
name: qa-test-plan
description: Derive the project's test plan (scope, levels, entry/exit criteria, environment) from upstream requirements, components, and dev test-strategy.
metadata:
  canonical_name: qa/test-plan
  produces:
  - qa/test-plan/test-plan.json
  promotes_to: test-plan
  kind: capability
  exec: llm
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
- `parameters.delivery_style` (optional) — `classical | agile | hybrid`. Default `hybrid`. Sourced from `<framework-root>/specorigin/configs/project.yaml` via the orchestrator's resolution summary; the planner sets this on emitted actions. Drives the emit-shape per the Delivery-style sensitivity subsection below.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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

### Delivery-style sensitivity

The methodology body underwriting this skill is **ISTQB CTFL §5 (Managing test activities) + §1 (Fundamentals) regardless of `delivery_style`** (see `docs/methodology/qa-scope.md`). `parameters.delivery_style` adjusts only the *artifact-template overlay* — plan structure, entry/exit criteria framing, and schedule shape:

| Aspect | `classical` (IEEE 829 phase-test plan template) | `agile` (Sprint-bounded lightweight test plan / SAFe quality plan) | `hybrid` (default) |
| ------ | ----------------------------------------------- | ------------------------------------------------------------------ | ------------------- |
| Plan structure | Full IEEE 829 sections: scope, levels, environments, entry/exit, risk, schedule, exit reports | Lightweight: scope + levels + Definition of Ready / Definition of Done + per-sprint risk assessment | Full IEEE 829 at phase level + DoR/DoD at sprint level |
| Entry criteria | Per-level criteria gated against phase predecessors (unit→integration→system→acceptance) | Definition of Ready per level: "this level can begin when …" — typically lighter than phase gates | Phase-level entry gates + sprint-level DoR |
| Exit criteria | Coverage targets met against baseline + all `block` defects closed + acceptance signed off | Definition of Done per increment + release readiness for major versions | Phase exit + per-increment DoD layered |
| Schedule | Test phases with planned dates (test design / execution / closure); aligned with `pm/schedule` classical Gantt | Per-sprint test cadence; aligned with `pm/schedule` agile sprint plan; testing is part of every sprint | Phase-bound test phases + sprint-bound testing within phases |
| Test environment | Phase-allocated environments (system test environment provisioned for the system test phase) | Continuous-availability environments (CI; ephemeral preview environments per PR) | Phase-bound for major levels + ephemeral within sprints |
| Risk assessment | Comprehensive upfront risk analysis with planned mitigation per risk | Per-sprint risk assessment with mitigations baked into the sprint backlog | Project-level risk register + sprint-level review |
| Re-run trigger | Significant scope change requiring plan revision | End of release / PI; significant scope or quality-attribute change | Phase boundary or quality-attribute change |

**Dispatch mode hint:** *light*. Structured authoring against the architecture.

## Outputs

| Output       | Path                                                              |
| ------------ | ----------------------------------------------------------------- |
| Test plan    | `<run-dir>/qa/test-plan/test-plan.json`                  |
| Summary      | `<run-dir>/qa/test-plan/summary.md`                      |

`test-plan.json` shape: `{ run_id, generated_at, delivery_style, scope: {in, out}, levels: [...], environments: [...], entry_criteria: {level: [...]}, exit_criteria: {level: [...]}, risk_assessment: [...], schedule_phases: [...] }`. Agile-style plans add `definition_of_ready: {level: [...]}` and `definition_of_done: {increment: [...]}`. Classical-style plans add `phase_baseline: { locked_at, approver }` once the plan is approved.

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
