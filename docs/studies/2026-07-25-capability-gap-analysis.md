# Capability gap analysis — greenfield & brownfield, per scope

- **Date:** 2026-07-25
- **Type:** catalog audit (142 skills / 185 DAG edges at time of writing)
- **Method:** each scope assessed against its methodology grounding (IREB, iSAQB, ISTQB, UXQB, IPMA, NIST SSDF) for both project types; gaps rated **HIGH** (blocks a standard workflow), **MODERATE** (workflow works but leans on improvisation), **WATCH** (defer until demanded).
- **Context:** the 2026-07-25 openings closed the *discovery* layer (project-map / tech-inventory / architecture-recovery / change-hotspots / data-model-recovery / tech-selection / glossary / heuristic-evaluation / design-system). This audit asks what is missing to *act* on what discovery finds.

## Summary — the headline pattern

Discovery is now strong for both project types. The dominant remaining gap class is the **brownfield action layer**: after the opening chain tells you how a system is built and where risk concentrates, no skill yet plans the *safe change*. Three skills form that layer (wave 1). Second pattern: two classic architecture/requirements views (deployment, prioritization) are absent for greenfield too.

## Per-scope findings

### re — requirements (16 skills)

| Coverage | Status |
|---|---|
| Documents → validated set (intake, extract, validate, quality, groundedness, BUCs, glossary, CR flow, renders) | ✓ both types |
| Code → requirements (reverse-engineering) | ✓ brownfield |
| **Prioritization** (MoSCoW/WSJF-class ranking feeding pm/schedule + dev/decompose) | **MODERATE gap** — `re/prioritize-requirements` |
| **Elicitation support** (interview/workshop guides when sources are people, not documents) | **MODERATE gap** — `re/elicitation-plan` |
| Traceability-matrix render | WATCH (governance-check verifies; a render is presentation sugar) |

### arch — architecture (26 skills)

| Coverage | Status |
|---|---|
| Forward design (components, data, interfaces, integration, states, QA-attributes, fitness, ADRs, renders) | ✓ greenfield |
| Discovery (map, inventory, recovery, hotspots, data-model-recovery, tech-selection) | ✓ both |
| **Deployment view** (topology, environments, scaling — the fourth iSAQB view; deploy profiles exist but no skill emits the view) | **HIGH gap** — `arch/deployment-architecture` |
| **Migration planning** (as-found → to-be transition: strangler steps, risk-ordered increments; the bridge from recovery to dev work) | **HIGH gap (brownfield)** — `arch/migration-plan` |
| **Interface recovery** (as-found API surface; reverse of emit-api-specs) | MODERATE — `arch/interface-recovery` |

### sec — security (10 skills)

| Coverage | Status |
|---|---|
| Threat model, access control, policy-as-code, compliance/policy checks, SAST/SCA/secret wrappers, renders | ✓ both (wrappers double as brownfield posture baseline) |
| **Privacy analysis** (PII data-flow mapping, DPIA input — GDPR profiles reference it, nothing produces it) | **MODERATE gap** — `sec/privacy-analysis` |
| As-found security architecture | ✓ via architecture-recovery (cross-cutting) + threat-model on as-found — note, not gap |
| Pen-test planning | WATCH |

### dev — development (24 skills)

| Coverage | Status |
|---|---|
| Policies, decomposition, scaffold, 13× emit, observability design, test strategy | ✓ greenfield |
| **Refactoring planning** (hotspots + recovery → risk-ordered, characterization-test-first refactoring backlog) | **HIGH gap (brownfield)** — `dev/refactoring-plan` |
| **CI pipeline emission** (Actions/GitLab config from the policies, like the other emit-configs) | MODERATE — `dev/emit-ci-config` |
| Framework/version upgrade planning | fold into migration/refactoring plans — note |

### qa — quality assurance (13 skills)

| Coverage | Status |
|---|---|
| Plan, cases, acceptance criteria, data strategy, coverage, regression, BDD/tests/fixtures emission | ✓ greenfield |
| **Characterization tests** (pin existing behavior before change — the canonical brownfield practice; prerequisite of refactoring-plan) | **HIGH gap (brownfield)** — `qa/characterization-tests` |
| **Existing-suite inventory** (what tests exist, what they actually assert — the qa mirror of tech-inventory) | MODERATE — `qa/test-inventory` |
| Performance/load test spec | WATCH |

### ux — user experience incl. UI (22 skills)

Closed 2026-07-25: design-system (visual bridge) + heuristic-evaluation (brownfield). Remaining: usability-findings synthesis (WATCH — clarification/replan loop carries it today), motion spec (WATCH).

### pm — project management (15 skills)

Charter, stakeholders, risks, decisions, schedule, status, gate-policy, renders: ✓ both types. Estimation folds into schedule; RAID beyond risks folds into risk-register + decision-log. No gap above WATCH. Brownfield takeover re-baselining works via charter — note in its When-to-Use eventually.

### integration (13 skills)

Catalog is demand-driven by design (ADR-007 Phase C): figma/slack/linear remain backlog, not gaps. git/github/jira/confluence chains cover current needs.

## Recommendations

**Wave 1 — the brownfield action layer + the missing view (4 skills, HIGH):**
1. `qa/characterization-tests` — pin behavior first (prerequisite of the other two).
2. `dev/refactoring-plan` — consumes hotspots + recovery + characterization coverage.
3. `arch/migration-plan` — consumes recovery + tech-selection (to-be) → transition increments.
4. `arch/deployment-architecture` — the fourth iSAQB view, greenfield + brownfield.

Chain: opening (discovers) → characterization (pins) → migration/refactoring plan (acts safely). This completes the brownfield story end-to-end.

**Wave 2 (MODERATE, demand-order):** `re/prioritize-requirements`, `qa/test-inventory`, `dev/emit-ci-config`, `sec/privacy-analysis`, `re/elicitation-plan`, `arch/interface-recovery`.

**WATCH list:** perf-test spec, traceability render, findings synthesis, motion, pen-test planning — revisit on demand.

---

*Method note: assessed against the catalog as of v0.7.0 + PR #10; gaps are capability absences, not quality judgments of existing skills.*

## Status addendum (2026-07-25, same day)

Both waves were implemented immediately after the analysis:

- **Wave 1 landed** (PR #12): `qa/characterization-tests`, `dev/refactoring-plan`, `arch/migration-plan`, `arch/deployment-architecture`. The brownfield arc is complete: opening discovers → characterization pins → migration/refactoring plans act safely; the fourth iSAQB view exists for both project types.
- **Wave 2 landed** (PR #13): `re/prioritize-requirements`, `re/elicitation-plan`, `qa/test-inventory`, `dev/emit-ci-config`, `sec/privacy-analysis`, `arch/interface-recovery`. All MODERATE gaps closed.
- **WATCH list landed** (same day, closing wave): `qa/perf-test-spec`, `re/render-traceability-matrix`, `ux/usability-findings`, `ux/motion-spec`, `sec/pentest-plan`. Every gap this analysis identified — HIGH, MODERATE, and WATCH — is now closed; nothing from this audit remains open.

Catalog after all three waves: **157 skills / 210 fully-declared DAG edges**; standalone plugin pack 28 (`pentest-plan` deliberately excluded — authorization-bound, never standalone; the traceability render is bridge-layer).
