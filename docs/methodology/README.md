# SpecOrigin methodology grounding

Every SpecOrigin skill cites the public-domain methodology body that underwrites its behavior. This directory is the **central catalog** of those citations: each scope has a `<scope>-scope.md` document mapping its skills to primary and supplementary methodology references. Individual SKILL.md files keep a short inline pointer to this directory rather than repeating the full reference list.

## Why methodology grounding matters

1. **Public-source provenance.** Skills must be defensibly derived from public-domain or openly-published sources, not from any organization's proprietary materials. Naming the underwriting body per skill makes that boundary auditable.

2. **LLM reasoning frame.** When a skill is dispatched, the methodology citation tells the executing model what reasoning frame to apply (e.g., "use IREB §5 validation patterns" vs. "infer from scratch"). This is signal, not boilerplate.

3. **Update path.** When a methodology body releases a revised syllabus (CPRE 4.x → 5.x, ISTQB CTFL update, etc.), this catalog is the one place to track the impact across skills.

## The primary + supplementary pattern

For each scope:

- **Primary methodology body** — one widely-recognized syllabus or standard that maps cleanly to most skills in the scope. Where possible, an EU-origin Foundation-Level syllabus is preferred (open distribution, public-domain access, cross-EU regulatory alignment with the industry profiles already shipped in `specorigin/profiles/industry/`).
- **Supplementary references** — additional standards, books, or specifications that cover sub-domains the primary body doesn't address in depth (e.g., specific test-design techniques, specific architecture views).

A skill's SKILL.md cites the primary body inline by section, and points at this directory for the full mapping. The encyclopedic per-scope rationale lives here, once.

## Status by scope

| Scope    | Primary methodology body | Catalog doc | Status |
| -------- | ------------------------ | ----------- | ------ |
| `re/`    | IREB CPRE-FL             | [re-scope.md](re-scope.md) | active |
| `arch/`  | iSAQB CPSA-F             | [arch-scope.md](arch-scope.md) | active |
| `qa/`    | ISTQB CTFL               | [qa-scope.md](qa-scope.md) | active |
| `ux/`    | UXQB CPUX-F              | [ux-scope.md](ux-scope.md) | active |
| `pm/`    | IPMA ICB 4.0             | [pm-scope.md](pm-scope.md) | active |
| `dev/`   | *aggregate (canonical books + standards + style guides)* | [dev-scope.md](dev-scope.md) | active |
| `sec/`   | *OWASP-centered aggregate (OWASP + NIST + STRIDE)* | [sec-scope.md](sec-scope.md) | active |

### Cross-scope overlays

An **overlay** maps a target *material* across the scopes that already own it, rather than claiming a scope of its own. It is read alongside a scope catalog, never instead of one.

| Overlay | Covers | Catalog doc | Status |
| ------- | ------ | ----------- | ------ |
| promptware | Prompts, context, tool surfaces, agents, harnesses, evals — a target material on the tech-profile axis per [ADR-012](../decisions/ADR-012-promptware-as-tech-profile-domain.md), not a scope | [promptware-overlay.md](promptware-overlay.md) | active |

### Operator doctrine

Not every document here catalogs methodology. These state how to *read* what the framework tells you — limits that, left unstated, get trusted further than they can carry.

| Doc | States |
| --- | --- |
| [route-attribution.md](route-attribution.md) | What a route banner proves and what it does not — the three distinct absences behind a missing routing record, and why `governed` currently overstates a run with unsatisfied soft edges ([ADR-019](../decisions/ADR-019-route-attribution.md)) |

Five scopes (`re/`, `arch/`, `qa/`, `ux/`, `pm/`) follow the EU-origin Foundation-Level syllabus pattern: IREB CPRE-FL, iSAQB CPSA-F, ISTQB CTFL, UXQB CPUX-F, and IPMA ICB 4.0 (Level D) respectively. The remaining two (`dev/`, `sec/`) genuinely lack a single dominant body and use an aggregate-citation approach — the absence of a single primary is recorded explicitly in each catalog doc.

## How a SKILL.md cites methodology

The convention each skill follows:

```md
**Methodology** — primary: <Body> §<Section> (<short purpose>).
Full catalog + supplementary references: docs/methodology/<scope>-scope.md.
```

This keeps the inline grounding visible to dispatchers (LLMs and humans alike) while delegating the encyclopedic detail to the catalog. Token cost per SKILL.md is ~15-20 tokens for the methodology block; the catalog is loaded only by reviewers and authoring sessions.

## Delivery axis (cross-scope)

In addition to per-scope methodology bodies, SpecOrigin supports a **delivery axis** parallel to the industry/tech profile axes (per ADR-004 §Profile-axes). The delivery axis carries a project's PM cadence (classical / agile / hybrid) and overlays artifact templates on top of the scope methodology bodies. It does NOT change the primary methodology body of any scope — IPMA ICB 4.0 stays primary for pm/, the dev/ aggregate stays primary for dev/, ISTQB CTFL stays primary for qa/, regardless of delivery profile.

Pin via `profiles.delivery: <name>` in `specorigin/configs/project.yaml` — three baselines ship (`classical`, `agile`, `hybrid`), or pin a custom profile that composes the baselines via the `includes` mechanism. When unset, `delivery_style` defaults to `hybrid` silently (no profile loaded, no `delivery-profile-effective.json` emitted) — recommended only for projects that genuinely don't need delivery-style customization.

The resolver derives `delivery_style` from the pinned profile's required `delivery_style` field; style-aware planners and skills consume the same string value as `parameters.delivery_style`. Baseline delivery profiles are catalogued in [`specorigin/profiles/MANIFEST.md`](../../specorigin/profiles/MANIFEST.md#delivery-profiles-v4-phase-3); per-style overlay references (PRINCE2, PMBOK, Scrum, SAFe, etc.) are catalogued in [pm-scope.md §Delivery-style overlay](pm-scope.md#delivery-style-overlay).

## Provenance compliance

All methodology bodies cited under SpecOrigin are public-domain or openly-distributed:

- **IREB CPRE-FL** — Foundation Level Handbook openly distributed; certifications are commercial but the syllabus and reference material are free.
- **iSAQB CPSA-F** — same pattern as IREB; Foundation Level handbook is open.
- **ISTQB CTFL** — same pattern; syllabus and glossary are openly distributed.
- **ISO/IEC standards** (29148, 25010, 42010, 29119, etc.) — paywalled in full but their structure, section names, and high-level content are widely-published and public-domain referenceable.
- **IEEE standards** (829, 1219) — same as ISO.
- **OWASP** — openly licensed (Creative Commons).
- **Books** (Building Evolutionary Architectures, Release It, The Art of Software Testing, Domain-Driven Design, Pragmatic Programmer, etc.) — copyrighted but cited for *concept reference*, not text reuse, which is standard scholarly practice.

No proprietary or organization-internal methodology is referenced.
