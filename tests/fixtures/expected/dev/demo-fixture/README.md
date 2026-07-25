# SimpleStock demo-fixture — dev/ expected outputs (ground truth)

Hand-authored reference for the v2 dev/ pipeline against the [demo-fixture sources](../../../sources/re/demo-fixture/) and the upstream [re/](../../re/demo-fixture/) + [arch/](../../arch/demo-fixture/) + [sec/](../../sec/demo-fixture/) ground truth.

## Layout

Files are organized in per-skill subdirectories matching SKILL.md output paths and the meta runtime's run output (e.g. `.specorigin/state/runs/<run-id>/dev/<skill>/<file>.json`). Three skills produce a `policy.json` (code-review, dependency, error-handling) — disambiguated by parent directory.

## Files

| File                                                | Produced by                | Role                                                                  |
| --------------------------------------------------- | -------------------------- | --------------------------------------------------------------------- |
| `refine-prp/prp.json`                               | `dev/refine-prp`           | 6 work units mapping to 5 components + cross-cutting; critical path identified. |
| `decompose-tasks/tasks.json`                        | `dev/decompose-tasks`      | 26 tasks ≤ 6h granularity; 117h total estimate.                       |
| `coding-standard/standard.json`                     | `dev/coding-standard`      | TypeScript-only; strict ESLint + Prettier; severity overrides for audit-critical paths. |
| `test-strategy/strategy.json`                       | `dev/test-strategy`        | 5 levels (unit/integration/contract/system/non-functional); coverage targets per level. |
| `code-review-policy/policy.json`                    | `dev/code-review-policy`   | 2-dev team policy; 5 change classes; security-sensitive path gating.  |
| `dependency-policy/policy.json`                     | `dev/dependency-policy`    | Allowlist-only; exact pinning; license posture (MIT/Apache OK; AGPL/GPL denied). |
| `dependency-policy/allowlist.json`                  | `dev/dependency-policy`    | 10 direct npm dependencies seeded from arch/integrations + components. |
| `error-handling-policy/policy.json`                 | `dev/error-handling-policy`| Structured error envelope; throw-vs-return rule; retry at integration boundary only. |
| `observability-design/design.json`                  | `dev/observability-design` | Pino logs, Prometheus metrics tied to fitness functions, OTel tracing. |
| `governance-check/governance-report.json`           | `dev/governance-check`     | verdict `pass`; 9 block-severity policies pass + 1 warn (critical-path parallelization recommendation). |

## Tolerance

- **`prp.json`** — work-unit count within [4, 8]; every component CMP-0001..CMP-0005 owned by exactly one WU; critical path includes WU-0004 (AuthGateway).
- **`tasks.json`** — task count within ±5; every task ≤ 8 hours (≤ 1 day granularity); zero unbalanced work units.
- **`coding-standard.json`** — language must be typescript; formatter must be declared; ≥ 1 severity override flagged on no-explicit-any or equivalent strict rule.
- **`test-strategy.json`** — must declare unit + integration + contract levels at minimum; coverage targets within ±0.10.
- **`code-review-policy.json`** — must declare ≥ 1 change class with reviewer requirement; security-sensitive paths must include auth + audit dirs.
- **`dependency-policy.json`** — license-deny list must include AGPL or GPL-3.0 family; CVE block_threshold must be high or critical.
- **`error-handling-policy.json`** — must declare structured-error fields including `code` + `correlation_id`; retry-placement rule must restrict retry to integration boundary.
- **`observability-design.json`** — every block-severity fitness function must have ≥ 1 metric or alert mapped to it.
- **`governance-report.json`** — verdict `pass`; zero `block_failures`.

Drift outside tolerance signals a regression in the relevant skill or in the dev/planner's chaining of upstream artifacts.
