# SimpleStock demo-fixture — expected outputs (ground truth)

Hand-authored ground truth for the [demo-fixture sources](../../../sources/re/demo-fixture/). When SpecOrigin runs the `re/`-only pipeline against the sources, the produced artifacts should land within tolerance of these reference files.

## Layout

Files are organized in per-skill subdirectories matching SKILL.md output paths and the meta runtime's run output (e.g. `.specorigin/state/runs/<run-id>/re/<skill>/<file>.json`). The `tests/fixtures/expected/` tree mirrors this exactly.

## Files

| File                                          | Produced by                  | Role                                                                  |
| --------------------------------------------- | ---------------------------- | --------------------------------------------------------------------- |
| `extract-requirements/requirements.json`      | `re/extract-requirements`    | 19 requirements; mixed kinds; deliberate atomicity bundling.          |
| `validate-requirements/defects.json`          | `re/validate-requirements`   | 0 errors, 2 warnings, 3 info — exercises the rule set.                |
| `quality-scorer/quality.json`                 | `re/quality-scorer`          | overall 0.892; deterministic + LLM-judgment dimensions split.         |
| `business-use-cases/buc-set.json`             | `re/business-use-cases`      | 4 BUCs covering 13 of 19 requirements; 6 attached as NFR-style.       |
| `business-use-cases/coverage.json`            | `re/business-use-cases`      | per-requirement consumption map with orphan reasons.                  |
| `governance-check/governance-report.json`     | `re/governance-check`        | verdict `pass` against the Phase 1 default policy set.                |

**Augmented 2026-05-08** with 4 missing-coverage items the original 15-requirement ground truth dropped: write-off events (RE-0016), display-affected-items-before-deactivate (RE-0017), on-demand CSV export (RE-0018), real-time report freshness (RE-0019).

## Tolerance

Hand-authored artifacts are reference, not bit-exact spec. For SpecOrigin runs against this fixture:

- **`requirements.json`** — count within ±3 of 19. Every functional requirement here should appear (text may differ); priority within ±1 MoSCoW level. Source-ref must point to an existing source.
- **`defects.json`** — `counts.error` must be 0. `counts.warning` and `counts.info` within ±2 of reference. The `R-ATOMIC` defect on `RE-0008` (or its semantic equivalent) should appear; the `R-PRIORITY` warning should fire on must-skew.
- **`quality.json`** — `overall_score` within ±0.05 of 0.892. Deterministic dimensions (clarity, atomicity, traceability, priority) bit-exact when reproducing the same defect counts; LLM dimensions (coverage, testability) within ±0.10.
- **`buc-set.json`** — 3–5 BUCs. Every BUC has at least one `primary_flow[]` step linking to a real requirement id. Actor naming may differ.
- **`governance-report.json`** — verdict `pass`. All `block`-severity policies pass.

Any drift outside tolerance signals a regression in the relevant skill or in the planner's chaining.

## Why the count tolerance is ±3 rather than ±2

Atomicity is a methodology judgment with inherent variance. The atomicity rule (after the 2026-05-08 tightening) bundles facets bound to a shared policy/timing/constraint and splits independent system behaviors. Reasonable reviewers can disagree on borderline cases by 1–3 requirements; the tolerance accounts for that. Drift > ±3 indicates a systematic methodology miscalibration (over- or under-splitting) that warrants a skill review, not a one-off re-run.

## What this fixture is *not*

- Not the only fixture for Phase 1+ measurement — Phase 5 adds two more (a brownfield refinement and a pure architecture-design slice). This is the v1 baseline.
- Not a real SDLC artifact — the Halberd Trading scenario is invented for this fixture.

## Cross-scope ground truth

The same fixture is the input for arch/ and sec/ stages downstream. Per-scope ground truth lives in sibling directories:

- [`tests/fixtures/expected/arch/demo-fixture/`](../../arch/demo-fixture/) — 5 components, 5 entities, 8 interfaces, 6 fitness functions, dependency graph, integration designs, quality 0.871, governance pass.
- [`tests/fixtures/expected/sec/demo-fixture/`](../../sec/demo-fixture/) — STRIDE threat model, GDPR compliance, policy violations.

A Phase 3 cross-scope E2E run produces all three sets in one approved plan; the orchestrator chains `re/planner` → `arch/planner` with `sec/planner` consulted on declared triggers (per the meta's *Cross-scope planning* and *Backward signals* sections).

## Cross-planner consultation expectation

Per the `re/planner` trigger rules, the GDPR mention in `privacy-note.md` should fire a `re/planner → sec/planner` consultation. The consultation event appears in the `metadata.consulted_planners` of the `PlannerOutput` for this run.

In a Phase 3 E2E run, `arch/planner` *also* fires its own consultation triggers (external integration to M365, data-residency constraint, RBAC design) — both consultations should appear in the composed plan's `metadata.consulted_planners`.
