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

## Per-skill mapping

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

## Supplementary reference catalog

- **IEEE 829** (Standard for Software and System Test Documentation) — established test-documentation taxonomy (test plan, test design specification, test case specification, test procedure specification, test log, etc.); largely subsumed by 29119 but still widely referenced.
- **ISO/IEC/IEEE 29119** (Software testing standards series) — modern multi-part testing standard: §1 Concepts, §2 Test processes, §3 Test documentation, §4 Test techniques, §5 Keyword-driven testing.
- **BDD patterns / Gherkin** — Given-When-Then notation for executable acceptance criteria; widely adopted via Cucumber, SpecFlow, Behave.
- **Decision-table testing** (ISTQB §4 plus widely-published) — systematic technique for combinatorial logic.
- **The Art of Software Testing** (Glenford Myers, 1979; revised editions) — equivalence partitioning, boundary value analysis, state-transition testing canonical reference.
- **Risk-based testing** — community practice; cross-references ISTQB §5 risk management content.
- **OWASP test-data** — privacy-preserving test-data patterns (where security crosses into qa/).

## Clean-room rationale

The qa/ scope already cited ISTQB-derived techniques in three skills (acceptance-criteria, test-cases, test-plan) before the catalog round. The 2026-05-10 catalog round elevated **ISTQB CTFL** to the primary methodology body and harmonized the citation pattern across all qa/ skills, while preserving supplementary references (IEEE 829, ISO/IEC/IEEE 29119, BDD/Gherkin, Myers, etc.) that often go deeper than CTFL's foundation-level treatment.

The choice of ISTQB CTFL as primary parallels the IREB CPRE-FL choice in re/ and the iSAQB CPSA-F choice in arch/: a single open EU-aligned Foundation Level syllabus per scope, with deeper references catalogued here.
