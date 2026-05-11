# `ux/` scope methodology

## Primary methodology body — UXQB CPUX-F

The **UXQB Certified Professional for Usability and User Experience — Foundation Level** (CPUX-F) curriculum is the primary methodology reference for the `ux/` scope.

### Why UXQB CPUX-F

- **Purpose-built for usability and UX.** The UXQB (International Usability and User Experience Qualification Board) maintains a curriculum specifically for the discipline.
- **EU/German origin.** UXQB is headquartered in Germany; aligns with the EU-leaning industry profiles already shipped, plus the European Accessibility Act (EAA) reference frame for `ux/accessibility-spec`.
- **Open curriculum.** CPUX-F syllabus is openly distributed; certifications are commercial but the reference frame is freely accessible.
- **Anchored on ISO 9241-210.** CPUX-F structure mirrors the ISO 9241-210 *Human-centred design for interactive systems* process — so citing CPUX-F brings the ISO standard along by reference.
- **Same Foundation-Level pattern as IREB / iSAQB / ISTQB / IPMA.** Consistent with the EU-origin Foundation-Level pattern adopted across SpecOrigin scopes.

### CPUX-F structure

The CPUX-F syllabus organizes around six topic areas, mapped to the human-centred design phases of ISO 9241-210:

| Section | Topic | ux/ skills it underwrites |
| ------- | ----- | ------------------------- |
| §1 | Introduction (UX, usability, requirements) | (cross-cutting frame) |
| §2 | Understanding the context of use | research-plan, personas |
| §3 | Specifying the user requirements | journey-map, accessibility-spec |
| §4 | Designing the user interaction | information-architecture, interaction-design |
| §5 | Producing prototypes | wireframe-spec, clickdummy-spec |
| §6 | Conducting usability evaluation | usability-test-plan |

## For skill authors — how to cite

When authoring or updating a SKILL.md under `ux/`, the Methodology block follows this convention:

```md
**Methodology** — primary: UXQB CPUX-F §<section> (<short purpose>).
Full catalog: `docs/methodology/ux-scope.md`.
```

Pick the closest matching section from the §CPUX-F structure table above (or §2 for understanding context of use, §3 for specifying user requirements, §4 for designing the user interaction, §5 for producing prototypes, §6 for usability evaluation). When a deeper or domain-specific reference is more direct (WCAG/ATAG/WAI-ARIA for accessibility, Nielsen's heuristics for interaction design, Cooper for personas, Krug for usability testing), prefer cite-both: CPUX-F as the unifying primary, the deeper body as the specific.

## For auditors — provenance chain

The per-skill mapping table below records each ux/ skill's primary methodology citation and supplementary references. The supplementary reference catalog and clean-room rationale further down document the bodies the framework draws on and the boundary discipline that keeps the customization clean.

### Per-skill mapping

| Skill | Primary citation | Supplementary references |
| ----- | ---------------- | ------------------------- |
| `ux/research-plan` | UXQB CPUX-F §2 (Understanding the context of use) | ISO 9241-210 *understand context* phase; Sharon Bowman *Right Research, Right Method* matrix; Nielsen Norman Group method library |
| `ux/personas` | UXQB CPUX-F §2 (User and context characterization) | Cooper's goal-directed personas; Pruitt & Adlin *The Persona Lifecycle*; evidence-based persona principles |
| `ux/journey-map` | UXQB CPUX-F §3 (Specifying the user requirements) | Kalbach *Mapping Experiences*; Adaptive Path experience-mapping standard; current-state vs. future-state distinction |
| `ux/information-architecture` | UXQB CPUX-F §4 (Designing the user interaction — navigation/structure) | Rosenfeld & Morville *Information Architecture for the Web and Beyond*; LATCH classification (Location/Alphabet/Time/Category/Hierarchy); Donna Spencer's content-modeling patterns |
| `ux/interaction-design` | UXQB CPUX-F §4 (Designing the user interaction) | Nielsen's 10 usability heuristics; Norman *The Design of Everyday Things* (affordance / signifier / feedback) |
| `ux/wireframe-spec` | UXQB CPUX-F §5 (Producing prototypes — low-fi) | Garrett *The Elements of User Experience*; content-first design (GOV.UK content design patterns); progressive disclosure principles |
| `ux/clickdummy-spec` | UXQB CPUX-F §5 (Producing prototypes — interactive) | Sketch-style storyboarding; user-flow diagramming; "happy path + 1 error case" minimum-viable-prototype principle |
| `ux/accessibility-spec` | UXQB CPUX-F §3 (User requirements with accessibility) | WCAG 2.x success criteria (W3C); ATAG (Authoring Tool Accessibility Guidelines); WAI-ARIA; European Accessibility Act (EAA) for fintech-eu / medical-software-de profiles |
| `ux/usability-test-plan` | UXQB CPUX-F §6 (Conducting usability evaluation) | Steve Krug *Rocket Surgery Made Easy*; Jakob Nielsen *Usability Engineering*; Krug's "small N, frequent" principle |
| `ux/governance-check` | UXQB CPUX-F §6 (gate concept on evaluation results) | configurable policy gates per `configs/ux/governance.yaml` |
| `ux/clarification-handler` | (process-level; no specific section) | (no methodology body needed) |

### Supplementary reference catalog

- **ISO 9241-210** (Ergonomics of human-system interaction — Human-centred design for interactive systems) — international standard for HCD process. CPUX-F structure mirrors this directly.
- **ISO 9241-11** (Usability: Definitions and concepts) — defines effectiveness/efficiency/satisfaction.
- **ISO 9241-112** (Information presentation principles) — supplementary for information-architecture.
- **WCAG 2.x** (Web Content Accessibility Guidelines, W3C) — primary for accessibility-spec; success criteria across four POUR principles (Perceivable, Operable, Understandable, Robust).
- **WAI-ARIA** (Accessible Rich Internet Applications) — semantic conventions for assistive technology.
- **ATAG** (Authoring Tool Accessibility Guidelines, W3C) — authoring-tool-side accessibility.
- **EAA** (European Accessibility Act, Directive (EU) 2019/882) — EU regulatory frame for accessibility; crosses with `fintech-eu` industry profile.
- **Nielsen's 10 usability heuristics** (Jakob Nielsen, 1994; refined since) — public-domain heuristic-evaluation framework.
- **Norman *The Design of Everyday Things*** (Don Norman, 1988; revised 2013) — affordance / signifier / feedback model; canonical UX reference.
- **Cooper, *The Inmates Are Running the Asylum*** + **Cooper, *About Face*** — goal-directed personas and interaction design; canonical references.
- **Pruitt & Adlin, *The Persona Lifecycle*** — evidence-based persona engineering.
- **Kalbach, *Mapping Experiences*** — journey-map and experience-map taxonomy.
- **Rosenfeld & Morville, *Information Architecture for the Web and Beyond*** — IA canonical reference.
- **LATCH classification** (Richard Saul Wurman) — five organizational schemas.
- **GOV.UK content design patterns** — open-source content design guidance widely adopted in EU public sector.
- **Garrett, *The Elements of User Experience*** — five-plane model of UX.
- **Krug, *Rocket Surgery Made Easy*** + **Krug, *Don't Make Me Think*** — lightweight usability protocols.
- **Sharon Bowman, *Right Research, Right Method*** — research-method-selection matrix.
- **Nielsen Norman Group library** — open practice articles widely cross-referenced.

### Clean-room rationale

Initially the ux/ scope was planned to use an aggregate-citation approach (ISO 9241-210 + WCAG + Nielsen heuristics) because no EU-origin Foundation-Level syllabus had been identified. UXQB CPUX-F was surfaced during the catalog round and recognized as the natural primary — same EU-origin Foundation-Level pattern as IREB CPRE-FL, iSAQB CPSA-F, ISTQB CTFL, and IPMA ICB 4.0. The pre-existing references (Nielsen, Norman, Cooper, WCAG, Krug, etc.) moved to supplementary in this catalog.

The 2026-05-10 catalog round elevated UXQB CPUX-F to primary across all ux/ skills, restructured the SKILL.md citations to the thin-inline + cross-link pattern, and preserved the deeper references that go beyond CPUX-F's foundation-level treatment.
