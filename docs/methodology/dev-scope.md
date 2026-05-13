# `dev/` scope methodology

## No single primary body — aggregate of canonical practices

The `dev/` scope intentionally does **not** use a single Foundation-Level syllabus as primary. Software development as a discipline does not have an EU-origin Foundation-Level body equivalent to IREB / iSAQB / ISTQB / UXQB / IPMA — its public-domain foundations live in a constellation of canonical books, language-community style guides, and standardized specifications.

Each `dev/` skill cites the most relevant references from this constellation, with this catalog enumerating them once.

### Why aggregate, not single

- **No single dominant body.** Attempts at unified software-engineering syllabi (IEEE Computer Society's CSDP, GASQ's CSEP, etc.) exist but none has reached the foundation-level adoption that IREB/iSAQB/ISTQB enjoy in their respective scopes.
- **Skill-level diversity.** A coding-standard cites *Clean Code* + language style guides; an observability-design cites OpenTelemetry + the SRE book; a dependency-policy cites SemVer + OWASP. These are different bodies, not different sections of one body.
- **Authority varies by sub-domain.** Within dev/, sub-areas have their own dominant references (Effective Java for JVM, PEP 8 for Python, RFC 7807 for HTTP error responses). Forcing a single primary would understate this.

The aggregate approach is honest, not a workaround.

## For skill authors — how to cite

The dev/ scope uses an aggregate-citation approach (no single Foundation-Level body). When authoring or updating a SKILL.md under `dev/`, the Methodology block follows this convention:

```md
**Methodology** — primary references: <primary references for this skill>.
Full catalog: `docs/methodology/dev-scope.md` (aggregate-citation approach for dev/).
```

Pick the closest matching primary references from the §Per-skill mapping table below. New skills cite the most direct bodies for their domain (e.g. *Clean Code* + language style guides for coding standards; OpenTelemetry + SRE book for observability; SemVer + OWASP cheat sheets for dependencies). When a skill spans test/qa concerns, cross-reference [qa-scope.md](qa-scope.md).

**Delivery-style note:** the §Delivery-style overlay below describes how `parameters.delivery_style` adjusts the artifact-template *overlay* for the 3 style-aware dev/ skills — the aggregate primary references stay constant regardless of delivery profile.

## For auditors — provenance chain

The per-skill mapping table below records each dev/ skill's primary references. The aggregate reference catalog further down documents the bodies the framework draws on; the cross-scope cross-references section connects dev/ to its neighbors (qa-scope for test-strategy, arch-scope for observability, pm-scope for refine-prp + decompose-tasks, sec-scope for dependency-policy + coding-standard).

### Per-skill mapping

| Skill | Primary references | Supplementary references |
| ----- | ------------------ | ------------------------- |
| `dev/coding-standard` | Language-community style guides (PEP 8 for Python; Effective Java for JVM; TypeScript Deep Dive; rustfmt rationale) + ISO/IEC 25010 maintainability characteristics | *Clean Code* (Martin); *Refactoring* (Fowler); *Code Complete* (McConnell) |
| `dev/code-review-policy` | *Code Complete* (Steve McConnell) on review effectiveness; Google Engineering Practices on review | OWASP Code Review Guide for security-sensitive paths; SmartBear "Best Kept Secrets of Peer Code Review" |
| `dev/dependency-policy` | SemVer (Semantic Versioning 2.0); OSI license categories; OWASP Dependency Management Cheat Sheet | OWASP SCVS (Software Component Verification Standard); pinning vs. floating discipline; lockfile patterns |
| `dev/error-handling-policy` | *Effective Java* item 69 (use exceptions for exceptional conditions); Result/Either monads (functional programming traditions); RFC 7807 (Problem Details for HTTP APIs) | *Release It* (Nygard) for production resilience patterns; error-as-data principles |
| `dev/observability-design` | OpenTelemetry semantic conventions; Google SRE Book (logs, metrics, traces; SLI/SLO/SLA); USE method (Brendan Gregg) and RED method (Tom Wilkie) | three-pillar model (logs / metrics / traces); structured logging conventions (e.g. ECS, OTLP) |
| `dev/test-strategy` | ISTQB CTFL principles (cross-reference to qa-scope.md); Mike Cohn test pyramid; *Continuous Delivery* (Jez Humble, David Farley) | Honeycomb / trophy alternatives to the pyramid; ISO/IEC/IEEE 29119 test-categorization |
| `dev/refine-prp` | WBS (Work Breakdown Structure); Cone of Uncertainty for estimates; dependency-graph reasoning | PMBOK (cross-reference to pm-scope.md); IPMA ICB 4.0 §4.13 (Time) |
| `dev/decompose-tasks` | INVEST criteria for backlog items (Independent, Negotiable, Valuable, Estimable, Small, Testable) | standard story-decomposition patterns (vertical slicing, SPIDR, etc.) |
| `dev/governance-check` | *(script-first; configurable policy gates)* | configurable per `configs/dev/governance.yaml` |
| `dev/clarification-handler` | *(process-level)* | (no methodology body needed) |

### Aggregate reference catalog

### Books (canonical references)

- **Clean Code** (Robert C. Martin) — function naming, SRP at function level, comments-as-failure principle.
- **Refactoring** (Martin Fowler) — refactoring catalog and code-smell taxonomy.
- **Code Complete** (Steve McConnell) — comprehensive software-construction reference; strong on review effectiveness data.
- **The Pragmatic Programmer** (Hunt & Thomas) — DRY, orthogonality, broken-windows, etc.
- **Effective Java** (Joshua Bloch) — Java-specific best practices, including item 69 on exception use.
- **Continuous Delivery** (Jez Humble, David Farley) — deployment-pipeline patterns, test-categorization for CD.
- **Release It** (Michael Nygard) — production resilience patterns; cross-cited in arch-scope for integration-design.
- **Site Reliability Engineering** (Beyer et al., Google) — SLO/SLI/error-budget patterns; observability foundations.

### Standards and specifications

- **ISO/IEC 25010** (Systems and software quality models) — quality characteristics including maintainability sub-characteristics; cross-cited in arch-scope.
- **ISO/IEC/IEEE 29119** (Software testing) — test documentation and process taxonomy; cross-cited in qa-scope.
- **SemVer 2.0** (Semantic Versioning) — version-string semantics for dependency management.
- **RFC 7807** (Problem Details for HTTP APIs) — standardized error-response shape for HTTP services.
- **OpenTelemetry semantic conventions** (CNCF) — vendor-neutral conventions for trace/metric/log attributes.

### Language-community style guides

- **PEP 8** (Python Enhancement Proposal 8) — Python style guide.
- **TypeScript Deep Dive** + Microsoft's TypeScript style guide — TypeScript conventions.
- **Effective Java** (acts as both book and de-facto Java style reference).
- **Google Java/Python/C++/TypeScript style guides** — widely-adopted alternatives.
- **rustfmt rationale** — Rust style and formatting.
- **gofmt** — enforced Go formatting.

### Open security and engineering bodies

- **OWASP Secure Coding Practices** — quick-reference checklist for secure development.
- **OWASP Code Review Guide** — security-focused code-review practices.
- **OWASP Dependency-Management Cheat Sheet** — dependency-policy reference.
- **OWASP SCVS** (Software Component Verification Standard) — supplementary for dependency-policy.
- **OSI license categories** (Open Source Initiative) — open-source license classifications.

### Methods and techniques

- **WBS** (Work Breakdown Structure) — standard work-decomposition technique.
- **Cone of Uncertainty** — empirical estimation-uncertainty curve.
- **INVEST** — story-quality criteria (Bill Wake).
- **Test pyramid** (Mike Cohn) — unit/service/UI test ratio heuristic.
- **Honeycomb / trophy** (Kent C. Dodds) — test-distribution alternatives for component-heavy projects.
- **USE method** (Brendan Gregg) — Utilization / Saturation / Errors per resource.
- **RED method** (Tom Wilkie) — Rate / Errors / Duration per service.

### Cross-scope cross-references

The dev/ scope shares references with several other scopes, recorded here once and cited as supplementary in their own catalogs:

- **ISTQB CTFL** (qa-scope) — `dev/test-strategy` references ISTQB principles; the test-pyramid and CD-test-categorization are dev-scope concerns layered on top.
- **iSAQB CPSA-F** (arch-scope) — `dev/observability-design` references `arch/quality-attributes` for observability-as-quality; SRE patterns sit at the dev/arch boundary.
- **IPMA ICB 4.0** (pm-scope) — `dev/refine-prp` and `dev/decompose-tasks` cross with §4.13 (Time) and §4.7 (Project structures).
- **OWASP family** (sec-scope) — `dev/dependency-policy` and `dev/coding-standard` cross with sec-scope for supply-chain and secure-coding aspects.

## Delivery-style overlay

Three dev/ skills are style-aware as of v4: `dev/refine-prp`, `dev/decompose-tasks`, `dev/test-strategy`. They read `parameters.delivery_style` (passed by `dev/planner` from the meta-orchestrator's resolution summary) and adjust their *artifact-template overlay* — work-unit granularity, decomposition shape, and test-strategy sequencing. The **methodology grounding stays the dev/ aggregate (Clean Code + Refactoring + ISO/IEC 25010 + ISTQB CTFL principles + …) regardless of `delivery_style`**; the overlay only changes which artifact templates and conventions each skill emits.

Two-layer division (parallel to pm/):

| Concern | Owner | Example |
| ------- | ----- | ------- |
| Action sequence + cadence | `dev/planner` | Classical: full PRP + decomposed-tasks at bootstrap, locked baseline. Agile: walking-skeleton PRP + per-sprint backlog refinement. Hybrid: phase PRP + per-sprint refinement inside phase. |
| Artifact emit shape | Style-aware SKILL.md | Classical `dev/decompose-tasks`: deliverable-centric tasks, hour estimates. Agile: INVEST stories with story-point estimation. Hybrid: phase tasks + sprint stories layered. |

The delivery-style supplementary references (PMBOK 6 WBS templates; Scrum / SAFe rolling-wave templates; INVEST + vertical slicing patterns; *Continuous Delivery* shift-left patterns; IEEE 829 phase-test templates) are catalogued in [pm-scope.md §Delivery-style overlay](pm-scope.md#delivery-style-overlay) — a single supplementary catalog covers the delivery axis across pm/, dev/, qa/.

### Provenance and authorship

The dev/ scope's references were already grounded in canonical public-domain sources (Clean Code, Refactoring, language style guides, OpenTelemetry, SemVer, RFC 7807, OWASP, etc.) before the catalog round. The 2026-05-10 round consolidated the per-skill citation lists into this catalog and updated the SKILL.md files to the thin-inline + cross-link pattern, with no behavioral changes.

The honest absence of a single primary body is recorded explicitly: `dev/` is the methodologically broadest scope in SpecOrigin, and reducing it to one Foundation-Level syllabus would overstate the field's consolidation.
