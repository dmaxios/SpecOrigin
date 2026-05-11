# `qa/` scope methodology

## Primary methodology body — ISTQB CTFL

The **ISTQB Certified Tester Foundation Level** (CTFL) syllabus is the primary methodology reference for the `qa/` scope.

### Why ISTQB CTFL

- **Purpose-built for software testing.** The international foundation syllabus for the field; dominant globally in industry training and certification.
- **EU-origin alignment.** ISTQB is an international body but headquartered in Belgium with strong EU Member-Board participation; aligns with the IREB / iSAQB EU-origin pattern.
- **Open syllabus and glossary.** The CTFL syllabus and the ISTQB glossary are both openly distributed (the certification exam is commercial, the reference material is free).
- **Sections map cleanly to qa/ skills.** Test-management (§5), test-design (§4), and exit-criteria (§5) sections are direct slots for the qa/ skill set.

### CTFL section reference

| Section | Topic | qa/ skills it underwrites |
| ------- | ----- | ------------------------- |
| §1      | Fundamentals of testing | (cross-cutting frame) |
| §2      | Testing throughout the SDLC | test-plan, test-strategy (in dev/) |
| §3      | Static testing | (cross-cutting; review/inspection patterns) |
| §4      | Test analysis and design | acceptance-criteria, test-cases, coverage-analysis, test-data-strategy |
| §5      | Managing the test activities | test-plan, regression-set, governance-check |
| §6      | Test tools | (cross-cutting; not skill-specific) |

## For skill authors — how to cite

When authoring or updating a SKILL.md under `qa/`, the Methodology block follows this convention:

```md
**Methodology** — primary: ISTQB CTFL §<section> (<short purpose>).
Full catalog: `docs/methodology/qa-scope.md`.
```

Pick the closest matching section from the §CTFL section reference table above (or §4 for test analysis and design, §5 for managing test activities). When a deeper or sub-domain-specific reference is more direct (IEEE 829 / ISO/IEC/IEEE 29119 for documentation, BDD/Gherkin for acceptance criteria, Myers's *Art of Software Testing* for test design techniques), prefer cite-both: CTFL as the unifying primary, the deeper body as the specific.

## For auditors — provenance chain

The per-skill mapping table below records each qa/ skill's primary methodology citation and supplementary references. The supplementary reference catalog and clean-room rationale further down document the bodies the framework draws on and the boundary discipline that keeps the customization clean.

### Per-skill mapping

| Skill | Primary citation | Supplementary references |
| ----- | ---------------- | ------------------------- |
| `qa/test-plan` | ISTQB CTFL §5 (Managing test activities — planning) + §1 (fundamentals) | IEEE 829 / ISO/IEC/IEEE 29119 (test documentation); risk-based testing |
| `qa/acceptance-criteria` | ISTQB CTFL §4 (Test analysis and design — specification techniques) | BDD patterns (Given-When-Then; Cucumber/Gherkin); decision-table testing |
| `qa/test-cases` | ISTQB CTFL §4 (Test analysis and design — equivalence partitioning, BVA, decision tables) | *The Art of Software Testing* (Myers); state-transition testing; exploratory-testing charters |
| `qa/coverage-analysis` | ISTQB CTFL §4 (coverage criteria) + §1 (test-completeness fundamentals) | public-domain coverage taxonomies (requirement, code, interface, decision coverage) |
| `qa/test-data-strategy` | ISTQB CTFL §4 (test design) + §5 (test management) | object-mother / factory pattern; anonymization (k-anonymity, differential privacy); data-classification-driven masking; GDPR Art. 32 / HIPAA Safe Harbor |
| `qa/regression-set` | ISTQB CTFL §5 (Managing test activities — regression testing, risk-based selection) | risk-based testing patterns; time-budget-constrained selection |
| `qa/governance-check` | ISTQB CTFL §5 (test monitoring and control; entry/exit criteria) | configurable policy gates per `configs/qa/governance.yaml` |
| `qa/clarification-handler` | (process-level; no specific citation) | (no methodology body needed) |

### Supplementary reference catalog

- **IEEE 829** (Standard for Software and System Test Documentation) — established test-documentation taxonomy (test plan, test design specification, test case specification, test procedure specification, test log, etc.); largely subsumed by 29119 but still widely referenced.
- **ISO/IEC/IEEE 29119** (Software testing standards series) — modern multi-part testing standard: §1 Concepts, §2 Test processes, §3 Test documentation, §4 Test techniques, §5 Keyword-driven testing.
- **BDD patterns / Gherkin** — Given-When-Then notation for executable acceptance criteria; widely adopted via Cucumber, SpecFlow, Behave.
- **Decision-table testing** (ISTQB §4 plus widely-published) — systematic technique for combinatorial logic.
- **The Art of Software Testing** (Glenford Myers, 1979; revised editions) — equivalence partitioning, boundary value analysis, state-transition testing canonical reference.
- **Risk-based testing** — community practice; cross-references ISTQB §5 risk management content.
- **OWASP test-data** — privacy-preserving test-data patterns (where security crosses into qa/).

## Delivery-style overlay

`qa/test-plan` is style-aware as of v4. It reads `parameters.delivery_style` (passed by `qa/planner` from the meta-orchestrator's resolution summary) and adjusts its *artifact-template overlay* — plan structure, entry/exit criteria framing (phase gates vs. Definition of Ready/Done), and schedule shape. The **methodology grounding stays ISTQB CTFL §5 + §1 regardless of `delivery_style`**; the overlay only changes which artifact templates and conventions the skill emits.

Two-layer division (parallel to pm/ and dev/):

| Concern | Owner | Example |
| ------- | ----- | ------- |
| Action sequence + cadence | `qa/planner` | Classical: full QA artifact bootstrap, then re-runs at stage gates. Agile: bootstrap, then continuous test-cases / coverage-analysis / regression-set per sprint. Hybrid: phase + sprint cadence layered. |
| Artifact emit shape | Style-aware SKILL.md (currently `qa/test-plan`) | Classical: full IEEE 829 plan with phase entry/exit. Agile: lightweight plan with DoR/DoD per level. Hybrid: phase plan + sprint refinement. |

Other qa/ skills (`acceptance-criteria`, `test-cases`, `coverage-analysis`, `test-data-strategy`, `regression-set`, `governance-check`) are not yet style-aware in v4; their artifact shapes are largely style-neutral (e.g. acceptance criteria are testable conditions regardless of how the project is sequenced; coverage analysis is the same math). Future waves may extend style-awareness to `qa/regression-set` (selection criteria differ — comprehensive at stage end vs. risk-prioritized per sprint) and `qa/governance-check` (gate variants per style, mirroring `pm/governance-check`).

The delivery-style supplementary references (IEEE 829 phase-test templates; Scrum / SAFe per-sprint quality plan; *Continuous Delivery* shift-left + DoR/DoD patterns) are catalogued in [pm-scope.md §Delivery-style overlay](pm-scope.md#delivery-style-overlay) — a single supplementary catalog covers the delivery axis across pm/, dev/, qa/.

### Clean-room rationale

The qa/ scope already cited ISTQB-derived techniques in three skills (acceptance-criteria, test-cases, test-plan) before the catalog round. The 2026-05-10 catalog round elevated **ISTQB CTFL** to the primary methodology body and harmonized the citation pattern across all qa/ skills, while preserving supplementary references (IEEE 829, ISO/IEC/IEEE 29119, BDD/Gherkin, Myers, etc.) that often go deeper than CTFL's foundation-level treatment.

The choice of ISTQB CTFL as primary parallels the IREB CPRE-FL choice in re/ and the iSAQB CPSA-F choice in arch/: a single open EU-aligned Foundation Level syllabus per scope, with deeper references catalogued here.
