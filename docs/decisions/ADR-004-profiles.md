# ADR-004: Profiles for Industry + Technology + Delivery Customization

- **Status:** Draft
- **Date:** 2026-05-11 *(consolidated re-draft; original draft 2026-05-09; see Amendment history)*
- **Deciders:** Project author (SpecOrigin)
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts, §Design-Principles-Reference

## Context

SpecOrigin's seven scopes (re/, arch/, sec/, dev/, qa/, ux/, pm/) and 60+ skills produce **methodology-grounded** output (BABOK, IREB CPRE-FL, iSAQB CPSA-F, ISTQB CTFL, IPMA ICB 4.0, STRIDE, ISO/IEC 25010, etc.). The methodology is intentionally domain- and technology-agnostic — that is the framework's strength.

But the **defaults** the skills choose when methodology underspecifies are not neutral. They are biased toward a generic web/cloud/TypeScript baseline. Concrete evidence from the demo-fixture's ground truth:

- `dev/coding-standard/standard.json` — TypeScript-only; ESLint + Prettier; severity overrides written for an audit-critical web service.
- `dev/dependency-policy/policy.json` — npm allowlist; license posture against MIT/Apache acceptable, AGPL/GPL denied.
- `dev/observability-design/design.json` — Pino + Prometheus + OpenTelemetry; cloud-native dashboards.
- `qa/test-strategy/strategy.json` — vitest + testcontainers + Pact + Playwright; fluent in web-stack.
- `dev/error-handling-policy/policy.json` — `Result<T,E>` for business outcomes; throw for infra; retry at integration boundary.

These defaults are wrong for:

- **Embedded medical** (IEC 62304 / FDA 510(k)) — C/C++ with MISRA-C; static analysis (Coverity, Polyspace); no vitest, no Prometheus.
- **Mainframe finance** (PCI DSS) — COBOL/Java/SQL; rigid change control; ZAP/Fortify scans; structured-mainframe deployment cadence.
- **Automotive ECU** (ISO 26262) — C with AUTOSAR; deterministic real-time; Vector tooling; no GitHub PRs in the loop.
- **Government / classified** — air-gapped CI; no cloud dependencies; FIPS-140 cryptography; FedRAMP boundary.

A run against these contexts using SpecOrigin's defaults would silently produce inappropriate output that *passes governance* (because governance is structural, not domain-aware). That is a credibility gap.

Beyond industry and technology, **delivery methodology** (classical/agile/hybrid) shapes the artifact templates and cadences that pm/+dev/+qa/ skills emit — PRINCE2-style PID vs. lean vision charter, WBS+Gantt+CPM vs. roadmap+sprint plan, Highlight Report+EVM vs. sprint review+burndown. Hardcoding one delivery style would alienate the other community of practice.

This ADR introduces **profiles** as the framework's customization surface for closing all three gaps, without coupling profile knowledge into individual skills.

## Decision

**Profiles are first-class, schema-validated configuration artifacts that customize skill behavior for a specific industrial sector, implementation technology, or project-management delivery cadence.** Profiles do **not** introduce a new scope. They feed into existing skills as additional `parameters.*` inputs.

### Four orthogonal axes

| Axis      | Concern                                                          | Examples                                                                                              |
| --------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Industry  | Domain regulation, compliance frameworks, terminology            | `small-business-saas`, `medical-software-de`, `fintech-eu`, `fintech-us`, `energy-software-de`, `medical-device-iec62304` |
| Technology| Implementation stack, language, deployment model                 | `web-spa-node-ts`, `embedded-c-misra`; or aspect-driven via `project_description`                     |
| Delivery  | Project-management methodology / artifact-template overlay       | `classical`, `agile`, `hybrid` *(plus custom profiles composing these)*                               |
| **Audience** *(added 2026-05-11)* | Team size, role coverage, artifact verbosity, integration expectations | `solo`, `small-team`, `mid-team` |

A run **may** apply zero or one of each. The axes are deliberately **separate files** — a finance app can be web *or* embedded; a medical device can be C++ firmware *or* cloud-hosted; an agile team can run on either stack; a solo developer can ship a fintech-EU compliant product just like a mid-size team.

### Pinning semantics

| Axis      | Default pinning                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Industry  | **Project-pinned.** Industry context rarely changes within a project.                                    |
| Technology| **Project-pinned (umbrella) or project-pinned (project-description aspects).** Per-run override allowed for tech evaluation rounds. |
| Delivery  | **Project-pinned.** Defaults silently to `hybrid` when unpinned (the most honest default for projects that mix iterative and milestone-bound work). |
| Audience  | **Project-pinned.** Defaults silently to `small-team` when unpinned (the most common default for software projects this framework targets). |

When a needed industry or tech profile is **absent** for a run, the resolver emits a `clarifications_needed[]` entry surfacing the missing-profile question to the user. A run never proceeds silently when a profile is structurally expected (delivery + audience are the two exceptions — both have safe defaults).

### Audience profile values

The audience axis takes three canonical values; teams can add custom profiles composing these as needed (same pattern as delivery).

| Value | Team size | What it adjusts |
| --- | --- | --- |
| `solo` | 1 person | Ultra-lean artifacts. Skips: RACI matrix (one person trivially R for everything), formal stakeholder map (self + customer at most), multi-reviewer code review, formal status reports. Inline informal decisions; minimal risk register. Integration defaults: git/GitHub only; no PM tool wiring. |
| `small-team` *(default)* | 2–10 people | Pragmatic SDLC artifacts. Stakeholder map is small (5-10 stakeholders typical); RACI exists but compact; single-reviewer code review acceptable; lightweight governance (one approver per gate). Integration defaults: GitHub or GitLab + Linear/Notion; optional Slack hooks. |
| `mid-team` | 10–50 people | Full SDLC artifacts. Distinct roles (PM, architect, lead dev, QA lead, sec, designer); RACI with explicit role coverage; 2+ reviewers on code; formal governance with sign-offs; explicit decision-log discipline. Integration defaults: Jira + Confluence + Slack + code review platform of choice. |

Teams larger than 50 are out of scope — at that scale, additional structure (program management, portfolio management, etc.) is needed that the current framework does not model. A future `enterprise` audience profile may be authored if demand emerges.

### Scope applicability

Not every scope consumes every axis:

| Scope    | Industry profile                                              | Tech profile                                                | Delivery profile                                          | Audience profile |
| -------- | ------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------- | ----------------------------- |
| `re/`    | yes — regulatory framing, terminology, BUC actors             | no — implementation-agnostic                                | no — extraction is style-agnostic                          | partly — artifact verbosity   |
| `arch/`  | yes — fitness severity, residency constraints, ADR templates  | yes — component patterns, integration topology defaults     | no — architecture is style-agnostic                        | partly — ADR rigor, diagram density |
| `sec/`   | yes — applicable compliance frameworks, threat-model emphasis | yes — SAST/SCA tool selection, secret-scan config           | no — security posture is style-agnostic                    | partly — review formality     |
| `dev/`   | yes — coding-standard severity overrides, error-handling rigor | yes — language, formatter, linter, dependency ecosystem    | **yes — PRP shape, task granularity, test-strategy sequencing** | **yes — code-review-policy, branch protection, CODEOWNERS density** |
| `qa/`    | yes — regulatory test-coverage requirements                   | yes — test framework choice, environment topology           | **yes — test-plan shape, entry/exit framing**             | partly — formality of test plan |
| `ux/`    | yes — accessibility/regulatory baseline (e.g. EAA, WCAG)      | yes — interaction patterns per device class                 | no — UX work is style-agnostic                             | partly — research-plan size    |
| `pm/`    | yes — regulatory milestones, sign-off authorities             | partly — observable-conventions choice                      | **yes — charter, schedule, status-report, governance-check, planner cadence** | **yes — RACI presence + size, stakeholder-map size, governance approver count** |

Per-skill applicability is declared in each profile (`applies_to: [<scope>.<skill>...]`).

## Schema

A single schema [`Profile.schema.yaml`](../../specorigin/schemas/Profile.schema.yaml) validates all profile kinds with a tagged-union shape:

```yaml
$id: urn:specorigin:profiles:<name>:<version>
kind: industry | tech | delivery | industry-fragment | tech-fragment | delivery-fragment
name: <kebab-case-id>
version: <semver>
title: <human-readable>
description: <prose>

# Required for kind=delivery; optional/ignored on other kinds:
delivery_style: classical | agile | hybrid

includes:                # composition; see §Composition below
  - <axis>/<name>        # or <axis>/_fragments/<name>

applies_to:
  - <scope>              # broad applicability
  - <scope>.<skill>      # narrow applicability

regulatory_context:      # populated for kind=industry; empty for others
  - <framework name + clause refs>

principles:              # the profile's load-bearing convictions
  - id: P-<NNN>          # or P-<XXX>-<NNN> for fragment principles
    statement: <prose>
    binds_to: [<scope>.<skill>...]
    severity: must | should | informational

defaults:                # opinionated overrides per skill
  <scope>.<skill>:
    <key>: <value>       # skill-specific shape; schema does not constrain content here

precedence:              # used when industry + tech profiles conflict on the same key
  industry_over_tech: true | false   # default true

valid_until: <YYYY-MM-DD>   # forces periodic review

owner: <person or team>     # maintenance responsibility
```

The `defaults` section is **intentionally schema-loose** — its keys are skill-specific. Validation happens at the consuming skill, not at profile-load time. This keeps profiles authorable by domain experts without requiring framework-internal knowledge of every skill's input shape.

### Profile kinds

| Kind                  | Pinnable in project config? | Required fields                                                  | Notes                                                                          |
| --------------------- | --------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `industry`            | yes                         | `$id, kind, name, version, title, applies_to`                    | A regular industry profile (the user's pin point).                             |
| `tech`                | yes                         | `$id, kind, name, version, title, applies_to`                    | A regular tech profile (umbrella).                                             |
| `delivery`            | yes                         | `$id, kind, name, version, title, applies_to, delivery_style`    | A regular delivery profile. `delivery_style` is what the resolver propagates.  |
| `industry-fragment`   | **no**                      | `$id, kind, name, version` only                                  | Reusable building block for industry profiles. Composed via `includes`.        |
| `tech-fragment`       | **no**                      | same as industry-fragment                                        | Reusable building block for tech profiles.                                     |
| `delivery-fragment`   | **no**                      | same as industry-fragment                                        | Reusable building block for delivery profiles. *(Reserved; not yet authored.)*  |

Fragments cannot be pinned directly in `specorigin/configs/project.yaml` — they are reusable content, not user-facing axes. The loader rejects a config that pins a fragment.

## Folder layout

```
specorigin/
├── profiles/
│   ├── MANIFEST.md                              # discovery surface; one line per profile
│   ├── industry/
│   │   ├── small-business-saas/
│   │   │   ├── PROFILE.md                       # human-readable rationale + maintenance notes
│   │   │   └── profile.yaml                     # schema-validated structured data
│   │   ├── medical-device-iec62304/
│   │   ├── medical-software-de/
│   │   ├── energy-software-de/
│   │   ├── fintech-eu/
│   │   └── fintech-us/
│   ├── tech/
│   │   ├── web-spa-node-ts/
│   │   ├── embedded-c-misra/
│   │   └── _fragments/
│   │       ├── web-spa-frontend/
│   │       ├── jvm-spring-boot/
│   │       ├── dotnet-aspnet/
│   │       ├── python-fastapi/
│   │       ├── keycloak-iam/
│   │       ├── postgres-relational/
│   │       ├── deploy-cloud/
│   │       └── deploy-onprem/
│   └── delivery/
│       ├── classical/
│       ├── agile/
│       └── hybrid/
└── schemas/
    └── Profile.schema.yaml                      # the schema
```

Mirrors the `skills/` layout for cognitive consistency. Discovery is via `MANIFEST.md` (the same lightweight pattern skills use — name + one-line description; full bodies loaded only when needed).

## Project pinning

Project-level profile pinning lives in [`specorigin/configs/project.yaml`](../../specorigin/configs/project.yaml):

```yaml
# Example for SpecOrigin itself:
profiles:
  industry: small-business-saas            # always pin one industry
  tech: web-spa-node-ts                    # OR pin tech umbrella ...
  delivery: hybrid                         # delivery profile (default if unset: hybrid silently)

# Mutually exclusive with profiles.tech (above):
# project_description:                     # ... OR declare aspects for dynamic composition
#   frontend: spa
#   backend_language: java
#   backend_framework: spring-boot
#   iam: keycloak
#   database: postgres
#   deployment: [cloud]
```

The resolver ([`specorigin/scripts/resolve-project-profiles.ts`](../../specorigin/scripts/resolve-project-profiles.ts)) reads project config at run-start, validates against `ProjectConfig.schema.yaml`, performs all `includes`-merge and project-description-driven composition, and writes a single merged "effective" profile per axis to `<run-context-dir>/`. The meta-orchestrator threads the resulting paths into every scope-planner consultation.

Run-time override: the meta-orchestrator's PLAN & APPROVE step accepts per-axis overrides for ad-hoc evaluation rounds (e.g. `--tech-profile <name>`); explicit user parameters always outrank project-config pins.

## Skill consumption

Skills consume profiles via three optional `parameters.*` entries:

```
parameters.industry_profile_path   # path to a merged industry-profile-effective.json
parameters.tech_profile_path       # path to a merged tech-profile-effective.json
parameters.delivery_profile_path   # path to a merged delivery-profile-effective.json (may be null when unpinned)
parameters.delivery_style          # resolved value: classical | agile | hybrid
```

Skills read the relevant profile, look up entries under `defaults.<scope>.<this-skill>`, and apply them as defaults that user-provided parameters can still override. The "Path discipline" defensive block remains unchanged — profiles are explicit parameters, not silent context discovery.

If a skill's behavior is materially profile-driven (e.g. `dev/coding-standard` choosing language and toolchain, `pm/charter` choosing PID vs. lean template), its SKILL.md gains a "Profile sensitivity" or "Delivery-style sensitivity" subsection documenting which fields/values it reads.

## Planner integration

Planners read the resolved profile paths from the resolution summary and inject `parameters.industry_profile_path` + `parameters.tech_profile_path` + (where relevant) `parameters.delivery_style` into every action they emit. The decision *which* profiles to apply is a planner concern, not a skill concern — keeps skills profile-agnostic.

For the delivery axis, the planner also handles **action-sequence + cadence** decisions per `delivery_style` (e.g. classical bootstraps `pm/status-report` once + recurring at stage gates; agile bootstraps + recurring per sprint). Skills handle the per-style *emit shape* of each artifact. See each planner's §Delivery-style cadence overlay and each style-aware SKILL.md's §Delivery-style sensitivity.

When a needed profile is absent, the planner emits the action with the corresponding parameter `null` and surfaces a `clarifications_needed[]` entry.

## Composition

A profile may compose smaller pieces via a top-level `includes` field. At load time, the included profiles/fragments are merged into the outer profile to form a single effective profile that consuming skills see. The framework supports three composition modes:

### Mode A — Curated umbrella profile

A hand-authored regular profile with `includes: [...]`. Right for *named, vetted* combinations exercised by fixtures/templates/measurement:

```yaml
# specorigin/profiles/tech/web-spa-node-ts/profile.yaml
$id: urn:specorigin:profiles:web-spa-node-ts:1
kind: tech
name: web-spa-node-ts
version: 1.0.0
title: "Web SPA + Node/TypeScript backend; cloud-native"

includes:
  - tech/_fragments/web-spa-frontend
  - tech/_fragments/postgres-relational
  - tech/_fragments/deploy-cloud

defaults:
  dev.dependency-policy:
    npm_allowlist: ["@anthropic-ai/sdk", "ajv", ...]
```

Add a curated umbrella when the combination is named, vetted, and pinned by a single ergonomic name (`profiles.tech: web-spa-node-ts`).

### Mode B — Project-description-driven (preferred for arbitrary tech stacks)

Hand-authoring an umbrella profile per stack combination ("web + JVM + Keycloak + Postgres + cloud" as one file; "web + .NET + Keycloak + Postgres + cloud" as another; etc.) is a **combinatorial trap**. Each new aspect (message broker, cache, monitoring stack) multiplies the umbrella count.

Projects opt into dynamic composition by declaring a `project_description:` block in `specorigin/configs/project.yaml`:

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
  deployment: [cloud]              # array — multiple values allowed
fixture: demo-fixture
```

A small **aspect → fragment registry** (in [`load-profile.ts`](../../specorigin/scripts/load-profile.ts) `ASPECT_REGISTRY`) maps each `<aspect, value>` pair to a fragment path. The resolver synthesizes a virtual tech profile equivalent to a hand-authored umbrella that included those fragments. From the consuming-skill side, there's no observable difference between a curated umbrella and a project-description-resolved one.

Validated values per aspect (initial registry; extensible per ADR amendment):

| Aspect              | Valid values                                                                              | Cardinality |
| ------------------- | ----------------------------------------------------------------------------------------- | ----------- |
| `frontend`          | `spa`, `server-rendered`, `mobile-native`, `embedded`, `none`                             | single      |
| `backend_language`  | `typescript`, `java`, `kotlin`, `dotnet`, `python`, `go`, `rust`, `c`                     | single      |
| `backend_framework` | language-dependent (e.g. `spring-boot`/`quarkus` for jvm; `fastapi` for python; etc.)     | single      |
| `iam`               | `keycloak`, `okta`, `auth0`, `entra-id`, `cognito`, `none`                                | single      |
| `database`          | `postgres`, `mysql`, `mssql`, `oracle`, `mongodb`, `dynamodb`, `none`                     | single      |
| `deployment`        | `cloud`, `on-prem` (or both)                                                              | multi       |

Project-description and `profiles.tech` are **mutually exclusive** — pin one or the other.

### Mode C — Fragments within other profiles

Both industry and delivery profiles can also `include` smaller building blocks (`industry-fragment`, `delivery-fragment`). The mechanism is identical to mode A; only the conventional location differs (`<axis>/_fragments/<name>`).

Example: `industry/medical-software-de` includes `industry/medical-device-iec62304` as a base to inherit IEC 62304 principles; the German-specific profile adds MPDG + § 75c SGB V + BSI IT-Grundschutz on top.

### Merge semantics

The merge runs **at load time**, recursively. For an outer profile and N included profiles:

| Field                                                    | Merge rule                                                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `$id`, `kind`, `name`, `version`, `title`, `description` | Outer profile only. Includes do not contribute these.                                                   |
| `delivery_style` *(kind=delivery only)*                  | Outer profile wins; custom delivery profiles can override their base's value.                            |
| `applies_to`                                             | Union (deduplicated). Outer profile's entries appended last; no precedence implication.                  |
| `regulatory_context[]`                                   | Concatenation (deduplicated by `framework + clauses[0]`). Order: includes first, outer last.            |
| `principles[]`                                           | Concatenation. Deduplicated by `id` — outer wins on collision.                                          |
| `defaults`                                               | Recursive deep-merge. Object keys: outer + later includes win on collision; arrays append unless documented otherwise. |
| `precedence`                                             | Outer profile's value if present; otherwise first include that declares it.                             |
| `valid_until`                                            | Outer profile's value if present; otherwise the **earliest** value from any include.                    |
| `owner`                                                  | Outer profile's value if present; otherwise concatenated from includes (`"X (via fragment Y)"`).        |
| `references[]`                                           | Concatenation (deduplicated by `name + url`).                                                           |

**Outer profile's explicit fields always beat included fields.** A consuming skill reading `defaults.dev.coding-standard.languages.java.base_standard` from a merged profile gets:
1. The outer profile's value if explicitly set, else
2. The value from the latest-declared `includes` entry that declares it, else
3. The value from earlier `includes`, else
4. Undefined (skill falls back to its own default).

### Cycle detection + missing-include handling

The loader fails fast if:
- An included path points to a non-existent profile directory.
- An include cycle is detected (A includes B includes A).
- A regular profile is pinned in `specorigin/configs/project.yaml` but its `kind` is a fragment.
- A `kind: delivery` profile lacks the required `delivery_style` field.

These are loader-level errors, not skill-level ones — they fail the planner before any action runs.

### Authoring guidance

- **Prefer fragments for "5+ profiles will repeat this content."** Below that, accept the duplication.
- **Fragments should be single-concern.** A fragment that mixes Keycloak + PostgreSQL + cloud-deployment is harder to compose than three single-concern fragments. *Deployment-mode fragments are split per-mode: `deploy-onprem` + `deploy-cloud`, not a combined "or" fragment.*
- **Fragments live under `_fragments/` subdirectory** of their kind. The leading underscore signals "infrastructure, not user-facing pin point" (echoes `_partials/` conventions in static-site generators).
- **Fragment names match concept**, not implementation. Name `keycloak-iam`, not `keycloak-25.0`. Version pins live inside the fragment's `defaults`, not its name.
- **Principle ids use fragment-prefixed form (`P-XXX-NNN`)** within fragments to avoid collision when merged into outer profiles (e.g. `P-WSPA-001` for web-spa-frontend principles).

### When to add a curated umbrella vs. project-description

Add a curated umbrella when:
- The combination is named and stable (e.g. an internal "platform" reference stack).
- The combination is exercised by a fixture/template/measurement and pinning a single name is more ergonomic than enumerating aspects.
- The combination has been *vetted* — i.e. someone has run a SpecOrigin pipeline against it and confirmed the fragments compose without conflict.

Otherwise, prefer the `project_description:` block. Authoring an umbrella for "this is one customer's specific stack" is exactly the bloat the project-description mechanism exists to prevent.

### When to extend the resolver registry

Adding a new aspect (e.g. `message_broker: kafka | rabbitmq`) requires:
1. A new line in the `ASPECT_REGISTRY` mapping the aspect's valid values to fragment paths.
2. New fragments at the mapped paths (`tech/_fragments/kafka`, `tech/_fragments/rabbitmq`).
3. An ADR amendment entry recording the registry extension.

Adding a new value to an existing aspect (e.g. `database: cassandra`) requires only steps 1 and 2.

## Conflict resolution

When two profiles set the same `defaults.<scope>.<skill>.<key>`, the resolution order is:

1. Explicit `parameters.*` from the user / orchestrator (always outranks profile defaults).
2. Industry profile's `must`-severity principles (applied as constraints, not defaults).
3. **Merged industry profile's `defaults`** (post-include-merge).
4. **Merged tech profile's `defaults`** (post-include-merge).
5. **Merged delivery profile's `defaults`** (post-include-merge — when a delivery profile is pinned).
6. Industry profile's `should`-severity principles (applied as defaults).
7. Skill's own default.

Steps 3–5 each see a single effective profile, regardless of how many includes contributed to it. The merge is invisible to the consuming skill — it gets one merged document per axis.

For ties at the same severity within steps 3–4, **industry wins by default** (`precedence.industry_over_tech: true`). A tech profile that should outrank industry for tech-specific keys sets `precedence.industry_over_tech: false` explicitly.

The delivery axis (step 5) does not generally conflict with industry/tech — its `defaults` target style-specific keys (PRINCE2 template references, EVM metric inclusion, sprint cadence) that the other axes don't set. When a conflict does occur, the resolved value is used and the planner records a `metadata.profile_conflicts[]` entry so reviewers see the divergence.

## Consequences

### Positive

- **Closes the credibility gap** — the framework can produce contextually appropriate output for non-default industries, stacks, and delivery cadences.
- **Knowledge encapsulation** — domain expertise lives in one profile, consumable by every relevant skill, instead of duplicated inline.
- **Methodology preservation** — skills stay public-domain methodology + structural rules; profile content is the opinionated overlay. IPMA / IREB / iSAQB / ISTQB / UXQB remain primary per scope regardless of delivery profile.
- **Composable** — profiles compose along orthogonal axes; a new industry profile works against any tech profile and any delivery profile, and vice versa.
- **Public-domain grounded** — profile principles cite mature standards (IEC 62304, MISRA-C, OWASP ASVS, PRINCE2, Scrum Guide, IPMA ICB, etc.); no proprietary IP enters the framework.

### Negative / risks

- **Authorship cost is high.** A bad profile silently misleads. Without clear maintenance, profiles age out of correctness.
- **Schema-loose `defaults` field** — keys aren't validated centrally; a typo in a profile silently has no effect. Mitigation: skills warn on unrecognized keys in their `defaults` sub-section.
- **Composition complexity** — conflict resolution is a real surface. With many profiles, "which value wins" becomes hard to predict. Mitigation: explicit precedence rule + `metadata.profile_conflicts[]` recording.
- **Three axes is one more than the original ADR.** Each axis adds a pinning decision the user must make (or accept the default for). Mitigation: delivery defaults silently to `hybrid`; industry + tech default to clarifications-on-missing rather than silent baseline.
- **Phase risk** — implementing this before measurement validation (Phase 5) means the measurement surface includes profile interactions. Mitigation: the measurement gate runs against an explicit-baseline profile triple (`small-business-saas` + `web-spa-node-ts` + `hybrid`) that mirrors today's implicit assumptions; comparison stays unchanged.

## Adoption plan

This ADR's adoption is the v4 deliverable. Status reflects implementation as of 2026-05-11:

1. **✓ Schema + structure.** `Profile.schema.yaml`, the `specorigin/profiles/` folder layout, `MANIFEST.md`, `specorigin/configs/project.yaml`, and `ProjectConfig.schema.yaml` are authored and CI-validated.
2. **✓ Baseline-pair profiles.** `small-business-saas` (industry) + `web-spa-node-ts` (tech) capture the demo-fixture's implicit defaults explicitly.
3. **✓ Skill adaptation (proof-of-concept).** `dev/coding-standard` and `dev/dependency-policy` read `parameters.tech_profile_path` and apply `defaults.dev.coding-standard.*` / `defaults.dev.dependency-policy.*`.
4. **○ Re-baseline.** *Deferred — runs in Phase 1 measurement.* Output should equal today's ground truth when `web-spa-node-ts` is pinned, validating the explicit-equals-implicit invariant.
5. **○ Contrasting profile run.** *Deferred — runs in Phase 1 measurement.* `medical-device-iec62304` + `embedded-c-misra` should produce visibly divergent output.
6. **✓ Planner integration.** Each scope planner reads project config and threads profile paths through. Delivery axis integration added Phase 3.
7. **○ Broader skill rollout.** *Partially complete — `dev/coding-standard`, `dev/dependency-policy` profile-sensitive; `pm/charter`, `pm/schedule`, `pm/status-report`, `pm/governance-check`, `dev/refine-prp`, `dev/decompose-tasks`, `dev/test-strategy`, `qa/test-plan` are delivery-style-sensitive. Remaining `dev/+qa/` skills extend in later waves.*

Promotion from Draft → Accepted is gated on completing steps 4 and 5 (Phase 1 measurement).

## Out of scope

- **A profile marketplace or registry.** SpecOrigin v4 ships a small set; broader curation is downstream.
- **Auto-detection of profile** from project metadata (e.g. inferring "this is a medical device" from `package.json`). Project pinning is explicit and intentional.
- **Multi-pin model for project config.** Composition is via `includes` inside a profile (or the project-description block for tech), not via multiple profile pins per axis. If a project's complexity exceeds what one industry + one tech + one delivery profile (each composed from fragments) can express, that signals the project should be split or a hybrid profile authored.
- **Translating regulatory text to skill behavior in detail.** Profiles encode *which* frameworks apply and *what* principles must hold — they do not encode the framework's full text or generate compliance documentation. That is a downstream specialty.

## Alternatives considered

### A. New scope `domain/`

Treat industry knowledge as a new scope with its own planner and skills. **Rejected**: industry context is configuration, not analysis. Skills that *consume* a profile produce different output; they don't analyze the profile itself.

### B. Inline industry/tech/delivery defaults in each SKILL.md

Bake "if industry == medical, then ..." conditionals into each skill. **Rejected**: violates skill methodology-purity (each skill is currently public-domain methodology grounded; conditional branches per axis break that), and 60 skills × 5+ industries × 5+ tech stacks × 3 delivery styles is a combinatorial maintenance disaster.

### C. Single combined profile (no axis split)

One `profile.yaml` per project that covers industry + tech + delivery. **Rejected**: conflates orthogonal concerns; same profile would need to be re-authored for every combination, which is the combinatorial explosion this ADR avoids.

### D. Profile as cross-planner consultation pattern (like sec/)

Treat profile application as a consultation event: planner X asks "profile-planner" to render a profile-aware decision. **Rejected**: profiles are declarative configuration, not analytical reasoning. They don't need the round-trip cost of a consultation.

### E. Defer until Phase 6+

Skip profiles until after measurement validation. **Rejected**: measurement validation runs against the demo-fixture today, which has implicit profile defaults. Making them explicit at v4 means the same measurement run characterizes "with profiles on" — and the comparison ground truth equals today's. Deferring would force a measurement re-run later when profiles land.

### F. Delivery as a project-config string only (no profile axis)

The Phase 1+2 implementation used a `delivery_style: classical | agile | hybrid` string in project.yaml without a profile axis. **Rejected at Phase 3**: forced custom delivery profiles (e.g. `safe-pi-quarterly`, `scrum-team-of-5`) to live elsewhere; broke the pattern that industry/tech follow. The Phase 3 promotion to a third profile axis unifies the customization surface while preserving the silent-hybrid default for projects that don't need customization.

## References

- [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts — skills as inputs to scopes; this ADR adds profiles as a parallel input class.
- [ISO/IEC 25010](https://www.iso.org/standard/35733.html) — quality-attribute model.
- [IEC 62304](https://www.iso.org/standard/38421.html) — medical-device software lifecycle.
- [ISO 26262](https://www.iso.org/standard/68383.html) — automotive functional safety.
- [MISRA-C](https://www.misra.org.uk) — embedded-C coding guidelines.
- [PCI DSS](https://www.pcisecuritystandards.org) — payment-industry security.
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) — application security verification.
- [IPMA ICB 4.0](https://www.ipma.world/individuals/standard/) — Individual Competence Baseline; primary methodology body for pm/.
- [PRINCE2](https://www.axelos.com/certifications/propath/prince2-project-management) — classical delivery overlay reference.
- [Scrum Guide](https://scrumguides.org/) — agile delivery overlay reference.

## Amendment history

- *2026-05-09* — ADR-004 created in Draft status. Two profile axes (industry + tech), single composition mode (curated umbrella). Promotion to Accepted gated on the v4 adoption plan completing through step 5.
- *2026-05-10* — **Composition section added.** Introduced the `includes` mechanism, fragment kinds (`industry-fragment`, `tech-fragment`), merge semantics, updated resolution order. Triggered by the v4 wave-2 authoring round: copy/paste of Keycloak/PostgreSQL/web-SPA defaults across three language-rooted tech profiles violated DRY. Composition happens inside profiles, not at the project-pin level.
- *2026-05-10* — **Project-description-driven composition added** as the preferred mode for arbitrary stacks. Triggered partway through wave-2 when the umbrella tech profiles per language-stack were recognized as combinatorial artifacts. The resolver-driven approach replaces them: project config declares orthogonal aspects, a resolver registry maps each aspect to a fragment, the planner composes the effective profile at planning time. Curated umbrella profiles remain allowed for vetted, named combinations. Deployment-mode fragments split per-mode (`deploy-onprem`, `deploy-cloud`).
- *2026-05-10* — **Per-project config consolidation.** The two per-project files — `specorigin/config.yaml` (active pinning) and `specorigin/configs/project.yaml` (identity + path layout) — were merged into a single `specorigin/configs/project.yaml`. The dynamic-composition input block was renamed `project:` → `project_description:` to free the `project:` slot for project identity. Schema `$id` (`urn:specorigin:schemas:ProjectConfig:1`) preserved.
- *2026-05-10* — **Delivery axis introduced** as a project-config string `delivery_style: classical | agile | hybrid`. pm/+dev/+qa/ skills + their planners became style-aware (per-style emit shape + per-style cadence overlay).
- *2026-05-11* — **Delivery axis promoted to a third profile axis (Phase 3).** Added `kind: delivery | delivery-fragment` to `Profile.schema.yaml`, `profiles.delivery: <name>` to `ProjectConfig.schema.yaml`, and three baseline profiles (`delivery/classical`, `delivery/agile`, `delivery/hybrid`). The resolver derives `delivery_style` from the pinned delivery profile's required `delivery_style` field. Two pinning modes (profile-pin + simpler string shortcut) initially coexisted; the string shortcut was retired on the same day per the §7.2 assessment recommendation. Custom delivery profiles can now compose on top of baselines via `includes` (e.g. a future `safe-pi-quarterly` could include `delivery/agile`).
- *2026-05-11* — **ADR-004 consolidated re-draft.** Same content reorganized into a single coherent narrative — §Composition unified (was three "amended" sections), 3 axes treated symmetrically, current state reflected throughout. No semantic changes; editorial cleanup per assessment recommendation §6.3. Amendment history preserved.
- *2026-05-11* — **Audience axis added (4th orthogonal axis).** Driven by [`docs/concept.md`](../concept.md) author confirmation that the framework's audience range is solo developer → small/medium teams, and that audience-specific adaptation should follow the existing profile pattern. Three canonical values: `solo`, `small-team` (default), `mid-team`. Adjusts: artifact verbosity, role coverage, governance formality, integration defaults. Affects: pm/ + dev/ primarily, with partial impact across all other scopes. Resolver wiring (`audience-profile-effective.json` emission, `cache_boundaries.tier_1` addition, `profiles.audience: <name>` in project.yaml) is a separate adoption step tracked in [`docs/concept.md`](../concept.md#next-actions); profile content authored alongside this ADR amendment.
- *2026-07-25* — **Promptware aspects registered (ADR-012 D5).** `ASPECT_REGISTRY` extended with four declarable aspects — `agent_runtime` (claude-code | mcp | generic | none), `agent_composition` (single | multi | none), `retrieval` (vector | hybrid | none), `eval_runner` (promptfoo | inspect | none) — plus their `ProjectConfig.schema.yaml` enums, six authored tech fragments (`agentic-tool-use`, `runtime-claude-code`, `runtime-mcp`, `agentic-multi-agent`, `agentic-rag-retrieval`, `eval-harness-promptfoo`), one curated umbrella (`tech/agentic-claude-code`), and one industry fragment (`industry/_fragments/ai-governance`, orthogonal to sector). Promptware is carried on the tech axis as a target *material*, not as a scope — see [ADR-012](ADR-012-promptware-as-tech-profile-domain.md) D1/D2. Two mechanism notes: `agent_runtime: generic` resolves the runtime-neutral baseline directly while the two runtime fragments include it transitively (first fragment→fragment `includes` in the tech axis); and `DECLARABLE_ASPECTS` is now exported from the resolver so the applicability contract (`requires_aspects:`, ADR-012 D3) validates against the same vocabulary composition uses, rather than a parallel list that could drift.
