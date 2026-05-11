---
name: qa/emit-fixtures
description: Emit test fixtures / factories / seed data from qa/test-data-strategy + data-model + access-control roles. Inline (templated emission).
layer: bridge
consumes:
  - qa/test-data-strategy/strategy.json
  - qa/test-data-strategy/per-entity.json
  - arch/data-architecture/data-model.json
  - sec/access-control-model/access-control.json
  - dev/coding-standard/standard.json
---

# `qa/emit-fixtures`

## When to Use

Use this skill to emit **test fixtures, factories, and seed data** — the data structures tests use to set up scenarios. Inline (no subagent) because data emission is templated from the test-data-strategy spec.

Position: after `qa/test-data-strategy` is complete and before/alongside `qa/emit-tests` (the tests reference these fixtures).

## Brief sections

1. **Source strategy** — `qa/test-data-strategy/strategy.json` declares the data approach (literal fixtures / programmatic factories / faker generation / replayed production samples)
2. **Per-entity data** — `qa/test-data-strategy/per-entity.json` lists which entities need fixtures + the volume + the variation pattern
3. **Entity schemas** — `arch/data-architecture/data-model.json` for type-correct fixture emission
4. **Role / user fixtures** — `sec/access-control-model/access-control.json` drives auth-context fixtures (one fixture user per role for tests)
5. **Tech-stack context** — fixture library (factory_bot / factory_boy / fishery / @faker-js/faker / Bogus / etc.) per tech profile
6. **Masking rules** — personal-data masking per privacy policy (relevant when strategy includes replayed production samples)

## Emission procedure

1. **Per entity**, emit a factory function or fixture file:
   - Literal-fixture entities: emit `<entity>.fixtures.json` with hand-curated sample records
   - Factory entities: emit a factory function (e.g. `orderFactory.build()`) that returns a fresh entity with sensible defaults; expose overrides for test customization
   - Faker-generation entities: emit a factory using the faker library + locale-appropriate fake values
2. **Per role**, emit a user fixture: `<role>-user.fixtures.json` (e.g. `customer-user.fixtures.json`) with a canonical authenticated user for that role.
3. **Masking application** when strategy includes replayed production samples: emit a `mask.config.json` declaring which fields get masked + the masking strategy (hash / redact / fake-replace).
4. **Per-relationship**, emit cohesive fixture sets (a customer + their orders + the order's line items, so tests can use a coherent graph).

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `spor/runs/<run-id>/qa/emit-fixtures/brief.md`                             |
| Bridge manifest    | `spor/runs/<run-id>/qa/emit-fixtures/manifest.json`                        |
| Summary            | `spor/runs/<run-id>/qa/emit-fixtures/summary.md`                           |
| Fixture files      | `<scaffold-project>/<fixtures-dir>/...` (canonical, framework-emitted)     |

Manifest follows the inline Wave B contract.

## Quality gates

- **brief_completeness_check** — all 6 sections; strategy + per-entity spec + entity schemas resolved
- **emission_consistency_check** — every entity in `per-entity.json` has a fixture/factory; every role in access-control has a user fixture; masking rules applied where strategy declares replayed samples; relationship integrity preserved in cohesive fixture sets

## Definition of Done

1. `brief.md` populated
2. Per-entity factories/fixtures emitted; type-correct against data-model
3. Per-role user fixtures emitted
4. Masking config emitted (when applicable)
5. Relationship cohesion preserved
6. Quality gates ran

## Downstream consumers

- `qa/emit-tests` (subagent) — imports fixtures + factories for test arrangement
- `dev/emit-business-logic` integration tests — uses fixtures for repository test setup
- `dev/scaffold-project` development DB seed step (when configured) — bootstraps a local dev DB with fixture data

## Wave B complete after this skill

This is the last Wave B work item. The bridge layer covers:
- **Spec** layer: 67 skills (62 original + 5 added 2026-05-11)
- **Bridge** layer: 9 Wave A + 13 Wave B = 22 skills covering all of arch/, ux/, dev/, qa/
- **Integration** layer: ADR-007 architecture; no skills authored yet

A project running the full pipeline now goes from source documents to:
- Visual diagrams (arch + ux Wave A renders) — viewable
- Machine-readable API specs (arch/emit-api-specs) — consumable by gateways + clients
- Project skeleton (dev/scaffold-project) — runnable shell
- Implementation code (dev/emit-* family) — emitted to scaffold tree, downstream-derived
- BDD feature specs (qa/emit-bdd-features) — readable acceptance specs
- Executable tests (qa/emit-tests) — runs against emitted code
- Test fixtures (this skill) — supports test execution

The "too abstracted" complaint from 2026-05-11 is now addressed end-to-end: a developer opens spor/runs/<run-id>/ and finds artifacts they can see, run, compile, AND execute tests against.
