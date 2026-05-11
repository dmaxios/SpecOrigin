# Bridge-skill audit

> **Point-in-time audit (2026-05-11) of the 62 existing spec-layer skills** against the bridge-deliverable requirements established in [`concept.md`](../concept.md) and [`ADR-006`](../decisions/ADR-006-implementation-bridge.md). Output: a prioritized inventory of bridge skills to author.
>
> This audit will need to be re-run when the spec layer evolves (new skills added, existing skill outputs changed). Treat it as a snapshot, not a contract.

## Audit method

For each existing spec-layer skill, three questions:

1. **Does its output have a useful renderable / executable form?** A diagram, a config file, a piece of code, a viewable document?
2. **If yes, what bridge skill would produce that form?** Skill name + output type.
3. **What priority?** HIGH = directly addresses the "too abstracted" complaint; MEDIUM = useful but not blocking; LOW = nice-to-have, deferrable.

Skills that don't produce a viewable artifact (gates, clarification handlers, routing skills) are flagged "no bridge needed" — they remain spec-layer only.

## Executive summary

**62 spec-layer skills audited.** Bridge candidates by priority:

| Priority | Count | Scope distribution |
| --- | --- | --- |
| HIGH (directly addresses author's vision) | **23** | arch ×5, dev ×11, qa ×3, ux ×4 |
| MEDIUM | 11 | re ×1, arch ×1, sec ×2, dev ×3, qa ×1, ux ×2, pm ×1 |
| LOW (deferrable) | 12 | re ×3, arch ×2, sec ×1, dev ×1, qa ×2, ux ×1, pm ×2 |
| Optional dev/ extensions (defer to demand) | 10 | dev ×10 (see Optional dev/ extensions section) |
| No bridge needed (gates / handlers / triage) | 22 | all scopes (governance-checks, clarification-handlers, intake-triage, etc.) |

**Recommendation: ship the 23 HIGH-priority bridge skills first**, in roughly the order shown in the [Wave plan](#wave-plan) section below. The 11 MEDIUM-priority skills follow as a Wave C. LOW-priority are deferred indefinitely. Optional dev/ extensions are added on a per-project basis driven by profile fragments.

**Change log:** 2026-05-11 — `dev/emit-code` split into 7 target-typed skills per author confirmation (`emit-api`, `emit-view`, `emit-ui`, `emit-business-logic`, `emit-data-access`, `emit-worker`, `emit-state`) + `emit-lib` for cross-side shared code. HIGH-priority count grew from 17 to 23.

## Per-scope detailed audit

### re/ — Requirements engineering

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `extract-requirements` | `requirements.json` | `re/render-requirements-doc` ✓ *(authored 2026-05-11)* | LOW → done | IREB / IEEE 29148-flavored requirements document. JSON remains canonical handoff to arch/; this is the human-readable form. |
| `validate-requirements` | `defects.json` | `re/render-defects-report` ✓ *(authored 2026-05-11)* | LOW → done | Defect review report grouped by severity + category; cross-references requirements. |
| `business-use-cases` | `buc-set.json` | `re/render-use-case-diagrams` ✓ *(Wave D)* + `re/render-buc-catalog` ✓ *(authored 2026-05-11)* | MEDIUM → done | Diagrams (actor↔BUC associations via Mermaid) + Cockburn-style narrative catalog. The two are companions: diagrams show *what associates with what*; catalog gives the prose narrative per BUC. |
| `quality-scorer` | `quality.json` | `re/render-quality-scorecard` | LOW | Scorecard markdown/HTML. |
| `change-request` | delta | `re/render-cr-doc` | LOW | CR document. |
| `intake-triage` | routing | — | n/a | Routing decisions are not user-facing artifacts. |
| `reverse-engineering` | implicit reqs | `re/render-discovery-report` | LOW | Discovery report from existing codebase. |
| `clarification-handler` | — | — | n/a | Handler, not a producer. |
| `governance-check` | gate result | — | n/a | Gate, not a producer. |

### arch/ — Architecture

**Note (2026-05-11):** A new spec-layer skill `arch/system-use-cases` was added (v1.3) after the bridge audit revealed that dev/emit-* skills needed a behavioral spec (OOSE System Use Cases) that didn't exist in arch/'s output. The SUC skill produces the behavioral middle between BUCs (re/) and interface contracts (arch/). Its bridge counterpart `arch/render-system-use-cases` was added to Wave A.

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `component-design` | `component-set.json` | `arch/render-component-diagram` | **HIGH** | Mermaid component diagram. Highest visibility win for arch/ scope. |
| `data-architecture` | `data-model.json` | `arch/render-er-diagram` | **HIGH** | Mermaid ER diagram (entities + relationships). |
| `dependency-graph` | `graph.json` | `arch/render-dependency-graph` | **HIGH** | Mermaid graph / flowchart. |
| `interface-contract` | `interfaces.json` | `arch/emit-api-specs` | **HIGH** | OpenAPI (REST) / AsyncAPI (events) / gRPC `.proto` files. Bridges into machine-readable contracts downstream tools can consume. |
| `integration-design` | `integrations.json` | `arch/render-sequence-diagrams` | **HIGH** | Mermaid sequence diagrams per sync/async flow. |
| `system-use-cases` *(new spec, v1.3)* | `system-use-cases.json` + `coverage.json` | `arch/render-system-use-cases` | **HIGH** | OOSE-style System Use Cases (preconditions, primary + alternative + exception flows, postconditions). Bridge renders as Mermaid sequence diagrams + Cockburn-style HTML tabular views. Consumed by qa/acceptance-criteria + Wave B dev/emit-* family. |
| `fitness-spec` | `fitness-specs.json` | `arch/emit-fitness-tests` | MEDIUM | Emit executable fitness-function tests (ArchUnit, NetArchTest, custom). Could also delegate to qa/emit-tests; design TBD. |
| `quality-attributes` | `quality.json` | `arch/render-quality-scorecard` | LOW | Quality scorecard markdown/HTML. |
| `decision-record` | ADRs | `arch/render-adr-catalog` | LOW | Aggregate/index of project ADRs (already markdown; nice-to-have catalog view). |
| `clarification-handler` | — | — | n/a | Handler. |
| `governance-check` | gate result | — | n/a | Gate. |

**arch/ is the bridge-richest scope** — 6 HIGH-priority candidates (was 5; system-use-cases added). Author's "real entity diagrams + component diagrams" expectation maps directly to `render-er-diagram` + `render-component-diagram`; the SUC behavioral spec closes the gap that downstream code-gen needs.

### Note on spec-completeness audit (separate work)

The bridge-skill audit walked **existing** skills looking for bridge counterparts. The `arch/system-use-cases` addition surfaced that the audit didn't ask "what spec skills are *missing*?" Other potentially missing spec skills (not authored this round, surfaced for future consideration):

| Potentially missing | Scope | Role | Status |
| --- | --- | --- | --- |
| `arch/state-model` | arch/ | State machines for entities with lifecycle (orders, accounts, subscriptions) | Surfaced 2026-05-11; not authored |
| `sec/access-control-model` | sec/ | Explicit RBAC/ABAC model (currently distributed across threat-model + interfaces) | Surfaced 2026-05-11; not authored |
| `arch/error-catalog` | arch/ | System-wide error taxonomy with semantic codes | Surfaced 2026-05-11; not authored |
| `ux/content-strategy` | ux/ | Content tone, voice, microcopy patterns | Surfaced 2026-05-11; not authored |

A focused spec-completeness audit (analogous to this bridge audit) is queued as a future activity if more gaps surface during Wave B execution.

### sec/ — Security

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `threat-model` | `threat-model.json` | `sec/render-threat-diagrams` | MEDIUM | Attack-tree / data-flow-diagram render (Mermaid). |
| `compliance-check` | `compliance.json` | `sec/render-compliance-scorecard` | LOW | Compliance scorecard. |
| `policy-check` | `violations.json` | `sec/emit-policy-as-code` | MEDIUM | Emit OPA Rego / Cedar policies derived from policy spec. |
| `sast-wrapper` | findings | — | n/a | Wrapper around external SAST tool; already operates on real code. Not a bridge candidate (already cross-layer). |
| `sca-wrapper` | findings | — | n/a | Same as SAST. |
| `secret-scan` | findings | — | n/a | Same. |

### dev/ — Development

**Note (2026-05-11):** The headline `dev/emit-code` skill was split into 7 target-type-specific skills per author confirmation, to keep each subagent's brief tight and aligned with how developers think about code organization. `decompose-tasks` gets a `target_type` field per task driving routing. The 9-skill catalog below is locked.

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `refine-prp` | `prp.json` | `dev/scaffold-project` | **HIGH** | Emit project skeleton per tech profile (build config, source/test dirs, lint config). |
| `decompose-tasks` | `tasks.json` | *(routes into 7 emit-* skills below)* | **HIGH** | `tasks.json` gains `target_type: api \| view \| ui \| business-logic \| data-access \| worker \| lib \| state \| iac` driving bridge dispatch. The 7 emit-* skills are siblings; each dispatches subagent per task. Brief-as-canonical-artifact per ADR-006. |
| ↳ for `target_type: api` | (BE endpoint task) | `dev/emit-api` | **HIGH** | REST / gRPC / GraphQL endpoint handlers. |
| ↳ for `target_type: view` | (FE screen task) | `dev/emit-view` | **HIGH** | Top-level views / screens / pages — navigable destinations. |
| ↳ for `target_type: ui` | (FE component task) | `dev/emit-ui` | **HIGH** | Reusable UI components — building blocks shared across views. |
| ↳ for `target_type: business-logic` | (BE domain task) | `dev/emit-business-logic` | **HIGH** | Domain logic, services, use cases. |
| ↳ for `target_type: data-access` | (BE persistence task) | `dev/emit-data-access` | **HIGH** | Repositories, ORM mappings, queries. |
| ↳ for `target_type: worker` | (BE async task) | `dev/emit-worker` | **HIGH** | Background jobs, async consumers, scheduled tasks. |
| ↳ for `target_type: state` | (FE state task) | `dev/emit-state` | **HIGH** | State management stores (Redux, Zustand, Pinia, etc.). |
| ↳ for `target_type: lib` | (cross-side shared task) | `dev/emit-lib` | **HIGH** | Shared types, DTOs, validation schemas, enums. |
| `coding-standard` | `standard.json` | `dev/emit-lint-config` | **HIGH** | Emit `.eslintrc`, `.prettierrc`, `tsconfig.json`, formatter config etc. per tech profile. |
| `dependency-policy` | `policy.json` + `allowlist.json` | `dev/emit-dependency-config` | **HIGH** | Emit dependabot/renovate config + package.json constraints + license-check config. |
| `observability-design` | `design.json` | `dev/emit-observability-config` | **HIGH** | Emit OpenTelemetry collector config, Prometheus rules, log format config. |
| `test-strategy` | `strategy.json` | `dev/emit-test-config` | MEDIUM | Emit test framework config (vitest.config, jest.config, pytest.ini, etc.). |
| `code-review-policy` | `policy.json` | `dev/emit-review-config` | MEDIUM | Emit GitHub branch protection rules, CODEOWNERS, PR templates. |
| `error-handling-policy` | `policy.json` | `dev/emit-error-templates` | MEDIUM | Emit language-specific error-class templates / base classes. |
| `clarification-handler` | — | — | n/a | Handler. |
| `governance-check` | gate result | — | n/a | Gate. |

**dev/ now has 11 HIGH-priority candidates** (was 5; grew with the emit-code split): 7 target-typed emit-* skills + `scaffold-project` + 3 config emitters (lint / dependency / observability).

#### Optional dev/ extensions (defer to demand)

These bridge skills are not in the core catalog but are anticipated as extensions when project complexity demands. Each follows the same patterns (subagent dispatch for code, inline for config). Document here so the catalog is complete and decisions are visible.

| Bridge candidate | Produces | When to add |
| --- | --- | --- |
| `dev/emit-auth` | Auth middleware, RBAC/ABAC policies, token verification scaffolding | When project has non-trivial auth (multi-role, federated identity, fine-grained authorization). |
| `dev/emit-migration` | DB schema migrations + versioning (Alembic, Flyway, Knex, EF migrations, etc.) | When project has a persistent database with schema evolution. |
| `dev/emit-api-client` | Type-safe API SDK for FE, generated from `arch/emit-api-specs` output (OpenAPI/AsyncAPI/Proto) | When FE consumes its own BE's API and type-drift between them is a real risk. |
| `dev/emit-middleware` | Cross-cutting middleware — logging, rate-limit, retry, circuit-breaker | When request-handling is complex enough that middleware ordering becomes architecturally significant. |
| `dev/emit-i18n-config` | Internationalization / localization scaffolding — locale files, translation infrastructure | When project ships to multiple locales (B2C apps in EU, regulated multi-language industries). |
| `dev/emit-styles` | Design tokens, theme configuration, CSS-in-JS theme files | When FE has a design system with explicit tokens (typical for mid-team and above). |
| `dev/emit-config` | Runtime config / env handling (dotenv schemas, config schemas, secret-injection patterns) | When project has multiple environments (dev/staging/prod) with non-trivial config differences. |
| `dev/emit-cli` | CLI entry points, argument parsers, sub-command structure | When project includes a CLI tool (developer tools, ops utilities, hybrid library+CLI). |
| `dev/emit-mobile-screen` | Native mobile screen (SwiftUI View, Jetpack Compose, React Native screen) | When project targets native mobile platforms specifically (distinct from emit-view which covers cross-platform views). |
| `dev/emit-iac` | Infrastructure as code (Terraform, Pulumi, CloudFormation, K8s manifests) | When project's deployment requires reproducible infrastructure. |

Each optional extension follows the brief-as-canonical-artifact pattern (ADR-006 Option B). Selection criteria: a project pins a profile-fragment that requires the extension, or the audit-trail explicitly identifies the need.

### qa/ — Quality assurance

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `acceptance-criteria` | `criteria.json` | `qa/emit-bdd-features` | **HIGH** | Emit Gherkin `.feature` files from Given-When-Then criteria (Cucumber, SpecFlow, etc.). |
| `test-cases` | `test-cases.json` | `qa/emit-tests` | **HIGH** | Emit executable test code in target test framework. Brief-as-canonical-artifact per ADR-006. |
| `test-data-strategy` | `strategy.json` + `per-entity.json` | `qa/emit-fixtures` | **HIGH** | Emit test fixtures / factories (faker scripts, factory_bot, fixture JSON). |
| `regression-set` | `regression-set.json` | `qa/emit-regression-config` | MEDIUM | Emit CI test-selection config (test tags, glob patterns, sharding hints). |
| `test-plan` | `test-plan.json` | `qa/render-test-plan` | LOW | Markdown/HTML render of the test plan. |
| `coverage-analysis` | `coverage.json` | `qa/render-coverage-report` | LOW | Coverage report. |
| `clarification-handler` | — | — | n/a | Handler. |
| `governance-check` | gate result | — | n/a | Gate. |

### ux/ — User experience

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `wireframe-spec` | `wireframes.json` | `ux/render-wireframes` | **HIGH** | HTML+CSS pages per wireframe. Per ADR-006 Wave A. |
| `clickdummy-spec` | `clickdummies.json` | `ux/render-clickdummy` | **HIGH** | Static site with hash-route navigation. Per ADR-006 Wave A. |
| `journey-map` | `journey-maps.json` | `ux/render-journey-maps` | **HIGH** | Mermaid journey diagrams + visual swim-lanes. |
| `information-architecture` | `ia.json` + `content-model.json` | `ux/render-ia-tree` | **HIGH** | IA tree diagram (Mermaid) + sitemap. |
| `personas` | `persona-set.json` | `ux/render-persona-cards` | MEDIUM | HTML persona cards (portrait, traits, scenarios). |
| `interaction-design` | `interactions.json` | `ux/render-state-diagrams` | MEDIUM | State diagrams (Mermaid stateDiagram). |
| `accessibility-spec` | `spec.json` | `ux/emit-a11y-test-config` | MEDIUM | Emit a11y test config (axe-core, pa11y) per WCAG level. |
| `research-plan` | `research-plan.json` | `ux/render-research-plan` | LOW | Render to recruitment doc. |
| `usability-test-plan` | `test-plan.json` + `tasks.json` | `ux/render-usability-protocol` | LOW | Render to test moderator protocol. |
| `clarification-handler` | — | — | n/a | Handler. |
| `governance-check` | gate result | — | n/a | Gate. |

### pm/ — Project management

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `schedule` | `schedule.json` | `pm/render-gantt` | MEDIUM | Mermaid gantt chart (already has markdown render; could be richer). |
| `stakeholder-map` | `stakeholder-map.json` + `raci.json` | `pm/render-power-interest` | LOW | Already renders to markdown; could add a visual grid. |
| `risk-register` | `register.json` | `pm/render-risk-heatmap` | LOW | Already partial; could enhance to a proper heatmap render. |
| `charter` | `charter.json` | — | n/a | Already renders to `charter.md`. No additional bridge needed. |
| `decision-log` | `decisions-delta.json` | `pm/render-decision-log` | LOW | Cumulative decision log markdown. |
| `status-report` | `template.json` | `pm/render-status-report` | LOW | Fill-in status report from current state. |
| `clarification-handler` | — | — | n/a | Handler. |
| `governance-check` | gate result | — | n/a | Gate. |

pm/ already has the most rendering coverage in its current spec skills (charter.md, raci.md, heatmap.md, gantt.md). Bridge enhancements are MEDIUM/LOW priority.

## Wave plan

Recommended sequence for building bridge skills, prioritized by user-visible impact:

### Wave A — Visual renders (no subagent, text outputs)

Quickest path to closing the "too abstracted" complaint. All inline, no subagent dispatch.

1. `arch/render-component-diagram` (Mermaid)
2. `arch/render-er-diagram` (Mermaid)
3. `arch/render-dependency-graph` (Mermaid)
4. `arch/render-sequence-diagrams` (Mermaid)
5. `ux/render-wireframes` (HTML+CSS)
6. `ux/render-clickdummy` (HTML static site)
7. `ux/render-journey-maps` (Mermaid)
8. `ux/render-ia-tree` (Mermaid)

8 skills, all text-format outputs, no subagent. Estimated: ~2-3 weeks co-working.

### Wave B — Code & test generators (subagent-delegated, brief-as-canonical)

The headline bridge work. Per ADR-006 delegation policy (Option B): each bridge skill emits a `brief.md` + dispatches a subagent.

9. `dev/scaffold-project` (mostly inline; tool calls for `bun init`/`npm init`)
10. `arch/emit-api-specs` (OpenAPI/AsyncAPI; mostly inline)
11. `dev/emit-api` (subagent per task with `target_type: api`)
12. `dev/emit-view` (subagent per task with `target_type: view`)
13. `dev/emit-ui` (subagent per task with `target_type: ui`)
14. `dev/emit-business-logic` (subagent per task with `target_type: business-logic`)
15. `dev/emit-data-access` (subagent per task with `target_type: data-access`)
16. `dev/emit-worker` (subagent per task with `target_type: worker`)
17. `dev/emit-state` (subagent per task with `target_type: state`)
18. `dev/emit-lib` (subagent per task with `target_type: lib`)
19. `qa/emit-bdd-features` (mostly inline)
20. `qa/emit-tests` (subagent per test set)
21. `qa/emit-fixtures` (inline)
22. **`dev/decompose-tasks` SKILL.md update** — add `target_type` field to `tasks.json` output shape so the planner can route tasks to the right emit-* skill. Not a new bridge skill; an update to the existing spec skill that enables the routing.

13 skills + 1 spec-skill update. The 8 subagent-dispatching skills (7 `dev/emit-*` + `qa/emit-tests`) are weeks of work each for the first tech profile. The 5 inline ones are days each.

### Wave C — Config emitters (mostly inline, scoped to tech profile)

Lower-visibility but high practical value for getting projects running.

15. `dev/emit-lint-config` (.eslintrc, .prettierrc, tsconfig per profile)
16. `dev/emit-dependency-config` (dependabot, renovate, license-check)
17. `dev/emit-observability-config` (OTel, Prometheus rules)

3 skills. Inline; mostly templated per tech profile.

### Wave D — MEDIUM-priority renders + remaining

Defer until Waves A/B/C ship and feedback is incorporated.

- `re/render-use-case-diagrams`
- `sec/render-threat-diagrams`
- `sec/emit-policy-as-code`
- `arch/emit-fitness-tests`
- `dev/emit-test-config`
- `dev/emit-review-config`
- `dev/emit-error-templates`
- `qa/emit-regression-config`
- `ux/render-persona-cards`
- `ux/render-state-diagrams`
- `ux/emit-a11y-test-config`
- `pm/render-gantt` (enhancement of existing markdown render)

12 skills. Wave D is itself sequenced as a follow-up audit when Waves A-C are stable.

## Open questions surfaced by the audit

1. **`arch/emit-fitness-tests` vs. `qa/emit-tests`** — both emit test code. Are fitness functions a separate skill (architecture-level checks: ArchUnit, NetArchTest) or part of qa's test emission? Recommendation: separate, since they validate architecture constraints rather than functional behavior.
2. **Pre-existing markdown renders in pm/.** ✓ **Resolved 2026-05-11.** Five pm/ spec skills previously emitted markdown renders alongside their JSON (`pm/charter/charter.md`, `pm/schedule/gantt.md`, `pm/stakeholder-map/power-interest.md`, `pm/risk-register/heatmap.md`, `pm/status-report/{template,report}.md`). All five renders extracted into dedicated bridge skills (`pm/render-charter`, `pm/render-gantt`, `pm/render-stakeholder-map`, `pm/render-risk-heatmap`, `pm/render-status-report`). Spec skills now emit only structured JSON + `summary.md`. The `pm/render-stakeholder-map` skill also produces `raci-matrix.md` (new — was implicit in the prior spec skill).
3. **`sec/sast-wrapper`, `sec/sca-wrapper`, `sec/secret-scan`** are unusual — they operate on existing source code, which only exists *after* the dev/ bridge layer has emitted code. They're effectively *consumers* of bridge output, not producers. They might fit better in a fourth (validation) layer, but for now leave them where they are.

## Impact on ADR-006

ADR-006 Wave A originally listed 3 bridge skills (`arch/render-diagrams`, `ux/render-mockups`, `ux/render-clickdummy`). This audit's Wave A expands to **8 skills** across arch/ + ux/. ADR-006's adoption plan needs updating to reflect this scope; recommend doing that update alongside authoring the first bridge skill (so the ADR captures the actual scope as built, not an early underestimate).
