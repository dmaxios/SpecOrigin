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
| HIGH (directly addresses author's vision) | **17** | arch ×5, dev ×5, qa ×3, ux ×4 |
| MEDIUM | 11 | re ×1, arch ×1, sec ×2, dev ×3, qa ×1, ux ×2, pm ×1 |
| LOW (deferrable) | 12 | re ×3, arch ×2, sec ×1, dev ×1, qa ×2, ux ×1, pm ×2 |
| No bridge needed (gates / handlers / triage) | 22 | all scopes (governance-checks, clarification-handlers, intake-triage, etc.) |

**Recommendation: ship the 17 HIGH-priority bridge skills first**, in roughly the order shown in the [Wave plan](#wave-plan) section below. The 11 MEDIUM-priority skills follow as a Wave C. LOW-priority are deferred indefinitely.

## Per-scope detailed audit

### re/ — Requirements engineering

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `extract-requirements` | `requirements.json` | `re/render-requirements-doc` | LOW | Markdown/HTML render of the requirements set; JSON is the canonical handoff to arch/. |
| `validate-requirements` | `defects.json` | `re/render-defects-report` | LOW | Defect-list report for review. |
| `business-use-cases` | `buc-set.json` | `re/render-use-case-diagrams` | **MEDIUM** | UML use-case diagrams (PlantUML or Mermaid) per actor + BUC. |
| `quality-scorer` | `quality.json` | `re/render-quality-scorecard` | LOW | Scorecard markdown/HTML. |
| `change-request` | delta | `re/render-cr-doc` | LOW | CR document. |
| `intake-triage` | routing | — | n/a | Routing decisions are not user-facing artifacts. |
| `reverse-engineering` | implicit reqs | `re/render-discovery-report` | LOW | Discovery report from existing codebase. |
| `clarification-handler` | — | — | n/a | Handler, not a producer. |
| `governance-check` | gate result | — | n/a | Gate, not a producer. |

### arch/ — Architecture

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `component-design` | `component-set.json` | `arch/render-component-diagram` | **HIGH** | Mermaid component diagram. Highest visibility win for arch/ scope. |
| `data-architecture` | `data-model.json` | `arch/render-er-diagram` | **HIGH** | Mermaid ER diagram (entities + relationships). |
| `dependency-graph` | `graph.json` | `arch/render-dependency-graph` | **HIGH** | Mermaid graph / flowchart. |
| `interface-contract` | `interfaces.json` | `arch/emit-api-specs` | **HIGH** | OpenAPI (REST) / AsyncAPI (events) / gRPC `.proto` files. Bridges into machine-readable contracts downstream tools can consume. |
| `integration-design` | `integrations.json` | `arch/render-sequence-diagrams` | **HIGH** | Mermaid sequence diagrams per sync/async flow. |
| `fitness-spec` | `fitness-specs.json` | `arch/emit-fitness-tests` | MEDIUM | Emit executable fitness-function tests (ArchUnit, NetArchTest, custom). Could also delegate to qa/emit-tests; design TBD. |
| `quality-attributes` | `quality.json` | `arch/render-quality-scorecard` | LOW | Quality scorecard markdown/HTML. |
| `decision-record` | ADRs | `arch/render-adr-catalog` | LOW | Aggregate/index of project ADRs (already markdown; nice-to-have catalog view). |
| `clarification-handler` | — | — | n/a | Handler. |
| `governance-check` | gate result | — | n/a | Gate. |

**arch/ is the bridge-richest scope** — 5 HIGH-priority candidates. Author's "real entity diagrams + component diagrams" expectation maps directly to `render-er-diagram` + `render-component-diagram`.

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

| Spec skill | Spec output | Bridge candidate | Priority | Notes |
| --- | --- | --- | --- | --- |
| `refine-prp` | `prp.json` | `dev/scaffold-project` | **HIGH** | Emit project skeleton per tech profile (build config, source/test dirs, lint config). |
| `decompose-tasks` | `tasks.json` | `dev/emit-code` | **HIGH** | The big one — dispatches subagent to emit source code per task. Brief-as-canonical-artifact per ADR-006. |
| `coding-standard` | `standard.json` | `dev/emit-lint-config` | **HIGH** | Emit `.eslintrc`, `.prettierrc`, `tsconfig.json`, formatter config etc. per tech profile. |
| `dependency-policy` | `policy.json` + `allowlist.json` | `dev/emit-dependency-config` | **HIGH** | Emit dependabot/renovate config + package.json constraints + license-check config. |
| `observability-design` | `design.json` | `dev/emit-observability-config` | **HIGH** | Emit OpenTelemetry collector config, Prometheus rules, log format config. |
| `test-strategy` | `strategy.json` | `dev/emit-test-config` | MEDIUM | Emit test framework config (vitest.config, jest.config, pytest.ini, etc.). |
| `code-review-policy` | `policy.json` | `dev/emit-review-config` | MEDIUM | Emit GitHub branch protection rules, CODEOWNERS, PR templates. |
| `error-handling-policy` | `policy.json` | `dev/emit-error-templates` | MEDIUM | Emit language-specific error-class templates / base classes. |
| `clarification-handler` | — | — | n/a | Handler. |
| `governance-check` | gate result | — | n/a | Gate. |

**dev/ has 5 HIGH-priority candidates** — primarily config-emission skills (lint, deps, observability) + the headline `emit-code` + `scaffold-project`.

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
11. `dev/emit-code` (subagent per task)
12. `qa/emit-bdd-features` (mostly inline)
13. `qa/emit-tests` (subagent per test set)
14. `qa/emit-fixtures` (inline)

6 skills. The two subagent-dispatching skills (`dev/emit-code`, `qa/emit-tests`) are weeks of work each for the first tech profile. The four inline ones are days each.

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
2. **Pre-existing markdown renders in pm/.** Several pm/ skills already emit markdown alongside their JSON (e.g. `pm/charter/charter.md`, `pm/schedule/gantt.md`). These are *de facto* bridge artifacts produced inside spec skills. Recommendation: refactor on a later pass to move the rendering into dedicated bridge skills, so the spec-layer skill stays focused on the structured artifact.
3. **`sec/sast-wrapper`, `sec/sca-wrapper`, `sec/secret-scan`** are unusual — they operate on existing source code, which only exists *after* the dev/ bridge layer has emitted code. They're effectively *consumers* of bridge output, not producers. They might fit better in a fourth (validation) layer, but for now leave them where they are.

## Impact on ADR-006

ADR-006 Wave A originally listed 3 bridge skills (`arch/render-diagrams`, `ux/render-mockups`, `ux/render-clickdummy`). This audit's Wave A expands to **8 skills** across arch/ + ux/. ADR-006's adoption plan needs updating to reflect this scope; recommend doing that update alongside authoring the first bridge skill (so the ADR captures the actual scope as built, not an early underestimate).
