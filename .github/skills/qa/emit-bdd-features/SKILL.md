---
name: qa-emit-bdd-features
description: Emit Gherkin .feature files from qa/acceptance-criteria Given-When-Then patterns. Inline (templated transformation).
metadata:
  canonical_name: qa/emit-bdd-features
  layer: bridge
  consumes:
  - qa/acceptance-criteria/criteria.json
  - arch/system-use-cases/system-use-cases.json
  - re/business-use-cases/buc-set.json
  produces:
  - qa/emit-bdd-features/brief.md
  - qa/emit-bdd-features/manifest.json
  kind: capability
  exec: llm
---
# `qa/emit-bdd-features`

## When to Use

Use this skill to emit **Gherkin `.feature` files** — BDD-style behavior specifications consumable by Cucumber / SpecFlow / Behat / pytest-bdd / behave / etc. Inline (no subagent) because `qa/acceptance-criteria` already produces structured Given-When-Then data; this skill is a templated transformation.

Position: after `qa/acceptance-criteria` has produced `criteria.json`. Often the first qa/ bridge skill to run; its output feeds `qa/emit-tests` (which emits step-definition implementations).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

Even though inline, manifest records the brief assembly:

1. **Source criteria** — entries from `criteria.json` (each criterion has scenario_name + Given-When-Then steps or a rule-table)
2. **Source SUCs** — `system-use-cases.json` entries linked from criteria (provides the *behavior* context the Gherkin scenarios verify)
3. **Source BUCs** — `buc-set.json` for the user-goal language used in feature descriptions
4. **Tech-stack context** — which BDD framework (Cucumber / SpecFlow / pytest-bdd / behave) — drives `.feature` syntax variations (mostly stable but tagging conventions differ)
5. **Tagging conventions** — `@smoke`, `@regression`, `@security`, `@auth-required` etc. derived from criterion metadata

## Emission procedure

1. **One `.feature` file per SUC** (or per BUC if SUCs are coarser-grained). Filename: kebab-case of the SUC name (e.g. `place-order.feature`).
2. **Feature header:**
   ```gherkin
   Feature: Place an order
     As a Customer
     I want to submit an order
     So that I receive the goods

     Background:
       Given the user is authenticated
       And the cart has at least one item
   ```
   The header maps from BUC actor + goal + benefit; the Background captures SUC preconditions that apply to every scenario.
3. **One Scenario per criterion** in the SUC's coverage. Map criterion → scenario:
   - Criterion name → Scenario name
   - Criterion's Given steps → Gherkin Given (with `And` for additional)
   - Criterion's When step → Gherkin When
   - Criterion's Then steps → Gherkin Then (with `And` for additional)
4. **Scenario Outline** for rule-table criteria — emit an Examples table.
5. **Tags** per criterion's metadata: `@smoke` (smoke-test critical-path), `@regression` (in regression set), `@security` (auth/authz criteria), `@compliance` (regulatory-mandated criteria).
6. **Step-definition hints** — for each Gherkin step, emit a code comment with the criterion's `acceptance` text + the suggested step-definition function name. `qa/emit-tests` consumes these hints.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/qa/emit-bdd-features/brief.md`                         |
| Bridge manifest    | `<run-dir>/qa/emit-bdd-features/manifest.json`                    |
| Summary            | `<run-dir>/qa/emit-bdd-features/summary.md`                       |
| Feature files      | `<scaffold-project>/<features-dir>/*.feature` (canonical, framework-emitted) |

Manifest follows the inline Wave B contract (`delegation: "inline"`, `brief_canonical: false`).

## Quality gates

- **brief_completeness_check** — criteria + SUC + BUC sources cited; tagging conventions populated
- **emission_consistency_check** — every criterion in `criteria.json` has a scenario in some `.feature`; every SUC primary flow has at least one feature file; tags applied consistently

## Definition of Done

1. `brief.md` populated
2. `.feature` file per SUC (or per BUC if no SUCs)
3. Every criterion produces a scenario; rule-tables produce Scenario Outline + Examples
4. Tags applied per criterion metadata
5. Step-definition hints present
6. Quality gates ran

## Downstream

`qa/emit-tests` consumes these `.feature` files + their step-definition hints to emit step-definition code (the executable test layer beneath BDD).
