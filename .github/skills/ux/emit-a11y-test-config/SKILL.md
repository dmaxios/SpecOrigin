---
name: ux-emit-a11y-test-config
description: Emit accessibility-test config (axe-core / pa11y / lighthouse-a11y / Playwright-a11y) per WCAG level from ux/accessibility-spec. Inline.
metadata:
  canonical_name: ux/emit-a11y-test-config
  requires_aspects:
  - frontend
  layer: bridge
  consumes:
  - ux/accessibility-spec/spec.json
  - ux/wireframe-spec/wireframes.json
  - dev/test-strategy/strategy.json
  produces:
  - ux/emit-a11y-test-config/brief.md
  - ux/emit-a11y-test-config/manifest.json
  kind: capability
  exec: deterministic
---
# `ux/emit-a11y-test-config`

## When to Use

Use this skill to emit **executable accessibility-test config** — axe-core rule sets, pa11y CI config, Lighthouse a11y audits, Playwright `@axe-core/playwright` integration — that enforces the WCAG level declared in `ux/accessibility-spec`.

Inline (no subagent) because a11y test config is a templated transformation from spec + WCAG-level mapping (well-defined rule sets).

Position: after `ux/accessibility-spec` + `dev/scaffold-project` (target dir exists). Often runs alongside other Wave D config emitters.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections

1. **Source a11y spec** — `ux/accessibility-spec/spec.json` declares WCAG level (A / AA / AAA), per-section exceptions, focus-management requirements, motion-sensitivity rules, screen-reader announcements
2. **Source wireframes** — `ux/wireframe-spec/wireframes.json` for which routes / pages to crawl
3. **Source test strategy** — `dev/test-strategy/strategy.json` for runner choice (CI integration with vitest / jest / playwright / cypress)
4. **Tech-stack context** — testing tool per stack:
   - Playwright + `@axe-core/playwright` — modern default for SPA + SSR
   - Cypress + `cypress-axe` — when Cypress is the e2e tool
   - vitest / jest + `jest-axe` — for component-level checks
   - pa11y CI — for static HTML smoke
   - Lighthouse CI — for Core Web Vitals + a11y in one pass
5. **WCAG-level → axe rule mapping** — axe-core maintains `wcag2a`, `wcag2aa`, `wcag2aaa`, `best-practice` rule tags; level A enables `wcag2a`; AA enables `wcag2a` + `wcag2aa`; AAA enables all three

## Emission procedure

1. **Per testing tool**, emit the canonical config:
   - **Playwright + axe-core** — `tests/a11y/a11y.spec.ts` with `await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()`; per-route iteration from `wireframes.json`
   - **Cypress + cypress-axe** — `cypress/e2e/a11y.cy.ts` + `cypress/support/e2e.ts` injecting `cy.injectAxe()` + `cy.checkA11y({ runOnly: { type: 'tag', values: [...] } })`
   - **vitest + jest-axe** — `tests/a11y/components.test.tsx` per top-level component import, asserting `expect(await axe(container)).toHaveNoViolations()`
   - **pa11y CI** — `.pa11yci.json` listing URLs + `standard: 'WCAG2AA'` + `ignore[]` per spec exceptions
   - **Lighthouse CI** — `lighthouserc.json` with `categories.accessibility.minScore`, `audits` overrides per spec
2. **Per-page coverage** — derive crawl list from `wireframes.json` route declarations; emit one test per route
3. **Spec exception encoding** — `accessibility-spec/spec.json.exceptions[]` translate to per-rule ignore entries; each ignore carries a rationale comment back-citing the spec entry (no silent exception)
4. **Focus-management tests** — when `spec.json.focus_management` declares specific patterns (skip-links, modal focus-trap, route-change announcement), emit explicit assertion tests for those patterns
5. **CI integration** — emit a CI workflow snippet (.github/workflows/a11y.yml or matching platform) gating PRs on the a11y suite per `dev/test-strategy.severity`

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Canonical brief       | `<run-dir>/ux/emit-a11y-test-config/brief.md`            |
| Bridge manifest       | `<run-dir>/ux/emit-a11y-test-config/manifest.json`       |
| Summary               | `<run-dir>/ux/emit-a11y-test-config/summary.md`          |
| A11y test files       | `<scaffold-project>/...` (per testing tool)                       |
| Pa11y / Lighthouse config | `<scaffold-project>/.pa11yci.json` / `lighthouserc.json` (when applicable) |
| CI workflow snippet   | `<scaffold-project>/.github/workflows/a11y.yml`                   |

Manifest follows inline Wave B contract.

## Quality gates

- **brief_completeness_check** — all 5 sections; spec + wireframes resolvable
- **emission_consistency_check** — WCAG level in emitted config matches `spec.json`; every wireframe route covered by at least one a11y test; spec exceptions carry rationale comments; CI gating present
- **safety_invariant** — exceptions never silently broaden — every `ignore[]` entry has a back-citation to the spec entry that allowed it

## Definition of Done

1. `brief.md` populated
2. A11y test file emitted per chosen tool
3. WCAG level reflected in rule selection
4. Per-route coverage from wireframes
5. Spec exceptions encoded with rationale
6. Focus-management tests when spec declares
7. CI workflow snippet emitted
8. Quality gates ran
