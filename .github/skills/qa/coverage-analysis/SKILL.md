---
name: qa-coverage-analysis
description: Analyze test-case coverage against requirements, BUCs, components, interfaces, fitness functions; surface gaps.
metadata:
  canonical_name: qa/coverage-analysis
  produces:
  - qa/coverage-analysis/coverage.json
  - qa/coverage-analysis/gaps.md
  kind: capability
  exec: llm
---
# `qa/coverage-analysis`

## When to Use

Use this skill to compute coverage of the existing test artifacts against upstream artifacts. Typical positions:

- After `qa/test-cases` to validate the cases cover the planned surface.
- Diagnostic standalone: "what coverage do we have today against the current architecture?"
- Pre-regression-set selection: `qa/regression-set` consumes the coverage map.

Do **not** use this skill to score test *quality* — coverage is breadth, quality is depth. Quality scoring is implicit in `qa/governance-check`'s policies.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.test_cases_path` — `TestCases` from `qa/test-cases`.
- `parameters.criteria_path` — `AcceptanceCriteria`.
- `parameters.requirements_path` — `RequirementsSet`.
- `parameters.bucs_path` — `BUCSet`.
- `parameters.component_set_path` — `ComponentSet`.
- `parameters.interfaces_path` — `InterfaceContracts`.
- `parameters.fitness_specs_path` — `FitnessSpecs`.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: ISTQB CTFL §4 (coverage criteria) + §1 (test-completeness fundamentals). Full catalog + supplementary references (public-domain coverage taxonomies: requirement, code, interface, decision coverage): `docs/methodology/qa-scope.md`. This skill computes *artifact-level* coverage; runtime code coverage is downstream and combined via `qa/governance-check`.

Procedure:

Compute six coverage views, each a deterministic mapping with explicit gap reporting:

1. **Requirement coverage** — for each requirement in `RequirementsSet`:
   - Find any test case whose `criterion_id`'s `source_requirement_ids[]` include this requirement.
   - Status: `covered` (≥ 1 test case) | `gap` (0 test cases).
2. **BUC coverage** — for each BUC:
   - `primary_flow_covered`: ≥ 1 test case attached to a criterion with `flow_ref: primary` for this BUC.
   - `alternative_flows_covered`: per alternative flow, ≥ 1 test case attached.
   - `negative_cases_covered`: per error code referenced in flows, ≥ 1 test case.
3. **Component coverage** — for each component:
   - At least one test case at unit + integration level whose path includes this component.
4. **Interface coverage** — for each interface contract:
   - Producer-side: ≥ 1 contract-level test asserting the response shape.
   - Consumer-side: ≥ 1 contract-level test asserting the request shape.
5. **Fitness-function coverage** — for each fitness function:
   - With `measurement_method: automated-test`: ≥ 1 non-functional test case.
   - With other methods: marked `out-of-scope-for-this-coverage` (declared elsewhere).
6. **Tag-based coverage** — by test-case tag (`smoke | regression | security | performance`), report counts and the union of underlying criteria covered.

For each view, emit:
- `total` — denominator.
- `covered` — count meeting the criterion.
- `gap` — count not meeting.
- `gap_details[]` — list of uncovered ids with one-line rationale.

Compute an overall `coverage_score` as a weighted average: `requirement: 0.25, BUC: 0.25, interface: 0.20, fitness: 0.15, component: 0.10, tag: 0.05`. Each component score = `covered / total`. Score in `[0, 1]`.

**Dispatch mode hint:** *light*. Pure structural counting; no LLM judgment.

## Outputs

| Output            | Path                                                              |
| ----------------- | ----------------------------------------------------------------- |
| Coverage report   | `<run-dir>/qa/coverage-analysis/coverage.json`           |
| Gap summary       | `<run-dir>/qa/coverage-analysis/gaps.md`                 |
| Summary           | `<run-dir>/qa/coverage-analysis/summary.md`              |

`coverage.json` shape: `{ run_id, computed_at, views: { requirement, buc, component, interface, fitness, tag }, overall_score, gaps_summary }`.

## Error Handling

- **Required upstream artifact missing** — fail.
- **Test cases reference unknown criteria** — fail (input integrity).
- **Empty test-case set** — emit coverage report with all `gap` markers; don't fail (the report itself is the diagnostic).

## Definition of Done

1. All six views computed; each has total + covered + gap + gap_details.
2. `overall_score` populated.
3. Gap summary lists every uncovered item with a one-line rationale (so it can drive the next test-cases iteration).
4. `summary.md` is ≤ 200 words; lists overall score + per-view scores + top 5 gaps.
