# SpecOrigin profiles manifest

Profiles are the framework's customization surface for industry-specific (regulatory, terminology), technology-specific (language, framework, deployment), and delivery-specific (classical/agile/hybrid project-management cadence) defaults. Per [ADR-004](../../docs/decisions/ADR-004-profiles.md), they are configuration artifacts consumed by skills via `parameters.industry_profile_path`, `parameters.tech_profile_path`, and `parameters.delivery_profile_path`.

**Authority:** [ADR-004 §Decision](../../docs/decisions/ADR-004-profiles.md). The manifest is the lightweight discovery surface; per-profile content lives in each profile's directory (PROFILE.md + profile.yaml).

**Update protocol** — same as the skills manifest: hand-edited, CI-linted against the actual `specorigin/profiles/` tree. Adding a profile or fragment requires a manifest line in the same change.

## Two composition modes

Per [ADR-004 §Composition](../../docs/decisions/ADR-004-profiles.md#composition-amended-2026-05-10):

- **A. Curated umbrella profiles** — a single hand-authored profile pinned in `specorigin/config.yaml` as `profiles.tech: <name>`. Right for *named, vetted* combinations (e.g. demo-fixture).
- **B. Project-description-driven composition** — project config declares orthogonal aspects under `project:`; the resolver in [`specorigin/scripts/load-profile.ts`](../scripts/load-profile.ts) maps each aspect to a fragment at planning time. **Preferred for arbitrary stacks.**

Industry profiles are always single-pin (`profiles.industry: <name>`); composition on the industry side is via the `includes` mechanism (e.g. `medical-software-de` includes `medical-device-iec62304`).

## Industry profiles

| Profile                            | Description                                                                                                                              | Status |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `industry/small-business-saas`     | Generic small-business SaaS baseline. Modest GDPR exposure, no specialized regulatory regime.                                              | v4     |
| `industry/medical-device-iec62304` | Medical-device software per IEC 62304 + FDA 510(k) submission baseline. Class B/C software, audit-grade traceability, MISRA-aware code.   | v4     |
| `industry/medical-software-de`     | German medical software — MPDG + § 75c SGB V + BSI IT-Grundschutz + DiGA-V (optional) + DSGVO/BDSG. Includes `medical-device-iec62304` as base. | v4     |
| `industry/energy-software-de`      | German energy sector — § 11 EnWG + BNetzA IT-Sicherheitskatalog + KRITIS-V + NIS2UmsuCG + ISO 27001/27019 + TR-03109.                     | v4     |
| `industry/fintech-eu`              | EU financial services — DORA + MiFID II + PSD2/PSD3 + EBA ICT + eIDAS + AMLD + GDPR + BaFin BAIT/VAIT/KAIT.                              | v4     |
| `industry/fintech-us`              | US financial services — SOX + GLBA + PCI DSS + FFIEC + NIST 800-53/CSF + state breach-notification + NYDFS + CCPA/CPRA.                  | v4     |

## Technology profiles (curated umbrellas)

| Profile                       | Description                                                                                                | Status |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- | ------ |
| `tech/web-spa-node-ts`        | Web SPA + Node/TypeScript backend; cloud-native; standard observability stack. Demo-fixture's pinned stack. | v4     |
| `tech/embedded-c-misra`       | Embedded firmware in C with MISRA-C 2012 compliance; deterministic timing; no dynamic allocation.           | v4     |
| `tech/agentic-claude-code`    | Promptware on Claude Code: multi-agent topology, promptfoo evals. The vetted promptware baseline (ADR-012 D5). | v5     |

For arbitrary backend-language combinations, prefer the project-description block in `specorigin/config.yaml` over authoring a new umbrella profile (see ADR-004 §Project-description-driven-composition).

## Delivery profiles (v4 Phase 3)

Customization surface for project-management delivery cadence (classical / agile / hybrid). Pin via `profiles.delivery: <name>` in `specorigin/configs/project.yaml`. The resolver derives `delivery_style` from the pinned delivery profile's required `delivery_style` field; style-aware planners and skills consume the same value as `parameters.delivery_style`. When `profiles.delivery` is unset, the resolver silently defaults `delivery_style` to `hybrid` and emits no `delivery-profile-effective.json` — recommended only for projects that don't need delivery-style customization.

| Profile                | Description                                                                                                | Status |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- | ------ |
| `delivery/classical`   | Stage-gate, baseline-locked, EVM-reported. PRINCE2 / PMBOK 6 / IEEE 829 supplementary template references. IPMA ICB 4.0 stays primary. | v4     |
| `delivery/agile`       | Sprint-cadenced, DoD-gated, velocity-tracked. Scrum / SAFe / Disciplined Agile / PRINCE2 Agile supplementary template references. IPMA ICB 4.0 stays primary. | v4     |
| `delivery/hybrid`      | Phase milestones with sprint-cadence detail inside. PRINCE2 Agile / PMBOK 7 / Disciplined Agile supplementary template references. Default delivery profile. IPMA ICB 4.0 stays primary. | v4     |

Custom delivery profiles compose on top of these baselines via the `includes` mechanism (e.g. `safe-pi-quarterly` could include `delivery/agile` and add SAFe-specific PI conventions).

## Technology fragments

Single-concern building blocks composed via `includes` (in curated umbrellas) or via the resolver (in project-description-driven composition). Not directly pinnable in project config.

### Infrastructure fragments

| Fragment                                | Concern                                                                       | Status |
| --------------------------------------- | ----------------------------------------------------------------------------- | ------ |
| `tech/_fragments/web-spa-frontend`      | SPA frontend conventions: Vite, WCAG 2.1 AA, evergreen browsers, Testing Library + Playwright. | v4     |
| `tech/_fragments/keycloak-iam`          | Keycloak IAM: OIDC + SAML, realm-modelled roles, client-credentials S2S, structured event-log. | v4     |
| `tech/_fragments/postgres-relational`   | PostgreSQL 16+ as primary RDBMS: forward-only migrations, TLS+SCRAM-SHA-256, WAL+PITR backups. | v4     |
| `tech/_fragments/deploy-onprem`         | On-premise deployment: no managed-cloud deps, air-gapped capable, signed-artifact distribution, full version pinning. | v4     |
| `tech/_fragments/deploy-cloud`          | Cloud-native deployment: managed orchestrator, vendor-neutral capabilities, OTel observability, IaC contract.   | v4     |

### Language fragments

| Fragment                              | Concern                                                                         | Status |
| ------------------------------------- | ------------------------------------------------------------------------------- | ------ |
| `tech/_fragments/jvm-spring-boot`     | JVM (Java 21 LTS / Kotlin 2.0+) with Spring Boot. Maven/Gradle. JUnit 5 + AssertJ + Mockito + testcontainers. | v4     |
| `tech/_fragments/dotnet-aspnet`       | .NET 8 LTS with ASP.NET Core. xUnit + FluentAssertions + Moq + Testcontainers.NET. NuGet central package management. | v4     |
| `tech/_fragments/python-fastapi`      | Python 3.12+ with FastAPI + Pydantic v2. Ruff (formatter+linter). pytest + httpx + testcontainers-python. uv/Poetry. | v4     |

### Promptware fragments (v5, ADR-012)

Composed via the `agent_runtime` / `agent_composition` / `retrieval` / `eval_runner` aspects. Promptware is a target *material* on the tech axis, not a scope — see [ADR-012](../../docs/decisions/ADR-012-promptware-as-tech-profile-domain.md) D1.

| Fragment                                | Concern                                                                       | Status |
| --------------------------------------- | ----------------------------------------------------------------------------- | ------ |
| `tech/_fragments/agentic-tool-use`      | Runtime-neutral agentic baseline: tool contracts, least-authority grants, context budgeting, inverted trust boundary, correctness-as-distribution. Resolved by `agent_runtime: generic`; included transitively by both runtime fragments. | v5     |
| `tech/_fragments/runtime-claude-code`   | Claude Code harness: SKILL.md packaging, explicit tool declaration, hooks for determinism, subagent isolation, MCP attachment. | v5     |
| `tech/_fragments/runtime-mcp`           | MCP server surface: schema-first tools, the tool/prompt/resource split, boundary-enforced authorization, descriptions as attack surface. | v5     |
| `tech/_fragments/agentic-multi-agent`   | Multi-agent composition: static composition, delegation depth cap, isolated delegates, independent verification, monotonic authority. | v5     |
| `tech/_fragments/agentic-rag-retrieval` | Retrieval-augmented context: citation + groundedness, untrusted retrieved content, recorded chunking/embedding choices, index freshness, split retrieval/generation evaluation. | v5     |
| `tech/_fragments/eval-harness-promptfoo`| Promptfoo eval runner: suite layout, assertion vocabulary, deterministic-before-judge ordering, threshold + sample declaration, labelled adversarial slice. | v5     |
| `tech/_fragments/eval-harness-inspect`  | Inspect eval runner. Registered in `ASPECT_REGISTRY`; **not yet authored** (resolver fails with a clear message rather than an unknown-value error). | planned |

## Resolver registry

The aspect → fragment mapping for project-description-driven composition lives in [`specorigin/scripts/load-profile.ts`](../scripts/load-profile.ts) (see `ASPECT_REGISTRY`). Adding a new aspect or value requires:

1. New entry in `ASPECT_REGISTRY` mapping the aspect+value to a fragment path.
2. Authored fragment at the mapped path.
3. ADR-004 amendment entry recording the registry extension.

Currently registered aspects: `frontend`, `backend_language` × `backend_framework` (composite), `iam`, `database`, `deployment`. See `ProjectConfig.schema.yaml` for valid values.

## Status values

- `v4 (planned)` — directory + PROFILE.md authored; profile.yaml in flight.
- `v4` — fully authored; schema-validated; load-profile test passes.
- `v4.N (extended)` — additional defaults added in a later increment.
- `superseded by <ref>` — replaced by a newer profile.

## Authoring guidance

Per ADR-004 §Authoring-guidance:

- **Prefer fragments for "5+ profiles will repeat this content."** Below that, accept the duplication.
- **Fragments should be single-concern.** Deployment-mode fragments are split per-mode (`deploy-onprem`, `deploy-cloud`), not combined.
- **Fragment names match concept**, not implementation. Name `keycloak-iam`, not `keycloak-25.0`.
- **Curated umbrella profiles** are reserved for vetted, named combinations (templates, demo fixtures). Arbitrary user combinations should use project-description composition.
