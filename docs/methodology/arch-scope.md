# `arch/` scope methodology

## Primary methodology bodies — iSAQB CPSA-F + C4 model

Two complementary baselines underwrite the `arch/` scope:

1. **iSAQB Certified Professional for Software Architecture — Foundation Level (CPSA-F)** — the primary unifying *curriculum* reference: vocabulary, decomposition strategies, view types, quality attributes, ADR discipline.
2. **C4 model** (Simon Brown) — the primary unifying *diagramming* reference: System / Container / Component / Code abstraction levels. Adopted as baseline 2026-05-11 because it pairs naturally with CPSA-F's view-type vocabulary and is the diagramming convention most teams already use. The bridge-layer skills (`arch/render-component-diagram` and siblings) emit C4-aware output via `parameters.style: c4`.

The two baselines work together: CPSA-F defines *what* the views are; C4 defines *how* to draw them at each abstraction level. When this doc cites a specific section, "CPSA-F §<n>" refers to the curriculum; "C4 §<level>" refers to the abstraction-level convention (e.g. "C4 §Component" = the component-level view).

### Why iSAQB CPSA-F

- **Purpose-built for software architecture.** Direct architecture analog to IREB CPRE for RE.
- **EU/German origin.** Same alignment with the EU-leaning industry profiles as IREB.
- **Open curriculum.** Foundation Level handbook openly distributed (Hofmeister, Knodel, Kruchten, Rozanski, Woods, et al.).
- **Cross-references the right standards.** CPSA-F itself anchors on IEEE/ISO/IEC 42010 (architecture description), ISO/IEC 25010 (product quality), and the canonical architecture literature — so citing CPSA-F brings those along by reference.

### iSAQB CPSA-F section reference

| Section | Topic | arch/ skills it underwrites |
| ------- | ----- | --------------------------- |
| §1      | Architecture in context (drivers, stakeholders, quality requirements) | quality-attributes, fitness-spec |
| §2      | Designing software architecture (decomposition, patterns) | component-design, data-architecture, integration-design |
| §3      | Specifying and communicating SWA (views, ADRs, IEEE 42010) | decision-record, dependency-graph, interface-contract |
| §4      | SWA and quality (ISO 25010, fitness functions, ATAM/SAAM) | quality-attributes, fitness-spec, governance-check |
| §5      | Tools and methods | (cross-cutting; not skill-specific) |

## For skill authors — how to cite

When authoring or updating a SKILL.md under `arch/`, the Methodology block follows this convention:

```md
**Methodology** — primary: iSAQB CPSA-F §<section> (<short purpose>).
Full catalog: `docs/methodology/arch-scope.md`.
```

Pick the closest matching section from the §iSAQB CPSA-F section reference table above (or §1 for drivers/quality requirements, §2 for designing decomposition + patterns, §3 for specifying/communicating views + ADRs, §4 for SWA + quality + ATAM/SAAM). When a deeper or domain-specific reference is more direct (Nygard's ADR format, ISO/IEC 25010 quality characteristics, *Building Evolutionary Architectures* fitness functions, OpenAPI/AsyncAPI/Protobuf for interfaces, etc.), prefer cite-both: CPSA-F as the unifying primary, the deeper body as the specific.

## For auditors — provenance chain

The per-skill mapping table below records each arch/ skill's primary methodology citation and supplementary references. The supplementary reference catalog and clean-room rationale further down document the bodies the framework draws on and the boundary discipline that keeps the customization clean.

### Per-skill mapping

| Skill | Primary citation | Supplementary references |
| ----- | ---------------- | ------------------------- |
| `arch/component-design` | iSAQB CPSA-F §2 (Designing SWA) + C4 §Component (component-level decomposition) | DDD bounded contexts; IEEE/ISO/IEC 42010 (architecture description); arc42 component view; 4+1 logical view |
| `arch/decision-record` | iSAQB CPSA-F §3 (Specifying and communicating SWA) | Michael Nygard ADR format (de-facto industry standard) |
| `arch/fitness-spec` | iSAQB CPSA-F §4 (SWA and quality) | *Building Evolutionary Architectures* (Ford, Parsons, Kua); ISO/IEC 25010 quality characteristics |
| `arch/quality-attributes` | iSAQB CPSA-F §4 (SWA and quality) + §1 (drivers) | ISO/IEC 25010 (eight quality characteristics); ATAM/SAAM (SEI architecture evaluation methods) |
| `arch/data-architecture` | iSAQB CPSA-F §2 (Designing SWA) | DDD tactical patterns (entities, value objects, aggregates); CAP/PACELC reasoning |
| `arch/integration-design` | iSAQB CPSA-F §2 (Designing SWA — integration patterns) | *Release It* (Nygard); Enterprise Integration Patterns (Hohpe, Woolf); CloudEvents spec |
| `arch/interface-contract` | iSAQB CPSA-F §3 (Specifying and communicating SWA) | OpenAPI 3.x; AsyncAPI; Protocol Buffers; CloudEvents envelope |
| `arch/dependency-graph` | iSAQB CPSA-F §3 (Specifying and communicating SWA — view techniques) + C4 §System (system-level dependency view) | graph theory (Tarjan's strongly-connected-components); public-domain coupling/cohesion patterns |
| `arch/render-component-diagram` *(bridge)* | C4 §Component + iSAQB CPSA-F §3 (view techniques) | Mermaid flowchart + C4Component syntax |
| `arch/governance-check` | iSAQB CPSA-F §4 (Quality) — gate concept | configurable policy gates per `configs/arch/governance.yaml` |
| `arch/clarification-handler` | (process-level; no specific citation) | (no methodology body needed) |

### Supplementary reference catalog

- **IEEE/ISO/IEC 42010** (Systems and software engineering — Architecture description) — defines architecture description, viewpoints, concerns. The single most important standards anchor for arch/.
- **ISO/IEC 25010** (Software product quality model) — eight quality characteristics (functional suitability, performance efficiency, compatibility, usability, reliability, security, maintainability, portability) with sub-characteristics.
- **arc42** (open-source software architecture template) — twelve-section architecture documentation template; complementary to ADRs.
- **4+1 architectural view model** (Kruchten, 1995) — logical, process, development, physical views + scenarios.
- **C4 model** (Simon Brown) — system / container / component / code abstraction levels for diagramming.
- **ATAM** (Architecture Tradeoff Analysis Method, SEI) — quality-attribute-driven architecture evaluation.
- **SAAM** (Software Architecture Analysis Method, SEI) — earlier scenario-based evaluation method.
- **Michael Nygard ADR format** — Title · Status · Context · Decision · Consequences. Public domain; de-facto industry standard.
- **Building Evolutionary Architectures** (Ford, Parsons, Kua) — fitness-functions concept and patterns.
- **Release It** (Michael Nygard) — production-grade integration patterns (circuit breaker, bulkhead, timeouts, retry).
- **Enterprise Integration Patterns** (Hohpe, Woolf) — message-oriented integration patterns; foundation of much arch/ integration-design content.
- **CloudEvents** (CNCF) — vendor-neutral specification for describing event data.
- **OpenAPI 3.x / AsyncAPI / Protocol Buffers** — interface-contract formats for sync HTTP, async events, and gRPC respectively.
- **Domain-Driven Design** (Evans) — strategic patterns (bounded contexts, ubiquitous language) and tactical patterns (entities, value objects, aggregates).
- **CAP theorem** (Brewer) and **PACELC** (Abadi) — consistency/availability tradeoff frames for distributed data architecture.

### Clean-room rationale

The arch/ scope citations were already well-grounded in the original authoring round (IEEE 42010, ISO/IEC 25010, Nygard ADRs, *Building Evolutionary Architectures*, etc.). The 2026-05-10 catalog round added **iSAQB CPSA-F** as the unifying primary reference — for consistency with the IREB CPRE-FL pattern in re/, and to give the scope a single EU-origin Foundation-Level syllabus that authors and reviewers can anchor on. The pre-existing citations were preserved as supplementary references, since they often go deeper than CPSA-F's foundation-level coverage (e.g., specific patterns from *Release It* or specific format specs like OpenAPI).
