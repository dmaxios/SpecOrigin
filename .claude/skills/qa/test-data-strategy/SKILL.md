---
name: qa-test-data-strategy
description: Define test-data approach (fixtures, generation, masking, lifecycle) consistent with privacy and security policies.
metadata:
  canonical_name: qa/test-data-strategy
  produces:
  - qa/test-data-strategy/per-entity.json
  - qa/test-data-strategy/strategy.json
  kind: capability
  exec: llm
---
# `qa/test-data-strategy`

## When to Use

Use this skill once per project (and on revisions when data model or compliance posture changes) to author the `TestDataStrategy`: what test data exists, how it's sourced, how personal data is handled, how it stays in sync with schema evolution. The strategy is consumed by `qa/test-cases` (which references concrete fixtures) and by environment provisioning (which seeds them).

Do **not** use this skill to author actual fixture data — that's downstream tooling. Don't use it for production data masking — that's a data-engineering / security concern outside SpecOrigin.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.data_model_path` — `DataModel` from `arch/data-architecture`. Sensitivity-tagged entities drive masking rules.
- `parameters.test_plan_path` — `TestPlan` (environments declared here).
- `parameters.compliance_path` (optional) — `sec/compliance.json`. GDPR / HIPAA controls influence masking strictness.
- `parameters.languages[]` — primary language(s); influences fixture format choices.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: ISTQB CTFL §4 (Test analysis and design) + §5 (Managing test activities). Full catalog + supplementary references (object-mother / factory pattern; anonymization techniques: k-anonymity, differential privacy; data-classification-driven masking; GDPR Art. 32, HIPAA Safe Harbor): `docs/methodology/qa-scope.md`.

Procedure:

1. **Sourcing decision per entity:**
   - **Synthetic** — generated via factory pattern (Faker / FactoryBoy / FactoryBot). Default for entities without sensitivity tags.
   - **Anonymized production-like** — synthetic data shaped like real production distributions (used for performance / load tests). Distribution shapes documented; never literal production rows.
   - **Hand-crafted scenario** — explicit fixtures for edge cases (e.g. boundary values, specific BUC scenarios). Used for acceptance-level tests.
   - **Forbidden:** real production data, even masked. Anonymization-after-the-fact has well-documented re-identification risks; default to fully-synthetic.
2. **Masking rules per sensitivity tag:**
   - Personal data (name, email, phone, address): always synthetic; never derived from real records.
   - Financial / payment: always synthetic; PCI-DSS test data per the standard's test-card numbers (which are public-domain non-functional).
   - Credentials: always synthetic; test secrets distinct from any production secret format.
3. **Fixture format:**
   - Per language: factory-functions (TS `createSku()`, Python `SkuFactory.build()`), JSON files for static fixtures, SQL seeds for integration tests against real databases.
   - Versioned with the schema: when `arch/data-model.json` changes, fixtures change in the same PR.
4. **Lifecycle:**
   - Per-test isolation: each test creates its own fixtures (transactional rollback or namespace isolation).
   - Shared fixtures only for read-only data (reference data, lookup tables).
   - No cross-test mutable state.
5. **Environment-specific concerns:**
   - Local: full fixture set seeded; fast cycle.
   - CI: full fixture set seeded per test run; isolated DB instance.
   - Staging: synthetic but realistic-volume; populated by ETL from synthetic generators, not from production.

**Dispatch mode hint:** *light*. Structured authoring against the data model.

## Outputs

| Output                    | Path                                                              |
| ------------------------- | ----------------------------------------------------------------- |
| Test-data strategy        | `<run-dir>/qa/test-data-strategy/strategy.json`          |
| Per-entity sourcing rules | `<run-dir>/qa/test-data-strategy/per-entity.json`        |
| Summary                   | `<run-dir>/qa/test-data-strategy/summary.md`             |

`strategy.json` shape: `{ run_id, generated_at, sourcing_rules, masking_rules, fixture_formats, lifecycle, environments }`.
`per-entity.json` shape: `{ entity_id: { sourcing, masking, fixture_format, lifecycle_strategy } }`.

## Error Handling

- **Data model missing** — fail.
- **Real production data referenced** — fail with `{ error: "production_data_forbidden" }`.
- **Sensitive entity with no masking rule** — fail with the entity id and recommended rule.

## Definition of Done

1. Every entity in `arch/data-model.json` has a sourcing decision and (if sensitivity-tagged) a masking rule.
2. Lifecycle covers per-test isolation and shared-data exceptions.
3. Every named environment has a fixture-population approach.
4. `summary.md` is ≤ 200 words; lists sourcing breakdown by entity count + masking-rule coverage.
