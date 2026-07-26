---
name: dev-test-strategy
description: Outline the project's test approach (levels, ratios, tooling) consistent with the architecture's quality attributes.
metadata:
  canonical_name: dev/test-strategy
  produces:
  - dev/test-strategy/strategy.json
  promotes_to: test-strategy
  kind: capability
  exec: llm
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
- `parameters.delivery_style` (optional) — `classical | agile | hybrid`. Default `hybrid`. Sourced from `<framework-root>/specorigin/configs/project.yaml` via the orchestrator's resolution summary; the planner sets this on emitted actions. Drives the emit-shape per the Delivery-style sensitivity subsection below.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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

### Delivery-style sensitivity

The methodology body underwriting this skill is **the dev/ aggregate (ISTQB CTFL principles + Mike Cohn test pyramid + *Continuous Delivery*) regardless of `delivery_style`** (see `docs/methodology/dev-scope.md`). `parameters.delivery_style` adjusts only the *artifact-template overlay* — when tests run relative to development, gate semantics, and pyramid composition emphasis:

| Aspect | `classical` (PMBOK 6 + IEEE 829 phase-test templates) | `agile` (Continuous Delivery + shift-left + TDD templates) | `hybrid` (default) |
| ------ | ----------------------------------------------------- | ---------------------------------------------------------- | ------------------- |
| Sequencing | Tests-after-build per phase: dev complete → test phase begins. Unit + integration during dev; system test as a separate phase | Continuous + shift-left: every increment includes its tests; failing tests block the increment from "done"; TDD encouraged but not mandated | Hybrid: phase-end E2E + per-sprint TDD/CI inside phases |
| Pyramid composition | Targets weighted toward system/E2E (full-system gates dominate) | Targets weighted toward unit + integration + contract; E2E reserved for critical user journeys | Phase: full pyramid; sprint: unit-and-integration emphasis |
| Gate semantics | Test phase exit = "all `block`-severity defects closed" + coverage targets met against baseline | Definition of Done per increment + release readiness across the increment set | Phase exit gate + per-increment DoD |
| Toolchain emphasis | Test-management tools (TestRail / Zephyr) for phase-bound test execution; coverage from periodic full runs | CI-integrated tooling; coverage from every commit; mutation testing where feasible | Both: test-management at phase boundary + CI-integrated within |
| Test data strategy | Phase-bound test environments with curated data per phase | Per-sprint test data refresh; ephemeral environments preferred | Phase-bound + sprint-bound layered |
| Re-run trigger | Significant scope change → strategy revision; otherwise stable for the project | Significant architecture change OR new quality-attribute goal; otherwise reviewed at each release | Phase boundary or significant cross-component change |

**Dispatch mode hint:** *light*. Structured authoring against a small input.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Test strategy    | `<run-dir>/dev/test-strategy/strategy.json`              |
| Summary          | `<run-dir>/dev/test-strategy/summary.md`                 |

`strategy.json` shape: `{ run_id, generated_at, delivery_style, levels: [{ level, tooling, coverage_target, rationale, applies_to_components: [] }], cross_language: { ... }, sequencing: "phase-bound" | "continuous" | "phase+sprint" }`.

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
