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
# .specorigin/configs/project.yaml (per-project; created at project setup time)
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

1. **Schema + structure.** Author `Profile.schema.yaml`, the `.specorigin/profiles/` folder layout, `MANIFEST.md`, and the active-pinning section of `.specorigin/configs/project.yaml`. Update the `MANIFEST.md` discovery rule and ADR-001 cross-reference.
2. **Baseline-pair profiles.** Author `small-business-saas` (industry) + `web-spa-node-ts` (tech) — these capture today's implicit demo-fixture assumptions explicitly. The demo-fixture project pins both.
3. **Skill adaptation (proof-of-concept).** `dev/coding-standard` and `dev/dependency-policy` learn to read `parameters.tech_profile_path` and apply `defaults.dev.coding-standard.*` / `defaults.dev.dependency-policy.*`. SKILL.md gains a "Profile sensitivity" subsection.
4. **Re-baseline.** Run `dev/coding-standard` + `dev/dependency-policy` against the explicit `web-spa-node-ts` profile. Output should equal today's ground truth (validates the explicit profile equals the implicit assumption).
5. **Contrasting profile.** Author `medical-device-iec62304` (industry) + `embedded-c-misra` (tech). Run the two adapted skills against this pair. Output should diverge in expected ways (MISRA-C constraints, no npm allowlist, Coverity over ESLint, etc.).
6. **Planner integration.** `dev/planner` reads project config and injects profile paths. Cross-planner conflict surfacing in `metadata.profile_conflicts[]`.
7. **Decision on broader rollout.** If steps 4–6 validate the pattern, extend profile sensitivity to the rest of the dev/+qa/ skills, then arch/+sec/, then re/+ux/+pm/ in subsequent rounds.

## Composition (amended 2026-05-10)

The **first revision** of this ADR (2026-05-09) deferred profile composition. After authoring the first four profiles, copy/paste of cross-cutting defaults (Keycloak, PostgreSQL, web-SPA conventions) across language-rooted tech profiles violated the framework's own DRY discipline. This section records the composition mechanism that resolves it.

### Mechanism: `includes` (composition by reference)

A profile may reference other profiles via a top-level `includes` field. At load time, the referenced profiles are merged into the outer profile to form a single effective profile that consuming skills see.

```yaml
# Illustrative example of a curated umbrella profile that uses includes.
# Deliberately fictional — see §Project-description-driven-composition below for why
# umbrella profiles per language-stack combination are NOT the recommended pattern.
# .specorigin/profiles/tech/corp-customer-platform-stack/profile.yaml
$id: urn:specorigin:profiles:corp-customer-platform-stack:1
kind: tech
name: corp-customer-platform-stack
version: 1.0.0
title: "Corp customer-platform reference stack — vetted, named combination"

includes:
  - tech/_fragments/web-spa-frontend
  - tech/_fragments/jvm-spring-boot
  - tech/_fragments/keycloak-iam
  - tech/_fragments/postgres-relational
  - tech/_fragments/deploy-cloud

# Outer profile only carries combination-specific opinions (e.g. internal
# bill-of-materials version pins, internal-registry mirror config). Everything
# else is inherited from the five fragments above.
defaults:
  dev.dependency-policy:
    internal_mirror: "https://artifactory.corp.example/repo"
```

### Three rationales considered, one chosen

| Option            | Why we considered it                                         | Why we did not pick it                                                                |
| ----------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| **A. Inheritance** (`extends` parent) | Familiar OO mental model.                                    | Diamond problem with multiple parents; resolution chain hard to debug; rigid hierarchy. |
| **B. Multi-pin**  | Maximum orthogonality — `tech: [jvm, web-spa, keycloak, postgres, cloud]`. | Project config explodes (5+ pins); discoverability suffers; conflict surface across siblings is real. |
| **C. Includes** (chosen) | DRY at authorship time, single-pin simplicity at consumption time. Order is well-defined and debuggable. | Schema amendment + small merge helper. Acceptable cost. |

### Profile kinds

The schema's `kind` enum is extended:

| Kind                | Pinnable in project config? | Required fields                       | Notes                                                |
| ------------------- | --------------------------- | ------------------------------------- | ---------------------------------------------------- |
| `industry`          | yes                         | full set (per original schema)        | A regular industry profile (the user's pin point).   |
| `industry-fragment` | **no**                      | relaxed: `name`, `kind`, `version` required; `applies_to`, `valid_until`, `owner` optional | A reusable cross-cutting building block for industry profiles. |
| `tech`              | yes                         | full set                              | A regular tech profile (the user's pin point).       |
| `tech-fragment`     | **no**                      | relaxed (same as industry-fragment)   | A reusable cross-cutting building block for tech profiles. |

Fragments cannot be pinned directly in `.specorigin/configs/project.yaml`. They are reusable content, not user-facing axes. The planner rejects a config that pins a fragment.

### `includes` field shape

```yaml
includes:
  - tech/_fragments/web-spa-frontend          # path relative to .specorigin/profiles/
  - tech/_fragments/keycloak-iam
  - industry/medical-device-iec62304          # a regular profile can also be included
                                              # (an industry profile that extends another via includes)
```

- Each entry is a path to a profile directory (the directory containing `profile.yaml`), relative to `.specorigin/profiles/`.
- Both fragments and regular profiles can be included. The kind of the *outer* profile (the one declaring `includes`) determines pinnability; the kind of *included* profiles is irrelevant for inclusion semantics.
- Order matters — later `includes` win on conflict against earlier ones. Outer profile's explicit fields beat all includes (see merge semantics below).

### Merge semantics

The merge runs **at load time**, recursively. For an outer profile and N included profiles:

| Field                      | Merge rule                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------- |
| `$id`, `kind`, `name`, `version`, `title`, `description` | Outer profile only. Includes do not contribute these.                                  |
| `applies_to`               | Union (deduplicated). Outer profile's entries are appended last, no precedence implication.              |
| `regulatory_context[]`     | Concatenation (deduplicated by `framework + clauses[0]`). Order: includes first (in declaration order), outer last. |
| `principles[]`             | Concatenation. Within the merged list, principles are deduplicated by `id` — outer wins on collision.   |
| `defaults`                 | Recursive deep-merge. Object keys: outer profile + later includes win on collision; arrays append (not replaced) unless a key has a documented "replace-not-merge" semantic in the consuming skill. |
| `precedence`               | Outer profile's value if present; otherwise first include that declares it.                             |
| `valid_until`              | Outer profile's value if present; otherwise the **earliest** value from any include (so an outer profile can't extend its lifetime past its content's validity). |
| `owner`                    | Outer profile's value if present; otherwise concatenated from includes ("X (via fragment Y)").          |
| `references[]`             | Concatenation (deduplicated by `name + url`).                                                           |

**Outer profile's explicit fields always beat included fields.** A consuming skill reading `defaults.dev.coding-standard.languages.java.base_standard` from a merged profile gets:
1. The outer profile's value if explicitly set, else
2. The value from the latest-declared `includes` entry that declares it, else
3. The value from earlier `includes`, else
4. Undefined (skill falls back to its own default).

### Cycle detection + missing-include handling

The loader fails fast if:
- An included path points to a non-existent profile directory.
- An include cycle is detected (A includes B includes A).
- A regular profile is pinned in `.specorigin/configs/project.yaml` but its `kind` is a fragment.

These are loader-level errors, not skill-level ones — they fail the planner before any action runs.

### Resolution order (extended from original ADR §Conflict-resolution)

The original resolution order was:
> explicit `parameters.*` > industry-must > tech-defaults > industry-should > skill-default

With composition, this becomes:

1. Explicit `parameters.*` from the user / orchestrator.
2. Industry profile's `must`-severity principles (applied as constraints, not defaults).
3. **Merged industry profile's `defaults`** (post-include-merge).
4. **Merged tech profile's `defaults`** (post-include-merge).
5. Industry profile's `should`-severity principles (applied as defaults).
6. Skill's own default.

Steps 3 and 4 each see a single effective profile, regardless of how many includes contributed to it. The merge is invisible to the consuming skill — it gets one merged document.

### Authoring guidance

- **Prefer fragments for "5+ profiles will repeat this content."** Below that, accept the duplication.
- **Fragments should be single-concern.** A fragment that mixes Keycloak + PostgreSQL + cloud-deployment is harder to compose than three single-concern fragments. *Deployment-mode fragments are split per-mode: `deploy-onprem` + `deploy-cloud`, not a combined "or" fragment.* This keeps each fragment a single proposition.
- **Fragments live under `_fragments/` subdirectory** of their kind. The leading underscore signals "infrastructure, not user-facing pin point" (echoes `_partials/` conventions in static-site generators).
- **Fragment names match concept**, not implementation. Name a fragment `keycloak-iam`, not `keycloak-25.0`. Version pins live inside the fragment's `defaults`, not its name.

### Project-description-driven composition (added 2026-05-10)

Hand-authoring an umbrella profile per stack combination ("web + JVM + Keycloak + Postgres + cloud" as one file; "web + .NET + Keycloak + Postgres + cloud" as another; etc.) is a **combinatorial trap**. Each new aspect (message broker, cache, monitoring stack) multiplies the umbrella count. Most combinations are never authored, so users either pin a wrong-but-close umbrella or have no profile at all.

The framework therefore supports two composition modes — and **prefers the dynamic mode** for arbitrary stacks:

| Mode                                  | Where composition lives                                | Right for...                                                                 |
| ------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| **A. Curated umbrella profile**       | Hand-authored `profile.yaml` with `includes: [...]`.   | A *named, vetted* combination — e.g. `web-spa-node-ts` for the demo-fixture. |
| **B. Project-description-driven** (preferred for arbitrary stacks) | Project config declares aspects; a resolver maps each aspect to a fragment at planning time. | Most real projects. No combinatorial bloat. |

#### Project description block

Projects opt into dynamic composition by declaring a `project_description:` block in `.specorigin/configs/project.yaml`:

```yaml
profiles:
  industry: medical-software-de    # always pin one industry (or none for generic)
  # tech: <umbrella> is mutually exclusive with the project_description block below.
project_description:
  frontend: spa
  backend_language: java
  backend_framework: spring-boot
  iam: keycloak
  database: postgres
  deployment: [cloud]              # array — multiple values allowed where the aspect is multi-valued
fixture: demo-fixture
```

Validated values per aspect (initial registry; extensible per ADR amendment):

| Aspect              | Valid values (initial)                                                  | Cardinality |
| ------------------- | ----------------------------------------------------------------------- | ----------- |
| `frontend`          | `spa`, `server-rendered`, `mobile-native`, `embedded`, `none`           | single      |
| `backend_language`  | `typescript`, `java`, `kotlin`, `dotnet`, `python`, `go`, `rust`, `c`   | single      |
| `backend_framework` | language-dependent: `spring-boot`/`quarkus` for jvm; `aspnet`/`minimal-apis` for .NET; `fastapi`/`django`/`flask` for python; `fastify`/`nest` for typescript; etc. | single |
| `iam`               | `keycloak`, `okta`, `auth0`, `entra-id`, `cognito`, `none`              | single      |
| `database`          | `postgres`, `mysql`, `mssql`, `oracle`, `mongodb`, `dynamodb`, `none`   | single      |
| `deployment`        | `cloud`, `on-prem` (or both)                                            | multi       |

#### Resolver

A small **aspect → fragment registry** maps each `<aspect, value>` pair to a fragment path. The registry lives in code (`load-profile.ts`), not as authored content — the source of truth for "what fragments exist and how they're invoked" is one place, mechanical.

```
resolver(project) → [
  tech/_fragments/web-spa-frontend,
  tech/_fragments/jvm-spring-boot,
  tech/_fragments/keycloak-iam,
  tech/_fragments/postgres-relational,
  tech/_fragments/deploy-cloud,
]
```

The planner then synthesizes a virtual tech profile equivalent to a hand-authored umbrella that included those fragments. From the consuming-skill side, there's no observable difference between a curated umbrella and a project-description-resolved one — both deliver a merged profile.

#### Mutual exclusion

A project pins **either** an umbrella tech profile (`profiles.tech: <name>`) **or** a `project_description:` block — not both. The validator rejects the conflict so the user makes an explicit choice.

The industry profile is independent — `profiles.industry` is set in either case.

#### When to add a curated umbrella

Add a curated umbrella when:
- The combination is named and stable (e.g. an internal "platform" reference stack).
- The combination is exercised by a fixture/template/measurement and pinning a single name is more ergonomic than enumerating aspects.
- The combination has been *vetted* — i.e. someone has run a SpecOrigin pipeline against it and confirmed the fragments compose without conflict.

Otherwise, prefer the `project:` block. Authoring an umbrella for "this is one customer's specific stack" is exactly the bloat this section exists to prevent.

#### When to extend the resolver registry

Adding a new aspect (e.g. `message_broker: kafka | rabbitmq`) requires:
1. A new line in the resolver registry mapping the aspect's valid values to fragment paths.
2. New fragments at the mapped paths (`tech/_fragments/kafka`, `tech/_fragments/rabbitmq`).
3. An ADR amendment entry recording the registry extension.

Adding a new value to an existing aspect (e.g. `database: cassandra`) requires only steps 1 and 2.

## Out of scope (this ADR)

- **A profile marketplace or registry.** SpecOrigin v4 ships a small set; broader curation is downstream.
- **Auto-detection of profile** from project metadata (e.g. inferring "this is a medical device" from `package.json`). Project pinning is explicit and intentional.
- **Multi-pin model (option B above) for project config.** Composition is via `includes` inside a profile, not via multiple profile pins per axis. If a project's complexity exceeds what one industry profile + one tech profile (each composed from fragments) can express, that signals the project should be split or a hybrid profile authored.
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
- *2026-05-10* — **Composition section added.** Promoted profile composition from "out of scope" to in-scope. Introduced the `includes` mechanism, fragment kinds (`industry-fragment`, `tech-fragment`), merge semantics, and updated resolution order. Triggered by the v4 wave-2 authoring round: copy/paste of Keycloak/PostgreSQL/web-SPA defaults across three language-rooted tech profiles violated DRY. The composition mechanism resolves this without breaking the original ADR's "one industry profile + one tech profile per project" rule — composition happens inside profiles, not at the project-pin level.
- *2026-05-10* — **Project-description-driven composition added** as the preferred mode for arbitrary stacks. Triggered partway through the v4 wave-2 authoring round when the umbrella tech profiles (`web-jvm-keycloak`, `web-dotnet-keycloak`, `web-python-keycloak`) were recognized as combinatorial artifacts with no authored content beyond their language slice + a fixed `includes` list. The resolver-driven approach replaces them: project config declares orthogonal aspects, a resolver registry maps each aspect to a fragment, the planner composes the effective profile at planning time. Curated umbrella profiles remain allowed for vetted, named combinations. *Deployment-mode fragments split per-mode (`deploy-onprem`, `deploy-cloud`) per single-concern fragment principle.*
- *2026-05-10* — **Per-project config consolidation.** The two per-project files — `.specorigin/config.yaml` (active pinning) and `.specorigin/configs/project.yaml` (identity + path layout) — were merged into a single `.specorigin/configs/project.yaml`. As part of the merge, the dynamic-composition input block was renamed `project:` → `project_description:` to free the `project:` slot for project identity (`name`, `description`, `working_name`). Schema $id (`urn:specorigin:schemas:ProjectConfig:1`) preserved; the schema was extended in place to cover the merged file. Triggered by recognizing that two semantically per-project files in adjacent locations were a structural smell, and that the `project:` key collision (identity vs. composition input) needed disambiguation before the second use case ships.
