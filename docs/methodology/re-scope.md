# `re/` scope methodology

## Primary methodology body — IREB CPRE-FL

The **IREB Certified Professional for Requirements Engineering — Foundation Level** (CPRE-FL) syllabus is the primary methodology reference for the `re/` scope.

### Why IREB CPRE-FL

- **Purpose-built for RE.** Unlike broader business-analysis bodies (e.g., BABOK), IREB CPRE is exclusively focused on requirements engineering.
- **EU/German origin.** Aligns with the industry profiles already shipped in `.specorigin/profiles/industry/` (`fintech-eu`, `medical-software-de`, `energy-software-de`).
- **Open syllabus.** The CPRE-FL handbook is openly distributed (the certification is commercial, but the underlying reference material is free).
- **Section structure maps cleanly to re/ skills.** Sections §3-§6 cover documentation, elicitation, validation/negotiation, and management — direct slots for almost every re/ skill.

### CPRE-FL section reference

| Section | Topic | re/ skills it underwrites |
| ------- | ----- | ------------------------- |
| §1      | Foundations of RE | (cross-cutting frame; cited where it sets the stage) |
| §2      | System and System Context | (informs scope decisions; not skill-specific) |
| §3      | Requirements Documentation (incl. §3.4 quality criteria) | extract-requirements, business-use-cases, quality-scorer |
| §4      | Requirements Elicitation | extract-requirements, intake-triage |
| §5      | Requirements Validation and Negotiation | validate-requirements, clarification-handler |
| §6      | Requirements Management | change-request, governance-check |

## For skill authors — how to cite

When authoring or updating a SKILL.md under `re/`, the Methodology block follows this convention:

```md
**Methodology** — primary: IREB CPRE-FL §<section> (<short purpose>).
Full catalog: `docs/methodology/re-scope.md`.
```

Pick the closest matching section from the §CPRE-FL section reference table above (or §3 for documentation, §4 for elicitation, §5 for validation/negotiation, §6 for management). When the skill straddles two sections (e.g. extract-requirements spans §3 + §4), cite both. If no clean CPRE-FL match exists, see §For auditors — Supplementary reference catalog and pick the closest supplementary body with a brief justification in the SKILL.md.

The one exception: `re/reverse-engineering` cites BABOK §10.31 + IEEE-1219 (IREB does not cover reverse engineering); see §For auditors — Per-skill mapping for the precedent.

## For auditors — provenance chain

The per-skill mapping table below records each re/ skill's primary methodology citation and supplementary references. The supplementary reference catalog and clean-room rationale further down document the bodies the framework draws on and the boundary discipline that keeps the customization clean.

### Per-skill mapping

| Skill | Primary citation | Supplementary references |
| ----- | ---------------- | ------------------------- |
| `re/extract-requirements` | IREB CPRE-FL §4 (Elicitation) + §3 (Documentation) | IEEE 29148 (attribute set); BABOK v3 (elicitation techniques) |
| `re/intake-triage` | IREB CPRE-FL §4 (Elicitation; document analysis) | BABOK v3 §10.34 (Stakeholder Analysis), §10.36 (Document Analysis); IEEE-830 readiness criteria; ISO/IEC 29148 §6 |
| `re/validate-requirements` | IREB CPRE-FL §5 (Validation & Negotiation) + §3.4 (quality criteria) | BABOK v3 quality criteria; IEEE 29148; common ambiguity-detection heuristics |
| `re/quality-scorer` | IREB CPRE-FL §3.4 (quality criteria for requirements) | BABOK v3 quality attributes; IEEE 29148 §5.2 |
| `re/business-use-cases` | IREB CPRE-FL §3 (Documentation; use-case templates) | BABOK v3 use-case patterns; UML use-case modeling conventions |
| `re/change-request` | IREB CPRE-FL §6 (Requirements Management — change handling, traceability, baselines) | ITIL change types; RFC supersession lineage in IETF practice |
| `re/governance-check` | IREB CPRE-FL §6 (Requirements Management — baseline approval, traceability completeness) | configurable policy gates per `configs/re/governance.yaml` |
| `re/clarification-handler` | IREB CPRE-FL §5 (Validation & Negotiation — clarification cycles) | (no additional) |
| `re/reverse-engineering` | **BABOK v3 §10.31 (Reverse Engineering)** + IEEE-1219 (Software Maintenance) + ISO/IEC 14764 | IREB CPRE-FL **does not cover** reverse engineering; primary remains BABOK + IEEE here |

### Supplementary reference catalog

- **BABOK v3** (Business Analysis Body of Knowledge, IIBA) — broader business analysis; specific techniques in §10.x catalog (Stakeholder Analysis §10.34, Document Analysis §10.36, Reverse Engineering §10.31).
- **IEEE 29148** (Systems and software engineering — Lifecycle processes — Requirements engineering) — standardized requirements attribute set and quality characteristics.
- **IEEE-830** (Software Requirements Specifications) — readiness criteria for SRS documents (superseded by 29148 but still widely referenced).
- **ISO/IEC 29148** (parallel ISO publication of IEEE 29148) — same content, different distribution channel.
- **IEEE-1219** (Standard for Software Maintenance) — reverse-engineering and maintenance lifecycle.
- **ISO/IEC 14764** (Software maintenance lifecycle) — maintenance-process counterpart for reverse-engineering grounding.

### Clean-room rationale

IREB CPRE-FL was selected after auditing the original re/ authoring round (which cited BABOK v3 + IEEE 29148). BABOK is broader BA where RE is one knowledge area; IREB's CPRE syllabus is purpose-built for RE with section-numbered coverage that maps directly to every re/ skill's domain.

The 2026-05-10 citation pass (commit `449b5b6`) added IREB CPRE-FL as the primary citation per skill, keeping BABOK v3 + IEEE 29148 as supplementary cross-references. No skill behavior changed — citations only.
