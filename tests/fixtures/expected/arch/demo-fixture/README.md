# SimpleStock demo-fixture — arch/ ground truth

Hand-authored ground truth for the architecture stage of the SimpleStock demo-fixture. Consumes the [re/ ground truth](../../re/demo-fixture/) and represents what an `arch/` pipeline should produce against it.

## Layout

Files are organized in per-skill subdirectories matching SKILL.md output paths and the meta runtime's run output (e.g. `.specorigin/state/runs/<run-id>/arch/<skill>/<file>.json`). Note that `arch/dependency-graph` produces `graph.json` (not `dependency-graph.json` — that was a legacy mismatch, now corrected).

## Files

| File                                                | Produced by                  | Role                                                                       |
| --------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------- |
| `component-design/component-set.json`               | `arch/component-design`      | 5 components (Inventory, Suppliers, Reports, Auth, Audit) at medium granularity |
| `data-architecture/data-model.json`                 | `arch/data-architecture`     | 5 entities; mixed mutable / append-only lifecycles; 4 relationships; cross-component data-flow consistency declared |
| `interface-contract/interfaces.json`                | `arch/interface-contract`    | 8 contracts (6 internal + 2 external); idempotency declared on every async/mutating |
| `fitness-spec/fitness-specs.json`                   | `arch/fitness-spec`          | 6 fitness functions covering performance, reliability, security; 1 manual-review |
| `dependency-graph/graph.json`                       | `arch/dependency-graph`      | Acyclic; one entry point (Reports); one sink (Audit); no orphans |
| `integration-design/integrations.json`              | `arch/integration-design`    | M365 (vendor-locked, circuit-broken) + NetworkShare (retry-tolerant) |
| `quality-attributes/quality.json`                   | `arch/quality-attributes`    | 8-dimension rubric; overall 0.871; weakest is decision_documentation (no ADRs in fixture) |
| `governance-check/governance-report.json`           | `arch/governance-check`      | verdict `pass`; 9 of 11 policies pass on substance; 2 warnings on missing ADRs |

## Tolerance for SpecOrigin runs

Same philosophy as the [re/ ground truth](../../re/demo-fixture/README.md): hand-authored is reference, not bit-exact. Tolerance bands:

- **`component-set.json`** — 4–7 components at `medium` granularity. Naming may differ. Every functional requirement must be owned by exactly one component.
- **`data-model.json`** — 4–7 entities. Single owner per entity (block on multi-owner). Cross-component flows declared with a consistency level.
- **`interfaces.json`** — 6–10 contracts. Every async contract has an idempotency strategy (block on missing).
- **`fitness-specs.json`** — every non-functional requirement maps to ≥ 1 fitness function (block); thresholds have units (block).
- **`dependency-graph.json`** — `cycles[].severity == "critical"` count must be 0. Event-mediated cycles allowed.
- **`integrations.json`** — every `boundary: external` interface has a corresponding integration design entry.
- **`quality.json`** — `overall_score` within ±0.10 of 0.871 (looser than re/ because three dimensions are LLM-judgment).
- **`governance-report.json`** — verdict `pass`. All `block`-severity policies pass.

A real run that records 1–2 ADRs (M365 SSO lock-in; sync-vs-async audit dispatch) should clear the `GA-ADR-PRESENT` and `GA-VENDOR-LOCK-FLAG` warnings — moving the fixture from "verdict pass with 2 warnings" to "verdict pass with 0 warnings".

## What this fixture deliberately leaves loose

- **Specific data persistence engine.** Choosing PostgreSQL vs. DynamoDB vs. SQLite is an `arch/decision-record` concern, not a data-architecture concern. Ground truth doesn't pin a specific engine.
- **Concrete API URL paths.** `interfaces.json` names operations and shapes; URL design is implementation detail.
- **CSV column order.** `RE-0019` (real-time accuracy) and the bookkeeper template are noted but the actual column list is per-deployment configuration.

A SpecOrigin run that pins these prematurely should fail an `arch/clarification-handler` round, not pass through governance.
