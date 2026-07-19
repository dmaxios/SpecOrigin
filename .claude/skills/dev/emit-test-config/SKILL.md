---
name: dev-emit-test-config
description: Emit test-framework config (vitest.config / jest.config / pytest.ini / cargo-nextest / dotnet-test-runsettings) from dev/test-strategy. Inline.
metadata:
  canonical_name: dev/emit-test-config
  layer: bridge
  consumes:
  - dev/test-strategy/strategy.json
  - dev/coding-standard/standard.json
  - qa/test-data-strategy/strategy.json
  produces:
  - dev/emit-test-config/brief.md
  - dev/emit-test-config/manifest.json
  kind: capability
  exec: deterministic
---
# `dev/emit-test-config`

## When to Use

Use this skill to emit **test-framework config files** that turn `dev/test-strategy` into runnable runner configuration — `vitest.config.ts`, `jest.config.js`, `pyproject.toml [tool.pytest.ini_options]`, `Cargo.toml [profile.test]` + `.config/nextest.toml`, `.runsettings` for dotnet test, etc.

Inline (no subagent) because test-runner config schemas are stable; emission is a templated transformation.

Position: after `dev/scaffold-project` + `dev/test-strategy`. Runs alongside `dev/emit-lint-config` / `dev/emit-dependency-config` (Wave C) — these 4 config emitters often complete together.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source strategy** — `dev/test-strategy/strategy.json` declares test pyramid ratios, framework choice, coverage targets, parallelism, timeout policy
2. **Source coding-standard** — `dev/coding-standard/standard.json` for assertion-library + mocking conventions (consistent style across config + test code)
3. **Source test-data strategy** — `qa/test-data-strategy/strategy.json` for fixture / factory wiring (where the runner picks fixtures up)
4. **Tech-stack context** — runner per language: vitest / jest / mocha for Node-TS; pytest + plugins (pytest-cov, pytest-xdist, pytest-mock) for Python; cargo-nextest / cargo-test for Rust; xunit / nunit / mstest for .NET; junit5 + surefire/failsafe for Java; gotestsum for Go
5. **Coverage thresholds** — emit branch / line / function thresholds matching `strategy.json.coverage_targets`

## Emission procedure

1. **Per language / runner**, emit canonical config:
   - **vitest** — `vitest.config.ts` with `test.environment`, `test.globals`, `test.coverage` (provider, thresholds, include/exclude), `test.setupFiles`, `test.pool` for parallelism
   - **jest** — `jest.config.js` with `testEnvironment`, `coverageThreshold`, `setupFilesAfterEach`, `testPathIgnorePatterns`, `transform`
   - **pytest** — `pyproject.toml` `[tool.pytest.ini_options]` with `testpaths`, `markers`, `addopts` (coverage flags), `xdist` worker count; companion `.coveragerc` with `[run]` + `[report]` thresholds
   - **cargo-nextest** — `.config/nextest.toml` with `[profile.ci]` (retries, slow-timeout, fail-fast)
   - **dotnet test** — `coverlet.runsettings` or `.runsettings` with `<DataCollector>` for coverage + `<TestRunParameters>`
   - **junit5** — `pom.xml` `surefire-plugin` config or `build.gradle.kts` `tasks.test` block
2. **Coverage** — encode `strategy.json.coverage_targets` (e.g. lines >= 80%, branches >= 70%) as enforcement thresholds; CI fails on regression
3. **Parallelism** — encode `strategy.json.parallelism` setting (worker count, fork-per-test-file vs single-process)
4. **Timeout / retry** — encode `strategy.json.timeout_policy` (default 30s; long-running tagged `@slow` with higher cap)
5. **Test discovery / glob** — encode test-file patterns per language convention: `**/*.test.ts`, `**/test_*.py` + `**/*_test.py`, `**/*.spec.ts`, etc.
6. **Fixture / setup wiring** — point runner setupFiles at the fixtures emitted by `qa/emit-fixtures` (when present in scaffold)

## Outputs

| Output              | Path                                                              |
| ------------------- | ----------------------------------------------------------------- |
| Canonical brief     | `<run-dir>/dev/emit-test-config/brief.md`                |
| Bridge manifest     | `<run-dir>/dev/emit-test-config/manifest.json`           |
| Summary             | `<run-dir>/dev/emit-test-config/summary.md`              |
| Runner config files | `<scaffold-project>/...` (per language)                           |

Manifest follows inline Wave B contract.

## Quality gates

- **brief_completeness_check** — all 5 sections; `strategy.json` resolvable
- **emission_consistency_check** — every language in the scaffold has a runner config; coverage thresholds match `strategy.json`; parallelism + timeout encoded; fixture setupFiles wired (when fixtures exist)

## Definition of Done

1. `brief.md` populated
2. Per-language runner config emitted
3. Coverage thresholds enforced
4. Parallelism / timeout encoded
5. Fixture wiring present when applicable
6. Quality gates ran
