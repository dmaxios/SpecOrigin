# PEVV classification — every skill mapped to a capability phase

- **Date:** 2026-07-27
- **Type:** catalog classification (all `SKILL.md` files; 170 at classification time, 171 after §5.4's fix landed)
- **Amended:** 2026-07-27 — §5.4 resolved; see the amendment note there
- **Question:** Can every skill in the catalog be assigned to a *prepare / execute / validate / verify* slot of a named capability, separately for greenfield and brownfield? Where does the model fit, and where does it break?
- **Verdict:** **Yes for 158 of 170; the 12 that don't fit are the integration layer, and they fit a fifth concern rather than a PEVV slot.** The model holds — but the classification exposes three structural gaps it makes visible for the first time: **41 of 89 capabilities have no `validate` skill at all**, **`verify` is a skill in exactly zero capabilities**, and **`sec/` was the only spec scope with neither a `governance-check` nor a `clarification-handler`** (§5.4 — since closed for the handler; deliberately retained for the gate). The brownfield opening chain — six actions, the head of every brownfield run — has **zero** validate coverage across all six.
- **Binds:** [ADR-016](../decisions/ADR-016-scheduled-verification-checkpoints.md) (the four-phase template this operationalizes) · [ADR-014](../decisions/ADR-014-dependency-modes-and-coverage.md) D6 (coverage gaps) · [plan-size study §4.3](2026-07-26-plan-size-and-runtime-analysis.md)

## 1. Method

### 1.1 What counts as a capability

A **capability** is one coherent user-facing outcome — the unit a person would name when asked "what did the run produce?" It is *not* one skill: a capability normally spans several, and that is the point of the exercise.

Capabilities are numbered `G*` (greenfield) and `B*` (brownfield). A capability that applies to both appears in the greenfield table and is cross-referenced rather than duplicated.

### 1.2 Slot semantics

Applied uniformly, per [ADR-016](../decisions/ADR-016-scheduled-verification-checkpoints.md) D1:

| Slot | Admits | Excludes |
| --- | --- | --- |
| **prepare** | assembling and scoping inputs; deciding approach | producing the artifact |
| **execute** | producing the capability's artifact | checking it |
| **validate** | machine-checkable checks over what execute produced | human judgment |
| **verify** | human confirmation of what remains open | anything a script can decide |

An **empty slot is a finding, not a formatting choice.** `—` means no skill in the catalog fills that slot for that capability. Per ADR-016 D1 empty phases are legal; §5 counts them because the pattern is not random.

### 1.3 Coverage accounting

| Class | Count | Treatment |
| --- | --- | --- |
| Scope planners (`<scope>/plan`) | 8 | Outside PEVV — they *emit* the phases (§4.1) |
| Spec-layer capability skills | 79 | Occupy `prepare` / `execute` / `validate` slots |
| `governance-check` (6 scopes) | 6 | Scope-level `validate` (§4.2) |
| `clarification-handler` (7 scopes) | 7 | Scope-level `verify` resolution (§4.3). `sec/` added 2026-07-27 — §5.4 |
| Bridge layer (`render-*`, `emit-*`, scaffold) | 51 | Attach to a capability without occupying a slot (§4.4) |
| Integration layer | 12 | Fifth concern — deliver (§4.5) |
| Deterministic wrappers (`sast`/`sca`/`secret-scan`) | 3 | `execute` of their own capability |
| Aspect-gated (promptware / frontend / eval) | 17 | Classified normally; gate noted |
| **Total** | **171** | 170 at classification time |

---

## 2. Greenfield

Read top-to-bottom as SDLC order. `pm/` and `sec/` are cross-cutting and run alongside rather than in sequence.

### 2.1 `pm/` — project management (cross-cutting)

| # | Capability | prepare | execute | validate | verify | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | Project charter | — (user intake) | `pm/charter` | `pm/governance-check` (charter completeness) | Sponsor sign-off | `render-charter` |
| G2 | Stakeholder analysis | `pm/charter` | `pm/stakeholder-map` | `pm/governance-check` (RACI sanity) | Stakeholder confirmation | `render-stakeholder-map`; power-interest grid |
| G3 | Risk management | `pm/charter` | `pm/risk-register` | `pm/governance-check` (risk coverage) | Risk-owner acceptance | `render-risk-heatmap` |
| G4 | Schedule | `dev/refine-prp` | `pm/schedule` | `pm/governance-check` | Milestone commitment | `render-gantt`; critical path + buffer |
| G5 | **Gate policy** | `pm/charter`, `pm/risk-register` | `pm/gate-policy` | `GovernanceEnvelope.schema.yaml` | **This *authors* the HITL policy** | ADR-008; overlays the inline-gate floor. The one capability whose output *is* verify policy |
| G6 | Status reporting | — | `pm/status-report` | — | Cadence review | `render-status-report` |
| G7 | PM decisions | — | `pm/decision-log` | — | Decision owner | Interleaved, not batched |

### 2.2 `re/` — requirements engineering

| # | Capability | prepare | execute | validate | verify | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| G8 | Source intake | — | `re/intake-triage` | `set_level_recommendation` (self-emitted) | Halt-or-proceed on `clarify-first` | Conditional: ≥ 5 docs or mixed types |
| G9 | Elicitation (people sources) | `pm/stakeholder-map` | `re/elicitation-plan` | — | Session scheduling | IREB techniques; conditional — sources are people, not documents |
| G10 | **Requirements set** | `re/intake-triage` | `re/extract-requirements`, `re/glossary` | `re/validate-requirements`, `re/groundedness-check`, `re/quality-scorer` | `re/clarification-handler` → operator | The catalog's **best-covered** capability: 3 validate skills. `render-requirements-doc`, `render-defects-report` |
| G11 | Prioritization | validated set | `re/prioritize-requirements` | — | MoSCoW / WSJF acceptance | Weighted or MoSCoW with explicit criteria |
| G12 | Business use cases | prioritized set | `re/business-use-cases` | `re/governance-check` (traceability) | BUC review | `render-buc-catalog`, `render-use-case-diagrams`, `render-traceability-matrix` |
| G13 | Change request | existing set | `re/change-request` | `re/validate-requirements` on the previewed set | CR approval | Spec evolution, not code brownfield — applies in both modes |

### 2.3 `arch/` — architecture

| # | Capability | prepare | execute | validate | verify | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| G14 | Technology selection | requirements + quality attributes | `arch/tech-selection` | — | **Human pins the stack** | **Greenfield-only.** Proposes; the human pins into `project.yaml`. Feeds G24 |
| G15 | Component architecture | `re/` BUCs + requirements | `arch/component-design` | `arch/dependency-graph` (cycles, orphans) | Component review | `render-component-diagram`, `render-dependency-graph` |
| G16 | Data architecture | component set | `arch/data-architecture` | — | Ownership-boundary review | `render-er-diagram` |
| G17 | Interface contracts | dependency graph | `arch/interface-contract` | `arch/governance-check` (every edge has a contract) | Contract review | `emit-api-specs` (OpenAPI / AsyncAPI / Protobuf) |
| G18 | System use cases | BUCs + components + interfaces | `arch/system-use-cases` | `arch/governance-check` (every BUC primary flow has a SUC) | SUC review | `render-system-use-cases`; OOSE-style |
| G19 | State models | data model + SUC flows | `arch/state-model` | — | Lifecycle review | Only for entities with non-trivial lifecycle |
| G20 | Error catalog | interfaces + SUCs + threat model | `arch/error-catalog` | — | Taxonomy review | Feeds `dev/emit-error-templates` |
| G21 | Integration design | requirements + SUC external actors | `arch/integration-design` | — | Pattern review | `render-sequence-diagrams` |
| G22 | Deployment architecture | components + quality attributes | `arch/deployment-architecture` | — | Topology review | Fourth iSAQB view |
| G23 | **Fitness functions** | non-functional requirements | `arch/fitness-spec` | `arch/quality-attributes` (scoring) | **Threshold acceptance** | `emit-fitness-tests`. 31 of 93 have no measurement method → ADR-014 D6 reason 5 |
| G24 | Architecture decisions | a decision point | `arch/decision-record` | `arch/governance-check` (ADR coverage) | ADR acceptance | Interleaved at the decision, never batched |
| G25 | Agent topology | requirements + component set | `arch/agent-topology` | — | Topology review | Aspect-gated `agent_runtime`. Runs *alongside* G15, never instead |
| G26 | Context architecture | G25 + quality attributes | `arch/context-architecture` | — | Budget review | Aspect-gated `agent_runtime` |

### 2.4 `sec/` — security (cross-cutting; applies to both modes)

Every `verify` in this section is recorded through **`sec/clarification-handler`** (added 2026-07-27, §5.4). Its `dismiss` action means *risk acceptance*, not closure: the finding is retained with its severity and a named accountable owner, and a `block` stays blocking.

| # | Capability | prepare | execute | validate | verify | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| G27 | Threat model | components + interfaces + data model | `sec/threat-model` | `sec/policy-check` | Residual-risk acceptance | STRIDE; `render-threat-diagrams` |
| G28 | Access control model | G27 + actors | `sec/access-control-model` | `sec/policy-check` | Authority review | `emit-policy-as-code` (Rego / Cedar / Casbin) |
| G29 | Privacy / DPIA | data model | `sec/privacy-analysis` | `sec/compliance-check` | DPO sign-off | PII data-flow mapping |
| G30 | Compliance | named frameworks | `sec/compliance-check` | `sec/policy-check` | Compliance owner | GDPR / HIPAA / PCI-DSS / SOC2 / ISO27001 |
| G31 | Secret scanning | project map / workspace | `sec/secret-scan` | `sec/policy-check` | `confirm-not-secret` triage | Deterministic wrapper (gitleaks) |
| G32 | Dependency vulnerabilities | tech inventory | `sec/sca-wrapper` | `sec/policy-check` | CVE accept / waive | Deterministic wrapper (trivy) |
| G33 | Static analysis | source tree | `sec/sast-wrapper` | `sec/policy-check` | Finding triage | Deterministic wrapper (semgrep) |
| G34 | Agentic threat model | G25 + G26 | `sec/agentic-threat-model` | `sec/policy-check` | Mitigation acceptance | Aspect-gated `agent_runtime`; injection, excessive agency, memory poisoning |
| G35 | Pentest planning | `authorization_ref` | `sec/pentest-plan` | — | **Consent gate — engagement authorization** | Blocked absent authorization. A *consent* gate, not an aspect gate |

### 2.5 `ux/` — user experience

| # | Capability | prepare | execute | validate | verify | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| G36 | User research | BUCs + persona gap | `ux/research-plan` | — | Research approval | Interviews, observations, surveys, card sorts |
| G37 | Personas | research findings | `ux/personas` | `ux/governance-check` (persona evidence) | Persona review | `render-persona-cards` |
| G38 | Journey mapping | BUCs + personas | `ux/journey-map` | `ux/governance-check` (journey coverage) | Journey review | `render-journey-maps` |
| G39 | Information architecture | journeys + content model | `ux/information-architecture` | `ux/governance-check` (IA traceability) | IA review | `render-ia-tree` |
| G40 | Wireframes | IA | `ux/wireframe-spec` | — | Layout review | `render-wireframes` |
| G41 | Interaction design | wireframes | `ux/interaction-design` | — | Pattern review | `render-state-diagrams` |
| G42 | Design system | brand + constraints | `ux/design-system` | — | Token review | Design tokens: color, typography, spacing |
| G43 | Content strategy | `re/glossary` + personas | `ux/content-strategy` | — | Voice review | Consumes the glossary — a real cross-scope edge |
| G44 | Accessibility | components + interactions | `ux/accessibility-spec` | — | WCAG-level acceptance | `emit-a11y-test-config` (axe-core / pa11y / lighthouse) |
| G45 | Motion | interaction design | `ux/motion-spec` | — | Motion review | Transition + micro-interaction definitions |
| G46 | Clickable prototype | wireframes + interactions | `ux/clickdummy-spec` | — | Walkthrough | `render-clickdummy` |
| G47 | **Usability testing** | `ux/usability-test-plan` | *(session execution — human)* | `ux/usability-findings` | Finding prioritization | **The only capability whose `execute` is a human activity outside the framework** |
| G48 | Conversation design | G25 | `ux/conversation-design` | — | Turn-design review | Aspect-gated `agent_runtime` |

### 2.6 `dev/` — development

| # | Capability | prepare | execute | validate | verify | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| G49 | Coding standards | tech profile | `dev/coding-standard` | `dev/governance-check` (policy completeness) | Standard adoption | `emit-lint-config` |
| G50 | Dependency policy | tech inventory | `dev/dependency-policy` | `dev/governance-check` | Allowlist approval | `emit-dependency-config`; licence policy |
| G51 | Error-handling policy | G20 + interfaces | `dev/error-handling-policy` | — | Pattern review | `emit-error-templates` |
| G52 | Observability design | G23 fitness functions | `dev/observability-design` | — | Signal review | `emit-observability-config` (OTel + logger + dashboards) |
| G53 | Code-review policy | team shape | `dev/code-review-policy` | — | Policy adoption | `emit-review-config` (CODEOWNERS, branch protection) |
| G54 | Test strategy (dev-side) | G23 + architecture | `dev/test-strategy` | — | Ratio acceptance | `emit-test-config`; pairs with G63 |
| G55 | Resource plan (PRP) | components + SUCs | `dev/refine-prp` | `dev/governance-check` (PRP coverage) | Estimate acceptance | Feeds G4 |
| G56 | Task decomposition | PRP | `dev/decompose-tasks` | `dev/governance-check` (task traceability) | Backlog acceptance | ≤ 1-day granularity; feeds G73 |
| G57 | Project scaffold | tech profile + standards | `dev/scaffold-project` | build green | Structure review | Bridge |
| G58 | Application code | contracts + SUCs + data model | `dev/emit-api`, `emit-business-logic`, `emit-data-access`, `emit-lib`, `emit-worker` | CI + `qa/emit-tests` output | **Code review** | Bridge; subagent-delegated (ADR-006), `max_iterations` capped |
| G59 | Frontend code | wireframes + design system | `dev/emit-ui`, `emit-view`, `emit-state` | `ux/emit-a11y-test-config` output | Code review | Bridge; aspect-gated `frontend` |
| G60 | Toolchain config | the G49–G54 policies | `dev/emit-ci-config`, `emit-lint-config`, `emit-test-config`, `emit-review-config`, `emit-observability-config`, `emit-dependency-config`, `emit-error-templates` | CI green | Config review | Bridge; inline emission |
| G61 | Prompt standard | — | `dev/prompt-standard` | — | Convention adoption | Aspect-gated `agent_runtime` |
| G62 | Promptware artifacts | G25 + G26 + G61 | `dev/emit-skill`, `emit-agent-definition`, `emit-harness-config`, `emit-prompt` | `qa/emit-evals` output | Artifact review | Bridge; aspect-gated `agent_runtime` |

### 2.7 `qa/` — quality assurance

| # | Capability | prepare | execute | validate | verify | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| G63 | Test plan | architecture + G54 | `qa/test-plan` | `qa/governance-check` | Entry/exit acceptance | Levels, environments, entry/exit criteria |
| G64 | Acceptance criteria | BUCs | `qa/acceptance-criteria` | `qa/governance-check` (criterion completeness) | Criteria acceptance | `emit-bdd-features` (Gherkin) |
| G65 | Test cases | G63 + G64 | `qa/test-cases` | `qa/coverage-analysis` | Case review | `emit-tests` (unit / integration / e2e / contract) |
| G66 | Test data | data model | `qa/test-data-strategy` | — | **Masking / PII approval** | `emit-fixtures`; the verify here is a privacy decision |
| G67 | Regression selection | coverage + change impact | `qa/regression-set` | `qa/governance-check` (regression thresholds) | Subset acceptance | `emit-regression-config` |
| G68 | Performance testing | G23 SLOs | `qa/perf-test-spec` | — | Workload-model acceptance | Load profiles derived from fitness functions |
| G69 | Eval design | G25 + requirements | `qa/eval-design` | — | **Threshold acceptance** | Aspect-gated `eval_runner`. Statistical gates — ADR-012 open question |
| G70 | Eval dataset | G69 | `qa/eval-dataset` | — | Slice review | `emit-evals`; nominal / edge / adversarial slices |
| G71 | Adversarial suite | G34 | `qa/adversarial-suite` | — | Coverage acceptance | Aspect-gated; one case per agentic threat |

### 2.8 `integration/` — external systems (both modes)

| # | Capability | prepare | execute | validate | verify | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| G72 | Inbound sync | connector config (`project.yaml`) | `jira/read-tickets`, `jira/read-comments`, `github/read-issues`, `github/read-prs`, `confluence/read-pages`, `confluence/read-attachments` | `manifest.json` | Source review | 6 read skills; no external write |
| G73 | Outbound publish | bridge artifacts + G56 tasks | `jira/create-tickets`, `github/create-issues`, `confluence/publish`, `git/create-branch`, `git/commit-artifacts`, `git/open-pr` | `manifest.json` + secret-hygiene check | **`dry_run: true` mandatory on first push** | 6 write skills; ADR-007. The only capability with a *framework-enforced* verify |

---

## 3. Brownfield

Brownfield does not replace the greenfield capabilities — it **prepends a recovery phase** and substitutes recovered artifacts for authored ones. Rows B1–B6 are the opening chain from [`arch/plan`](../../specorigin/skills/arch/plan/SKILL.md) §Brownfield-opening; B7 onward are the mode-specific capabilities.

| # | Capability | prepare | execute | validate | verify | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| B1 | Project map | workspace root | `arch/project-map` | — | Module-boundary confirmation | Opening step 1. Every downstream skill navigates by this |
| B2 | Tech inventory | B1 | `arch/tech-inventory` | — | **Human pins the profile** | Step 2. Emits *suggested* pinning for the ADR-004 resolver; human confirms |
| B3 | Architecture recovery | B1 + B2 | `arch/architecture-recovery` | — | Speciality / contradiction review | Step 3. Emits technical vocabulary consumed by B8 |
| B4 | Change hotspots | git history | `arch/change-hotspots` | — | Focus confirmation | Deterministic (churn + co-change); parallel to B3 |
| B5 | Data-model recovery | B1 | `arch/data-model-recovery` | — | Entity review | Parallel to B3. Brownfield counterpart of G16 |
| B6 | Interface recovery | B1 | `arch/interface-recovery` | — | Surface review | Parallel to B3. Reverse of `emit-api-specs`; counterpart of G17 |
| B7 | **Implicit requirements** | B1 + B3 | `re/reverse-engineering` | `re/validate-requirements`, `re/groundedness-check` | `re/clarification-handler` → operator | Merges with G10's document-derived set. Validation flags contradictions between *observed* and *stated* |
| B8 | Domain glossary (seeded) | B3 vocabulary | `re/glossary` | — | Term confirmation | The brownfield seed path of G10's glossary |
| B9 | Existing test inventory | B1 | `qa/test-inventory` | — | Trust assessment | What tests exist, what they actually cover |
| B10 | Characterization tests | B9 + B4 | `qa/characterization-tests` | tests green | Behaviour-pin acceptance | Pin existing behaviour **before** any change |
| B11 | UI heuristic evaluation | existing UI | `ux/heuristic-evaluation` | — | Finding prioritization | Nielsen heuristics + WCAG quick-scan |
| B12 | Refactoring backlog | B4 + B3 | `dev/refactoring-plan` | — | Increment approval | Risk-ordered, hotspot-driven; pairs with B10 |
| B13 | Migration plan | B3 + a target direction | `arch/migration-plan` | — | **Per-increment approval + rollback review** | Strangler-style; each increment independently shippable |
| B14 | Secret scanning | B1 | `sec/secret-scan` | `sec/policy-check` | `confirm-not-secret` triage | = G31, pulled forward as an opening hygiene gate |
| B15 | Dependency vulnerabilities | B2 | `sec/sca-wrapper` | `sec/policy-check` | CVE accept / waive | = G32, pulled forward |
| B16 | Change request | existing spec set | `re/change-request` | `re/validate-requirements` on preview | CR approval | = G13 |

**Re-entry:** once B1–B6 land, a brownfield run re-enters the greenfield table from **G15** (component architecture, consuming B3/B5/B6 instead of authored inputs) or **G10** (requirements, merging B7 with document extraction). Capabilities G14 and B13 are mutually exclusive: greenfield *selects* a stack, brownfield *migrates* one.

---

## 4. Skills that occupy no slot

Four classes, 77 skills. None of these is a defect — but ADR-016's phase model must say where they sit or they will be forced into slots they don't belong in.

### 4.1 Planners (8)

`re|arch|sec|dev|qa|ux|pm|integration/plan`. A planner does not *fill* a phase — it *emits* the phase assignment. Under ADR-016 D1 the planner is what populates `PlannerOutput.actions[].phase`. Classifying a planner into PEVV would be a category error.

### 4.2 `governance-check` — scope-level validate (6)

Present in `arch`, `dev`, `pm`, `qa`, `re`, `ux`. These are the **scope-level `validate`** of ADR-016 D2's second nesting level, not capability-level validate — which is why several capabilities above name the same `governance-check` in their validate column. It is doing double duty, and the tables make that visible.

### 4.3 `clarification-handler` — scope-level verify resolution (6)

Seven scopes — the six above plus `sec/`, added 2026-07-27 (§5.4). This is the closest thing in the catalog to a **`verify` skill**: its contract is *"resolve outstanding ambiguities flagged by validation; update affected artifacts."* See §5.4 — this is where ADR-016 D4's AI-substituted verify belongs.

### 4.4 Bridge layer — materialize (51)

22 `render-*`, 28 `emit-*`, plus `dev/scaffold-project`. These **attach to a capability without occupying a slot**: they turn spec-layer JSON into diagrams, documents, contracts, and code. In the tables above they appear only in Notes.

**This is a real question for ADR-016**, not a bookkeeping detail — see §6.2.

### 4.5 Integration layer — deliver (12)

6 read + 6 write. G72/G73 classify them, but their PEVV shape is degenerate: `execute` is an external side effect and `verify` is a framework-enforced `dry_run` rather than a judgment. They are better understood as a **fifth concern (deliver)** that follows verify.

---

## 5. Findings

### 5.1 41 of 89 capabilities have no `validate` skill

| Table | Capabilities | Empty `validate` | Share |
| --- | --- | --- | --- |
| Greenfield (G1–G73) | 73 | 30 | 41 % |
| Brownfield (B1–B16) | 16 | 11 | 69 % |
| **Total** | **89** | **41** | **46 %** |

The distribution is not random. Validate coverage tracks **whether the artifact has a downstream machine consumer**:

- **Well covered** — G10 requirements (3 validate skills), G15 components (dependency-graph), G17/G18 (governance-check), G65 test cases (coverage-analysis). All feed something that reads them mechanically.
- **Uncovered** — G16 data architecture, G19 state models, G20 error catalog, G21 integration design, G22 deployment architecture, and **the entire `ux/` design surface** (G40–G46: wireframes, interaction, design system, content, accessibility, motion, clickdummy). All terminate in human judgment.

**`ux/` is the least-validated scope in the catalog**: 9 of 13 spec capabilities have no validate step, and its single `governance-check` covers only persona evidence, journey coverage, and IA traceability — the three that precede the design surface.

### 5.2 The brownfield opening chain has zero validate coverage

B1–B6 — six actions, the head of every brownfield run, and six of the 23 actions in the observed run — have **no validate skill between them**. Nothing mechanically checks that the recovered map, inventory, architecture, hotspots, data model, or interface surface is complete or self-consistent before a dozen downstream capabilities consume it.

This is the same six actions [§4.7 of the plan-size study](2026-07-26-plan-size-and-runtime-analysis.md) proposes to promote and fingerprint. **Promotion without validation caches unvalidated context** — a point the freshness design (ADR-014 D7) does not currently address, because a fingerprint proves an artifact is *current*, not that it is *correct*.

### 5.3 `verify` is a skill in exactly zero capabilities

Across all 89 rows, the `verify` column contains a human act or nothing. That is the empirical case for [ADR-016](../decisions/ADR-016-scheduled-verification-checkpoints.md) stated as a catalog fact rather than an argument: **the phase exists in the methodology and has no mechanism in the framework.** Two partial exceptions prove the rule:

- **G5 `pm/gate-policy`** — the only capability whose *output is verify policy* (ADR-008's envelope). It authors where humans pause; it does not itself pause.
- **G73 outbound publish** — the only capability with a **framework-enforced** verify: `dry_run: true` on first push, manifest review before flipping to live (ADR-007). Everything else relies on the operator choosing to look.

### 5.4 `sec/` had neither a `governance-check` nor a `clarification-handler`

> **Amendment, 2026-07-27.** As first written, this section called the absence a *gap*. It was not — it was a **deliberate decision**, recorded in [`tests/governance-clarification-doctrine.test.ts`](../../tests/governance-clarification-doctrine.test.ts): *"sec/ is consulted, not gate-bearing, and has no governance-check / clarification-handler."* The section below is rewritten to argue against half of that decision rather than to report an oversight. **The handler half was reversed and shipped the same day** (see *Resolution*); the gate half stands.

Both skills existed in exactly six scopes — `arch`, `dev`, `pm`, `qa`, `re`, `ux` — and `sec/` had neither. The stated rationale, *consulted not gate-bearing*, does different work for the two families:

**For `governance-check` the rationale holds.** `sec/` is reached by consultation from a peer planner (ADR-011 D3), and its gate is `sec/policy-check`, invoked from the consulting scope's plan. A seventh `governance-check` would add one more of the near-duplicate surfaces the 2026-05-13 security assessment §4 counted as bypass risk, without adding a gate that does not already exist. **Keep the absence.**

The residual weakness is real but is not fixed by adding a file: `sec/policy-check` does gate duty for nine capabilities (G27–G34, B14–B15) while also being a capability in its own right, and it is a *policy* check, not a *coverage* check. Nothing asserts that the threat model covers every component, or that every trust boundary has an access-control entry. That is a scope-of-`policy-check` question — logged as open item 5.

**For `clarification-handler` the rationale does not carry across.** A handler is a *resolution-and-record* mechanism, not a gate; "not gate-bearing" says nothing about it. Two facts settle it:

- `sec/` **owns artifacts** — `threat-model.json`, `access-control.json`, the findings sets — that no peer scope's handler declares competence over. `arch/clarification-handler`'s declared artifact set is component set, contracts, data model, fitness specs.
- Resolving a `sec/` artifact from a peer scope's handler would **breach the scope isolation `audit-read-set.ts` enforces** — a worse security outcome than one additional pinned file.

The observed run shows the cost of the absence: `sec/policy-check` returned `{block: 7, warn: 2, info: 1}` and the blocks had nowhere scope-local to go.

#### Resolution (2026-07-27)

[`sec/clarification-handler`](../../specorigin/skills/sec/clarification-handler/SKILL.md) authored; catalog now 171 skills. The doctrine test's single `SCOPES` array was split into `GOVERNANCE_SCOPES` (6, unchanged) and `CLARIFICATION_SCOPES` (7), and a **negative assertion** added: `sec/governance-check` existing now fails CI, so the asymmetry is enforced in both directions rather than implied by one array.

The skill carries one scope-specific invariant that justifies it as more than a seventh near-duplicate — **dismissing a `block`-severity finding does not clear the gate.** In `sec/`, `dismiss` means *accepting a risk*: the finding is retained as `accepted_risk` with a required named `accepted_by`, the severity is preserved, and `sec/policy-check` still counts it on its next run. A severity downgrade without an accompanying acceptance is a hard error. Without that rule this skill would be precisely the governance-bypass surface assessment §4 warned about — a route to turn a blocking finding into a passing run by answering a question.

Cost: Tier-1 prefix 93.7 % → 93.9 % (+317 B for the cross-scope manifest row) — a live instance of the plan-size study's open item 5.

### 5.5 One capability's `execute` is not a skill

**G47 usability testing.** `ux/usability-test-plan` prepares, a human runs the sessions, `ux/usability-findings` synthesizes. The framework brackets an activity it cannot perform. This is the correct shape — but it means PEVV must tolerate an `execute` slot filled by an *external* act, not only by an empty slot. ADR-016 D1's "empty phases are legal" does not cover this case.

---

## 6. Consequences for ADR-016

### 6.1 The template holds, with the two-level nesting doing real work

§4.2 and §4.3 confirm ADR-016 D2 empirically: `governance-check` (6 scopes) and `clarification-handler` (7) sit at the **scope** level, not the capability level. Without D2's distinction they would have to be duplicated per capability — 79 times instead of 13.

### 6.2 Bridge needs a stated home — recommend attachment, not a fifth slot

51 skills (30 % of the catalog) materialize a capability without occupying a slot. Two options:

| Option | Effect |
| --- | --- |
| **Attach** (recommended) — a bridge skill declares the capability it materializes and inherits its phase | No template change; `PlannerOutput.actions[].phase` gets the parent's value; bridge stays orthogonal, as ADR-006 intends |
| Fifth phase (`deliver`) | Cleaner conceptually, but makes every capability 5 slots wide and would re-inflate the plan-length problem ADR-016 D1 exists to bound |

Attachment also handles §4.5: integration skills attach to the capability whose artifacts they publish.

### 6.3 `clarification-handler` is where AI-substituted verify belongs

ADR-016 D4 needs a home for machine-substituted verification. It should not be a new skill: **`<scope>/clarification-handler` already has the exact contract** — *"resolve outstanding ambiguities flagged by validation; update affected artifacts"* — and already exists in six of eight scopes.

Implementation follows directly:

1. `clarification-handler` gains a `verification_mode: human | ai-substituted` parameter. *(WP-E7)*
2. `ai-substituted` forces `coverage: partial` (ADR-014 D6 reason 2) and records the substitution in `run.lock.json`. *(WP-E7)*
3. It runs as an **isolated dispatch** and must not be the agent that produced the artifact (ADR-011 D3). *(WP-E7)*
4. ~~**Author `sec/clarification-handler`**~~ — **done 2026-07-27** (§5.4 *Resolution*). Steps 1–3 now apply uniformly across seven scopes rather than six, and the scope with the most consequential findings is no longer the one excluded.

Steps 1–3 depend on ADR-016 leaving Draft and belong to [WP-E7](../design/2026-07-26-planning-effort-execution-plan.md); step 4 had no ADR dependency and shipped independently.

### 6.4 Empty `validate` slots are `gaps[]` entries, not omissions

Under ADR-014 D6 a capability with no validate step should contribute a gap when its artifact is consumed — the closing action being *"author a validate step for capability X."* Applied naively that emits 41 gaps on the first run, which §WP-E2's overlap warning already anticipates for a different reason.

**Recommendation:** treat missing-validate as a **catalog-quality finding** surfaced once by a static check, not a per-run gap. Per-run `gaps[]` should stay reserved for the five ADR-014 D6 sources, which are run-specific. A permanent catalog property reported every run is noise by the second run.

## 7. Open items

1. **Should G14 and B13 be modelled as one capability with two modes** (select vs migrate a stack) rather than two? They are mutually exclusive and share the same downstream consumers.
2. **§5.2's promotion risk** — B1–B6 have no validate step, and ADR-014 D7 proposes promoting them by default. A fingerprint proves currency, not correctness. Does the opening chain need a `governance-check`-equivalent before promotion is safe?
3. **§5.1's `ux/` gap** — 9 of 13 design capabilities have no machine check. Is that inherent to design work, or is `ux/governance-check` under-scoped relative to its five peers?
4. **§5.5** — does ADR-016 D1 need an explicit `execute: external` value for capabilities like G47, distinct from an empty slot?
5. **§5.4's residual** — `sec/policy-check` is a *policy* check doing *coverage*-gate duty for nine capabilities. Should it gain coverage assertions (every component appears in the threat model; every trust boundary has an access-control entry), or should that move to a consulted `arch/governance-check` rule? Adding `sec/governance-check` is explicitly **not** the answer — it is now a CI failure.

## 8. References

- All `SKILL.md` files under [`specorigin/skills/`](../../specorigin/skills/) and the per-scope `MANIFEST.md` slices (classification source)
- [ADR-016](../decisions/ADR-016-scheduled-verification-checkpoints.md) D1–D2 (phase semantics, two-level nesting), D4 (AI substitution)
- [ADR-014](../decisions/ADR-014-dependency-modes-and-coverage.md) D6 (coverage and `gaps[]`)
- [ADR-006](../decisions/ADR-006-implementation-bridge.md) (bridge layer), [ADR-007](../decisions/ADR-007-integration-layer.md) (integration layer), [ADR-008](../decisions/ADR-008-pm-governance-envelope.md) (governance envelope), [ADR-011](../decisions/ADR-011-planning-as-skills.md) D3 (isolated dispatch)
- [`arch/plan`](../../specorigin/skills/arch/plan/SKILL.md) §Greenfield-opening, §Brownfield-opening, §Promptware-lens
- [Plan-size and runtime study, 2026-07-26](2026-07-26-plan-size-and-runtime-analysis.md) §4.3, §4.7
