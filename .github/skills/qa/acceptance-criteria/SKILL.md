---
name: qa-acceptance-criteria
description: Derive testable acceptance criteria for each BUC using Given-When-Then or rule-table patterns.
metadata:
  canonical_name: qa/acceptance-criteria
  produces:
  - qa/acceptance-criteria/coverage.json
  - qa/acceptance-criteria/criteria.json
  kind: capability
  exec: llm
---
# `qa/acceptance-criteria`

## When to Use

Use this skill to convert each `BUC` (and its primary + alternative flows) into testable `AcceptanceCriteria` — concrete, verifiable conditions that determine whether a feature is "done." Typical position: after `qa/test-plan`, before `qa/test-cases`. Acceptance criteria seed test cases but are not themselves test cases.

Do **not** use this skill on requirements that lack BUCs — the BUC's primary + alternative flow structure is what acceptance criteria attach to. For raw requirements without BUCs, the criteria don't have enough behavioral context.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.bucs_path` — `BUCSet`.
- `parameters.requirements_path` — `RequirementsSet`. Used to cross-reference acceptance criteria back to underlying requirements.
- `parameters.fitness_specs_path` (optional) — non-functional acceptance is anchored on fitness functions.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: ISTQB CTFL §4 (Test analysis and design — specification techniques). Full catalog + supplementary references (BDD patterns: Given-When-Then, Cucumber/Gherkin; decision-table testing): `docs/methodology/qa-scope.md`.

Procedure:

1. **For each BUC**, derive criteria for:
   - Primary flow happy path → ≥ 1 criterion using `Given <preconditions>, When <step>, Then <postconditions>`.
   - Each alternative flow → ≥ 1 criterion (same pattern).
   - Each enumerated error case (from `arch/interfaces.json` `errors[]` referenced in the BUC's flows) → ≥ 1 negative-case criterion.
   - Implied negative cases (the obvious "what should not happen" given the goal) → ≥ 1 criterion.
2. **For each non-functional fitness function** that ties to a BUC (e.g. performance NFR on a screen invoked by a BUC):
   - One criterion of form `Given <load>, When <action>, Then <metric> within <threshold>`.
3. **Choose the structuring pattern per criterion type:**
   - Single-condition behavioral criteria: Given-When-Then.
   - Multi-condition rules (e.g. role-based authorization): rule table with input columns and expected outcome.
   - Stateful sequences (e.g. correction within 24h): scenario sequences with multiple When-Then pairs sharing a Given.
4. **For each criterion:**
   - `id` — `AC-<NNNN>`.
   - `buc_id` — owning BUC.
   - `flow_ref` — `primary | alternative:<name> | error:<code> | non-functional:<ff_id>`.
   - `pattern` — `gwt | rule-table | sequence`.
   - `body` — the criterion text in the chosen pattern.
   - `source_requirement_ids[]` — back-references for traceability.
   - `priority` — inherits from the BUC's source requirement priorities, taking the strictest MoSCoW level.

**Dispatch mode hint:** *heavy* on BUC sets > 5 (each BUC's full flow + alternatives needs criterion derivation).

## Outputs

| Output                  | Path                                                              |
| ----------------------- | ----------------------------------------------------------------- |
| Acceptance criteria     | `<run-dir>/qa/acceptance-criteria/criteria.json`         |
| Coverage map (BUC → AC) | `<run-dir>/qa/acceptance-criteria/coverage.json`         |
| Summary                 | `<run-dir>/qa/acceptance-criteria/summary.md`            |

`criteria.json` shape: `{ run_id, generated_at, criteria: [AcceptanceCriterion...] }`.
`coverage.json` shape: `{ buc_id: [criterion_ids], orphan_buc_flows: [...], orphan_error_cases: [...] }`.

## Error Handling

- **BUCs missing or invalid** — fail.
- **BUC primary flow with zero criteria** — fail (every primary flow must have at least one criterion).
- **Negative case implied but not enumerated in `arch/interfaces.json`** — emit criteria with rationale; flag for `qa/governance-check` to review whether the interface contracts need an additional error code.

## Definition of Done

1. Every BUC's primary flow has ≥ 1 criterion.
2. Every alternative flow has ≥ 1 criterion.
3. Every fitness function that ties to a BUC has ≥ 1 non-functional criterion.
4. Every criterion has source_requirement_ids non-empty.
5. `criteria.json` validates against the (v2+) `AcceptanceCriteria` schema.
6. `summary.md` is ≤ 200 words; lists criterion counts by pattern + by flow type.
