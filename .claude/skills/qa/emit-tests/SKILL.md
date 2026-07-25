---
name: qa-emit-tests
description: Emit executable test code (unit / integration / e2e / contract) from test-cases + acceptance-criteria + SUCs + emitted code. Subagent-delegated; brief.md is canonical, downstream subagent generates + iterates.
metadata:
  canonical_name: qa/emit-tests
  layer: bridge
  consumes:
  - qa/test-cases/test-cases.json
  - qa/acceptance-criteria/criteria.json
  - qa/emit-bdd-features/manifest.json
  - qa/test-data-strategy/strategy.json
  - qa/test-data-strategy/per-entity.json
  - arch/system-use-cases/system-use-cases.json
  - arch/error-catalog/error-catalog.json
  - sec/access-control-model/access-control.json
  - dev/test-strategy/strategy.json
  - dev/coding-standard/standard.json
  delegation: subagent
  max_iterations: 5
  produces:
  - qa/emit-tests/<task-id>/brief.md
  kind: capability
  exec: llm
---
# `qa/emit-tests`

## When to Use

Use this skill to emit **executable test code** — unit tests, integration tests, end-to-end tests, contract tests. Dispatched per test set from `test-cases.json` (typically one dispatch per test suite / per emitted code module).

Subagent-delegated (the second-largest subagent skill alongside `dev/emit-api`). The Wave B subagent contract from [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) applies. Brief is canonical; subagent iterates compile → run → fix until tests pass against the emitted code OR identifies real defects in emitted code.

Position: after `qa/test-cases` + `qa/emit-bdd-features` are complete + the dev/ emit-* family has emitted source code (the tests have to test something concrete).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections (test-specific)

The brief assembled here is the largest of any Wave B skill — testing requires the most cross-scope context:

1. **Task metadata** — `target_metadata` declares the test level (unit / integration / e2e / contract) + the test framework + the code-under-test (cite emitted-source paths from upstream emit-* manifests)
2. **Test cases** — entries from `test-cases.json` this test set covers (positive, alternative, exception, negative paths)
3. **Acceptance criteria** — Given-When-Then from `criteria.json` (when BDD-style); cross-references the `.feature` files from `qa/emit-bdd-features` for step-definition implementations
4. **System Use Case context** — the SUC whose behavior the tests verify (primary + alternative + exception flows = positive + alt + negative test paths)
5. **Test-data strategy** — fixture/factory patterns from `qa/test-data-strategy`; per-entity stub data; masking rules for personal data
6. **Error catalog** — for negative-path tests; assert against catalog error codes
7. **Access-control model** — for auth-test generation; per-role positive + negative coverage
8. **Test strategy** — `dev/test-strategy.json` declares the test pyramid ratios + framework + coverage targets
9. **Coding-standard guardrails** — test-file naming, AAA pattern (Arrange-Act-Assert), assertion library, mocking conventions
10. **Tech-stack context** — language + test framework (vitest / jest / pytest / xunit / junit / etc.) + integration-test setup (testcontainers / docker-compose / mock servers)
11. **Code-under-test references** — emitted-source paths from `dev/emit-api/manifest.json`, `dev/emit-business-logic/manifest.json`, etc.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/qa/emit-tests/<test-set-id>/brief.md`                  |
| Bridge manifest    | `<run-dir>/qa/emit-tests/<test-set-id>/manifest.json`             |
| Summary            | `<run-dir>/qa/emit-tests/<test-set-id>/summary.md`                |
| Subagent transcript | `<run-dir>/qa/emit-tests/<test-set-id>/subagent-transcript.jsonl` |
| Emitted tests      | `<scaffold-project>/<test-dir>/...` (downstream-derived)                   |

Per-test-set output: one or more test files + step-definitions (when BDD) + fixture loaders. Each test file maps to a set of test cases.

## Subagent iteration semantics

Unlike `dev/emit-api` where the subagent emits code that should compile + match brief, `qa/emit-tests`' subagent has a fail-acceptable mode:

- **Run the test suite after emission.** If tests pass → success.
- **If tests fail and the failure traces to a code-under-test defect** (not a test bug) → record the failure as a *real defect found*. The test stays; the code-under-test is flagged for review. This is the test layer doing its job.
- **If tests fail and the failure is in test logic** → subagent iterates to fix the test (within the iteration cap).
- **Diagnostic distinction** is the subagent's call; ambiguous cases stop and surface to human review.

This is different from emit-api's "code must match brief" model. Tests have a dual nature: emit-correct (matches brief) AND find-defects (detects code-under-test bugs).

## Quality gates

- **brief_completeness_check** — all 11 sections; test cases linked to criteria; coverage target declared; emitted-code paths exist
- **code_consistency_check** — emitted tests reference the declared code-under-test; assertion library matches coding-standard; test-pyramid ratios respect test-strategy targets
- **test_execution_result** — additional gate beyond standard Wave B: did the subagent run the tests? what was the result? (pass / fail-with-defects-found / fail-with-test-bugs)

## Definition of Done

1. `brief.md` includes all 11 sections
2. Subagent dispatched (within `max_iterations=5` cap)
3. Tests emitted in framework-conventional location
4. Subagent ran the tests at least once; result recorded in `test_execution_result`
5. Quality gates ran
6. Real defects found (if any) are flagged in summary for human review

See [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) for shared Wave B subagent contract.
