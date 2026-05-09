# ADR-004: Profiles for Industry + Technology Customization

- **Status:** Draft
- **Date:** 2026-05-09
- **Deciders:** Project author (SpecOrigin)
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts, §Design-Principles-Reference

## Context

SpecOrigin's seven scopes (re/, arch/, sec/, dev/, qa/, ux/, pm/) and 60 skills produce **methodology-grounded** output (BABOK, STRIDE, ISO/IEC 25010, etc.). The methodology is intentionally domain- and technology-agnostic — that is the framework's strength.

But the **defaults** the skills choose when methodology underspecifies are not neutral. They are biased toward a generic web/cloud/TypeScript baseline. Concrete evidence from the demo-fixture's ground truth:

- `dev/coding-standard/standard.json` — TypeScript-only; ESLint + Prettier; severity overrides written for an audit-critical web service.
- `dev/dependency-policy/policy.json` — npm allowlist; license posture against MIT/Apache acceptable, AGPL/GPL denied.
- `dev/observability-design/design.json` — Pino + Prometheus + OpenTelemetry; cloud-native dashboards.
- `qa/test-strategy/strategy.json` — vitest + testcontainers + Pact + Playwright; fluentin web-stack.
- `dev/error-handling-policy/policy.json` — `Result<T,E>` for business outcomes; throw for infra; retry at integration boundary.

These defaults are wrong for:

- **Embedded medical** (IEC 62304 / FDA 510(k)) — C/C++ with MISRA-C; static analysis (Coverity, Polyspace); no vitest, no Prometheus.
- **Mainframe finance** (PCI DSS) — COBOL/Java/SQL; rigid change control; ZAP/Fortify scans; structured-mainframe deployment cadence.
- **Automotive ECU** (ISO 26262) — C with AUTOSAR; deterministic real-time; Vector tooling; no GitHub PRs in the loop.
- **Government / classified** — air-gapped CI; no cloud dependencies; FIPS-140 cryptography; FedRAMP boundary.

A run against these contexts, using SpecOrigin today, would silently produce inappropriate output that *passes governance* (because governance is structural, not domain-aware). That is a credibility gap.

This ADR introduces **profiles** as the framework's customization surface for closing that gap, without coupling profile knowledge into individual skills.

## Decision

**Profiles are first-class, schema-validated configuration artifacts that customize skill behavior for a specific industrial sector or implementation technology.** Profiles do **not** introduce a new scope. They feed into existing skills as additional `parameters.*` inputs.

### Two orthogonal axes

| Axis      | Concern                                              | Examples                                                |
| --------- | ---------------------------------------------------- | ------------------------------------------------------- |
| Industry  | Domain regulation, compliance frameworks, terminology | `fintech-eu`, `medical-device-iec62304`, `automotive-iso26262`, `gov-fedramp`, `small-business-saas` |
| Technology| Implementation stack, language, deployment model      | `web-spa-node-ts`, `embedded-c-misra`, `jvm-spring`, `mainframe-cobol`, `mobile-cross-platform-flutter` |

A run **may** apply zero or one of each. The two axes are deliberately **separate files** — a finance app can be web *or* embedded; a medical device can be C++ firmware *or* cloud-hosted.

### Pinning semantics

| Axis      | Default pinning                                      |
| --------- | ---------------------------------------------------- |
| Industry  | **Project-pinned.** Industry context rarely changes within a project; commit it to the project's config. |
| Technology| **Run-pinned (preferred); project-pinned (allowed).** Tech evaluation often involves comparing options before committing — run-pinning lets the same project be evaluated against multiple tech profiles. |

When a needed profile is **absent** for a run, the planner falls back to a generic baseline AND emits a `clarifications_needed[]` entry surfacing the missing-profile question to the user. A run never proceeds silently with no profile context when one is structurally expected.

### Scope applicability

Not every scope consumes both axes:

| Scope    | Industry profile | Tech profile |
| -------- | ---------------- | ------------ |
| `re/`    | yes — regulatory framing, terminology, BUC actors | no — implementation-agnostic |
| `arch/`  | yes — fitness severity, residency constraints, ADR templates | yes — component patterns, integration topology defaults |
| `sec/`   | yes — applicable compliance frameworks, threat-model emphasis | yes — SAST/SCA tool selection, secret-scan config |
| `dev/`   | yes — coding-standard severity overrides, error-handling rigor | yes — language choice, formatter, linter, dependency ecosystem, observability stack |
| `qa/`    | yes — regulatory test-coverage requirements, audit retention test cases | yes — test framework choice, environment topology |
| `ux/`    | yes — accessibility/regulatory baseline (e.g. EAA, WCAG conformance level) | yes — interaction patterns per device class |
| `pm/`    | yes — regulatory milestones, sign-off authorities | partly — methodology choice (e.g. agile vs. V-model) |

Per-skill applicability is declared in each profile (`applies_to: [<scope>.<skill>...]`).

### Schema

A new schema `Profile.schema.yaml` validates both kinds with one tagged-union shape:

```yaml
$id: urn:specorigin:profiles:<name>:<version>
kind: industry | tech
name: <kebab-case-id>
version: <semver>
title: <human-readable>
description: <prose>

applies_to:
  - <scope>            # broad applicability
  - <scope>.<skill>    # narrow applicability

regulatory_context:    # populated for kind: industry; empty for kind: tech
  - <framework name + clause refs>

principles:            # the profile's load-bearing convictions
  - id: P-<NNN>
    statement: <prose>
    binds_to: [<scope>.<skill>...]
    severity: must | should | informational

defaults:              # opinionated overrides per skill
  <scope>.<skill>:
    <key>: <value>     # skill-specific shape; the schema does not constrain content here

precedence:            # used when industry + tech profiles conflict on the same key
  industry_over_tech: true | false   # default true

valid_until: <YYYY-MM-DD>   # forces periodic review; expired profiles emit a clarification

owner: <person or team>     # maintenance responsibility
```

The `defaults` section is **intentionally schema-loose** — its keys are skill-specific. Validation happens at the consuming skill, not at profile-load time. This keeps profiles authorable by domain experts without requiring framework-internal knowledge of every skill's input shape.

### Folder layout

```
.specorigin/
├── profiles/
│   ├── MANIFEST.md                              # discovery surface; one line per profile
│   ├── industry/
│   │   ├── small-business-saas/
│   │   │   ├── PROFILE.md                       # human-readable rationale + maintenance notes
│   │   │   └── profile.yaml                     # schema-validated structured data
│   │   └── medical-device-iec62304/
│   │       ├── PROFILE.md
│   │       └── profile.yaml
│   └── tech/
│       ├── web-spa-node-ts/
│       │   ├── PROFILE.md
│       │   └── profile.yaml
│       └── embedded-c-misra/
│           ├── PROFILE.md
│           └── profile.yaml
└── schemas/
    └── Profile.schema.yaml                      # the schema
```

Mirrors the `skills/` layout for cognitive consistency. Discovery is via `MANIFEST.md` (the same lightweight pattern skills use — name + one-line description; full bodies loaded only when needed).

### Project pinning

Project-level profile pinning lives in a project config:

```yaml
# .specorigin/config.yaml (per-project; created at project setup time)
profiles:
  industry: small-business-saas       # project-pinned
  tech: web-spa-node-ts               # project-pinned default; can be overridden at run time
```

Run-time override: the meta-orchestrator's PLAN & APPROVE step accepts `--tech-profile <name>` (and, if the user explicitly requests it, `--industry-profile <name>`).

### Skill consumption

Skills consume profiles via two new optional `parameters.*` entries:

```
parameters.industry_profile_path   # path to a profile.yaml under .specorigin/profiles/industry/
parameters.tech_profile_path       # path to a profile.yaml under .specorigin/profiles/tech/
```

Skills read the profile, look up entries under `defaults.<scope>.<this-skill>`, apply them as defaults that user-provided parameters can still override. The "Path discipline" defensive block remains unchanged — profiles are explicit parameters, not silent context discovery.

If a skill's behavior is materially profile-driven (e.g. `dev/coding-standard` choosing language and toolchain), its SKILL.md gains a "Profile sensitivity" subsection documenting which fields it reads.

### Planner integration

Planners read the project config (when present) and inject `parameters.industry_profile_path` + `parameters.tech_profile_path` into every action they emit. The decision *which* profiles to apply is a planner concern, not a skill concern — keeps skills profile-agnostic.

When the project config declares a profile that doesn't exist, or when a needed profile is required but neither pinned nor passed at run time, the planner emits the action with `parameters.industry_profile_path: null` and surfaces a `clarifications_needed[]` entry.

### Conflict resolution

When industry and tech profiles set the same `defaults.<scope>.<skill>.<key>`, the rule is:

1. **Severity precedence** — a `severity: must` principle outranks a `severity: should`.
2. **Industry-over-tech** (default) — at equal severity, industry wins. The industry profile's `precedence.industry_over_tech: false` flips this if explicitly authored that way.
3. **Surface the conflict** — the resolved value is used, but the planner records a `metadata.profile_conflicts[]` entry so reviewers see the divergence.

User-provided `parameters.*` always outrank profile defaults (explicit > implicit).

## Consequences

### Positive

- **Closes the credibility gap** — the framework can produce contextually appropriate output for non-default industries and stacks.
- **Knowledge encapsulation** — domain expertise lives in one profile, consumable by every relevant skill, instead of duplicated inline.
- **Methodology preservation** — skills stay public-domain methodology + structural rules; profile content is the opinionated overlay.
- **Composable** — profiles compose along orthogonal axes; a new industry profile works against any tech profile and vice versa.
- **Public-domain grounded** — profile principles cite mature standards (IEC 62304, MISRA-C, OWASP ASVS, etc.); no proprietary IP enters the framework.

### Negative / risks

- **Authorship cost is high.** A bad profile silently misleads. Without clear maintenance, profiles age out of correctness.
- **Schema-loose `defaults` field** — keys aren't validated centrally; a typo in a profile silently has no effect. Mitigation: skills warn on unrecognized keys in their `defaults` sub-section.
- **Composition complexity** — conflict resolution is a real surface. With many profiles, "which value wins" becomes hard to predict. Mitigation: explicit precedence rule + `metadata.profile_conflicts[]` recording.
- **Delays generalist runs** — a project with no profile pinning and no run-time override gets a clarification rather than silent baseline output. Some users will perceive this as friction. Mitigation: a generic `small-business-saas` + `web-spa-node-ts` pair is shipped by default.
- **Phase risk** — implementing this before measurement validation (Phase 5) means the measurement surface includes profile interactions. Mitigation: the measurement gate runs against an explicit-baseline profile pair that mirrors today's implicit assumptions; comparison stays unchanged.

## Adoption plan (v4)

This ADR's adoption is the v4 deliverable. Phased:

1. **Schema + structure.** Author `Profile.schema.yaml`, the `.specorigin/profiles/` folder layout, `MANIFEST.md`, and `.specorigin/config.yaml` (project config). Update the `MANIFEST.md` discovery rule and ADR-001 cross-reference.
2. **Baseline-pair profiles.** Author `small-business-saas` (industry) + `web-spa-node-ts` (tech) — these capture today's implicit demo-fixture assumptions explicitly. The demo-fixture project pins both.
3. **Skill adaptation (proof-of-concept).** `dev/coding-standard` and `dev/dependency-policy` learn to read `parameters.tech_profile_path` and apply `defaults.dev.coding-standard.*` / `defaults.dev.dependency-policy.*`. SKILL.md gains a "Profile sensitivity" subsection.
4. **Re-baseline.** Run `dev/coding-standard` + `dev/dependency-policy` against the explicit `web-spa-node-ts` profile. Output should equal today's ground truth (validates the explicit profile equals the implicit assumption).
5. **Contrasting profile.** Author `medical-device-iec62304` (industry) + `embedded-c-misra` (tech). Run the two adapted skills against this pair. Output should diverge in expected ways (MISRA-C constraints, no npm allowlist, Coverity over ESLint, etc.).
6. **Planner integration.** `dev/planner` reads project config and injects profile paths. Cross-planner conflict surfacing in `metadata.profile_conflicts[]`.
7. **Decision on broader rollout.** If steps 4–6 validate the pattern, extend profile sensitivity to the rest of the dev/+qa/ skills, then arch/+sec/, then re/+ux/+pm/ in subsequent rounds.

## Out of scope (this ADR)

- **A profile marketplace or registry.** SpecOrigin v4 ships a small set; broader curation is downstream.
- **Auto-detection of profile** from project metadata (e.g. inferring "this is a medical device" from `package.json`). Project pinning is explicit and intentional.
- **Profile inheritance / extension** (e.g. `fintech-us` extends `fintech-eu`). The first round uses flat profiles; inheritance is a future increment if needed.
- **Translating regulatory text to skill behavior in detail.** Profiles encode *which* frameworks apply and *what* principles must hold — they do not encode the framework's full text or generate compliance documentation. That is a downstream specialty.

## Alternatives considered

### A. New scope `domain/`

Treat industry knowledge as a new scope with its own planner and skills (e.g. `domain/regulatory-framing`, `domain/compliance-mapping`). **Rejected**: industry context is configuration, not analysis. Skills that *consume* a profile produce different output; they don't analyze the profile itself.

### B. Inline industry/tech defaults in each SKILL.md

Bake "if industry == medical, then ..." conditionals into each skill. **Rejected**: violates skill methodology-purity (each skill is currently public-domain methodology grounded; conditional branches per industry break that), and 7 × 8 = 56 skills × 5+ industries × 5+ tech stacks is a maintenance disaster.

### C. Single combined profile (no axis split)

One `profile.yaml` per project that covers both industry and tech. **Rejected**: conflates orthogonal concerns; same profile would need to be re-authored for `fintech + web` vs. `fintech + mainframe`, which is the combinatorial explosion this ADR avoids.

### D. Profile as cross-planner consultation pattern (like sec/)

Treat profile application as a consultation event: planner X asks "profile-planner" to render a profile-aware decision. **Rejected**: profiles are declarative configuration, not analytical reasoning. They don't need the round-trip cost of a consultation.

### E. Defer until Phase 6+

Skip profiles until after measurement validation. **Rejected**: measurement validation runs against the demo-fixture today, which has implicit profile defaults. Making them explicit at v4 means the same measurement run characterizes "with profiles on" — and the comparison ground truth equals today's. Deferring would force a measurement re-run later when profiles land.

## References

- [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts — skills as inputs to scopes; this ADR adds profiles as a parallel input class.
- [ISO/IEC 25010](https://www.iso.org/standard/35733.html) — quality-attribute model; underlies arch/quality-attributes; profile defaults narrow which attributes are mandatory per industry.
- [IEC 62304](https://www.iso.org/standard/38421.html) — medical-device software lifecycle; reference for the `medical-device-iec62304` profile.
- [ISO 26262](https://www.iso.org/standard/68383.html) — automotive functional safety; reference for the (deferred) `automotive-iso26262` profile.
- [MISRA-C](https://www.misra.org.uk) — embedded-C coding guidelines; reference for the `embedded-c-misra` profile.
- [PCI DSS](https://www.pcisecuritystandards.org) — payment-industry security; reference for fintech-leaning profiles.
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) — application security verification; tech-profile reference for web stacks.

## Amendment history

- *2026-05-09* — ADR-004 created in Draft status. Promotion to Accepted is gated on the v4 adoption plan completing through step 5 (contrasting profile produces visibly divergent output) without falsifying the assumptions in this ADR.
