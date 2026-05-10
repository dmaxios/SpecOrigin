---
name: dev/test-strategy
description: Outline the project's test approach (levels, ratios, tooling) consistent with the architecture's quality attributes.
---

# `dev/test-strategy`

## When to Use

Use this skill once per project (and on revisions when the architecture changes materially) to author the `TestStrategy`: which test levels are in scope, target ratios across the test pyramid, tooling choices per level, and acceptance criteria for "test coverage." This is the *strategy*; concrete test cases are `qa/test-cases`.

Do **not** use this skill to author actual tests — that's downstream tooling. Don't use it to score existing tests — that's `qa/coverage-analysis`.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.languages[]` — primary language(s); influences tooling choices.
- `parameters.component_set_path` — `ComponentSet`. Per-component test depth follows responsibility complexity.
- `parameters.interfaces_path` — `InterfaceContracts`. Contract tests anchor on these.
- `parameters.fitness_specs_path` (optional) — `FitnessSpecs` with `measurement_method: automated-test` entries map directly to test categories.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated `spor/artifacts/` / `spor/runs/` paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

## Skill Execution

**Methodology** — primary references: ISTQB CTFL principles (cross-reference: `docs/methodology/qa-scope.md`); Mike Cohn test pyramid; *Continuous Delivery* (Humble & Farley) test-categorization. Full catalog: `docs/methodology/dev-scope.md` (aggregate-citation approach for dev/).

Procedure:

1. **Choose the target shape.** Default test pyramid:
   - **Unit** — many. Per-function/class. Fast (< 50ms each).
   - **Integration** — some. Per-component-internal-interaction. Medium (< 5s each).
   - **Contract** — many. Per `InterfaceContract`. Verifies producer-consumer schema agreement.
   - **System / E2E** — few. Per critical user journey from BUCs.
   - **Property / fuzz** — selectively. For data-handling components and parsers.
   - **Non-functional** — per fitness function (performance, load, soak; security: per `sec/sast-wrapper` / `sec/sca-wrapper` config).
2. **Tooling per level + language:**
   - TypeScript: `vitest` or `jest` (unit/integration); `pact` or `dredd` (contract); `playwright` (E2E).
   - Python: `pytest` (unit/integration); `schemathesis` (contract from OpenAPI); `playwright`/`selenium` (E2E); `hypothesis` (property).
   - Rust: built-in `#[test]` (unit); `cargo test` (integration); `pact-rust` (contract); `proptest` (property).
3. **Coverage targets (per level):**
   - Unit: ≥ 80% line coverage on owned code (excluding generated).
   - Integration: every cross-component edge in `arch/dependency-graph` has at least one integration test.
   - Contract: every `InterfaceContract` has both producer and consumer tests.
   - E2E: every BUC's primary flow has at least one happy-path E2E.
   - Non-functional: every `block`-severity fitness function has an automated check.
4. **Reflect quality-attribute weights.** High `reliability` ⇒ contract testing emphasized; high `modifiability` ⇒ unit-test discipline emphasized; high `security_envelope` ⇒ security-test integration emphasized.
5. **Cross-language project handling** — declare per-language strategies separately when languages diverge significantly; declare cross-language E2E strategy explicitly (typically in the language hosting the system entry point).

**Dispatch mode hint:** *light*. Structured authoring against a small input.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Test strategy    | `spor/runs/<run-id>/dev/test-strategy/strategy.json`              |
| Summary          | `spor/runs/<run-id>/dev/test-strategy/summary.md`                 |

`strategy.json` shape: `{ run_id, generated_at, levels: [{ level, tooling, coverage_target, rationale, applies_to_components: [] }], cross_language: { ... } }`.

## Error Handling

- **No languages specified** — fail.
- **Component set or interfaces missing** — fail (test strategy is component-anchored).
- **Pyramid distorted** (zero unit tests targeted) — emit but flag as `pyramid_warning: true` in summary.

## Definition of Done

1. Every test level has tooling + coverage target + rationale.
2. Every component is covered by at least one test level.
3. Every `block`-severity fitness function with `measurement_method: automated-test` has a corresponding test-strategy entry.
4. `strategy.json` validates against the (v2+) `TestStrategy` schema.
5. `summary.md` is ≤ 200 words and lists levels + tooling + coverage targets.
