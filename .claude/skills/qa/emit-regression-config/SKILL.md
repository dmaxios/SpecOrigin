---
name: qa-emit-regression-config
description: Emit CI test-selection config (tags / globs / sharding hints / matrix) from qa/regression-set + qa/test-cases. Inline.
metadata:
  canonical_name: qa/emit-regression-config
  layer: bridge
  consumes:
  - qa/regression-set/regression-set.json
  - qa/test-cases/test-cases.json
  - dev/test-strategy/strategy.json
  produces:
  - qa/emit-regression-config/brief.md
  - qa/emit-regression-config/manifest.json
  kind: capability
  exec: deterministic
---
# `qa/emit-regression-config`

## When to Use

Use this skill to emit **CI test-selection config** — tag-based test filters, glob include/exclude patterns, sharding hints, CI matrix definitions — that lets a CI pipeline run the right subset of tests at the right stage (smoke / regression / full / nightly).

Inline (no subagent) because regression-config is a templated transformation from `qa/regression-set` (which tests are in the regression set) + `qa/test-cases` (test metadata + tags).

Position: after `qa/regression-set` + `qa/test-cases` + `qa/emit-tests` (the emitted tests carry the tags this config selects).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source regression set** — `qa/regression-set/regression-set.json` declares the regression suite composition: which test cases are in `smoke`, `regression`, `full`, `nightly` (and any custom buckets)
2. **Source test cases** — `qa/test-cases/test-cases.json` for tag metadata per test (`@smoke`, `@regression`, `@auth`, `@e2e`, etc.)
3. **Source test strategy** — `dev/test-strategy/strategy.json` for sharding strategy + parallelism budget at CI tier
4. **Tech-stack context** — CI platform: GitHub Actions (`.github/workflows/`), GitLab CI (`.gitlab-ci.yml`), CircleCI (`.circleci/config.yml`), Azure Pipelines (`azure-pipelines.yml`), Jenkins (`Jenkinsfile`)
5. **Stage-to-suite mapping** — `pull_request` → smoke; `push` to default branch → regression; `schedule` (nightly) → full; release-branch tag → full + perf

## Emission procedure

1. **Test-runner tag filters** — emit per-runner tag-filter snippets:
   - vitest — `--reporter` + `--testNamePattern` or `--shard` + `vitest.config.ts > test.filter`
   - jest — `--testPathPattern` + `--testNamePattern` (tags via Jest's `describe.each` or `jest-runner-groups`)
   - pytest — `-m smoke` / `-m "regression and not slow"` (pytest markers)
   - cargo-nextest — `--filter-expr` with tag expressions
2. **Sharding hints** — emit per-platform shard configuration:
   - GitHub Actions — `strategy.matrix.shard: [1, 2, 3, 4]` + `--shard ${{matrix.shard}}/4` runner arg
   - GitLab — `parallel: 4` + `$CI_NODE_INDEX` env
3. **CI matrix per stage** — emit workflow file with jobs per stage:
   - `smoke` job — `on: pull_request` + smoke-tag filter + fail-fast
   - `regression` job — `on: push` to main + regression-tag filter
   - `nightly` job — `on: schedule: '0 2 * * *'` + full-suite + no fail-fast
4. **Test report aggregation** — emit JUnit-XML / Allure / similar reporter wiring so CI dashboards aggregate; matches `dev/test-strategy.report_format`
5. **Flake quarantine declaration (optional)** — for tests tagged `@flaky` in test-cases, emit a sibling quarantine config (separate suite that doesn't block merges); a CI workflow checks the quarantine count and surfaces it

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Canonical brief       | `<run-dir>/qa/emit-regression-config/brief.md`           |
| Bridge manifest       | `<run-dir>/qa/emit-regression-config/manifest.json`      |
| Summary               | `<run-dir>/qa/emit-regression-config/summary.md`         |
| CI workflow files     | `<scaffold-project>/.github/workflows/*.yml` (or platform equiv)  |
| Runner filter configs | `<scaffold-project>/...` (per runner)                             |

Manifest follows inline Wave B contract.

## Quality gates

- **brief_completeness_check** — all 5 sections; regression-set + test-cases resolvable
- **emission_consistency_check** — every regression bucket (`smoke`, `regression`, `full`, `nightly`) has a CI stage; every test in regression-set carries a tag the filter selects; sharding matches `strategy.json.parallelism`; nightly runs without fail-fast (so partial failures surface fully)

## Definition of Done

1. `brief.md` populated
2. CI workflow file per stage emitted
3. Runner filter config emitted
4. Sharding hints encoded
5. Test-report aggregation wired
6. Flake quarantine emitted when applicable
7. Quality gates ran
