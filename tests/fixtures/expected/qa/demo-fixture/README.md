# SimpleStock demo-fixture — qa/ expected outputs (ground truth)

Hand-authored reference for the v2 qa/ pipeline. Inputs: the demo-fixture sources + upstream [re/](../../re/demo-fixture/) + [arch/](../../arch/demo-fixture/) + [sec/](../../sec/demo-fixture/) + [dev/](../../dev/demo-fixture/) ground truth.

## Layout

Files are organized in per-skill subdirectories matching SKILL.md output paths and the meta runtime's run output (e.g. `.specorigin/state/runs/<run-id>/qa/<skill>/<file>.json`). Three skills produce a `coverage.json` (acceptance-criteria, test-cases, coverage-analysis) — disambiguated by parent directory.

## Files

| File                                                | Produced by               | Role                                                              |
| --------------------------------------------------- | ------------------------- | ----------------------------------------------------------------- |
| `test-plan/test-plan.json`                          | `qa/test-plan`            | Scope, 5 levels with entry/exit criteria, 4 environments, 4 risk items. |
| `acceptance-criteria/criteria.json`                 | `qa/acceptance-criteria`  | 16 ACs across 4 BUCs + 2 fitness-rule criteria.                   |
| `acceptance-criteria/coverage.json`                 | `qa/acceptance-criteria`  | BUC → criteria + fitness → criteria; 0 orphans.                  |
| `test-cases/test-cases.json`                        | `qa/test-cases`           | 26 test cases; 92% automated; mix of positive/negative/exception.  |
| `test-cases/coverage.json`                          | `qa/test-cases`           | criterion → test cases; 100% criterion coverage.                  |
| `coverage-analysis/coverage.json`                   | `qa/coverage-analysis`    | Multi-view coverage; overall_score 0.91; gaps surfaced for RE-0002, RE-0016. |
| `test-data-strategy/strategy.json`                  | `qa/test-data-strategy`   | Synthetic-default sourcing; PII masking; lifecycle per environment. |
| `test-data-strategy/per-entity.json`                | `qa/test-data-strategy`   | ENT-0001..ENT-0005 sourcing rules.                                |
| `regression-set/regression-set.json`                | `qa/regression-set`       | 18 cases, est. 23m30s; 100% fitness coverage; ≤ 30min budget.     |
| `governance-check/governance-report.json`           | `qa/governance-check`     | verdict `pass`; 10 policies pass; 0 block-failures.               |

## Tolerance

- **`test-plan.json`** — must declare unit + integration + system levels; ≥ 2 environments with data-source rules; ≥ 3 risk items.
- **`criteria.json`** — count within ±4 of 16; every BUC primary flow has ≥ 1 must-priority criterion.
- **`test-cases.json`** — count within ±6 of 26; automation ratio ≥ 0.70; every must-priority criterion has ≥ 1 test case.
- **`coverage-analysis.json`** — `overall_score` within ±0.05 of 0.91; fitness-coverage 1.0 (every block-severity FF covered).
- **`test-data-strategy.json`** — must cover every entity in arch/data-model.json; ENT-0003 (PII) must have masking rule.
- **`regression-set.json`** — estimated runtime ≤ target_runtime; every block-severity fitness function in regression set.
- **`governance-report.json`** — verdict `pass`; zero `block_failures`.

Drift > tolerance signals a regression in qa/* skills or in the qa/planner's chaining.
