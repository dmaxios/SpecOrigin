# Profile: `web-spa-node-ts` (tech)

**Kind:** tech
**Version:** 1.0.0
**Owner:** SpecOrigin reference profiles working group
**Valid until:** 2026-11-09 (12-month review cadence per ADR-004; tech moves faster than industry)

## When to use

Use this profile for projects with:

- **Frontend:** Single-page application (SPA) — React, Vue, Svelte, Solid, or similar.
- **Backend:** Node.js (LTS) with TypeScript.
- **Deployment:** Cloud-native (AWS / Azure / GCP / similar) or modern PaaS (Vercel, Netlify, Fly, Railway). Containerized (Docker) and orchestratable (k8s / ECS / Cloud Run).
- **Observability:** Modern stack — structured logs, OpenTelemetry traces, Prometheus / hosted equivalents.

This profile captures the **demo-fixture's implicit assumptions made explicit**. A SpecOrigin run against the demo-fixture using this profile should produce ground-truth-equivalent output (validated in ADR-004 v4 step 4).

## When NOT to use

- **Embedded firmware** (use `embedded-c-misra`).
- **JVM-based stacks** (use `jvm-spring` when authored).
- **.NET stacks** (use `dotnet-aspnet` when authored).
- **Mainframe** (use `mainframe-cobol` when authored).
- **Mobile-native** (use `mobile-cross-platform-flutter` or platform-specific profile when authored).

## Why TypeScript-only on the backend

The backend default is **TypeScript on Node.js** (not also JavaScript, not also Deno/Bun, not multi-language). Reasoning:

- Single language end-to-end keeps the 2-dev-team context-switching cost low (matches the demo-fixture's PRP scale).
- TypeScript's type system catches a meaningful share of audit-critical-write bugs at compile time.
- Bun/Deno are viable but not yet dominant in production audit trails; including them as defaults would dilute opinion.

Projects that want polyglot or non-Node JS runtimes should pin a different profile (e.g. a future `web-spa-bun-ts` or `polyglot-cloud-native`).

## What this profile asserts

- TypeScript with strict ESLint + Prettier.
- npm / pnpm allowlist with exact pinning + license posture (MIT/Apache OK; AGPL/GPL denied).
- Pino structured logs, Prometheus metrics, OpenTelemetry tracing.
- vitest unit/integration; Pact contract tests; Playwright system tests.
- Result-pattern error handling; throw at infrastructure boundaries.
- Cloud deployment with EU-region default (overridable when industry profile mandates differently).

## What this profile leaves to industry

- Audit-retention horizon (industry-driven, not tech-driven).
- Compliance-test coverage (industry-driven).
- Encryption-at-rest for specific entities (industry-driven; tech profile asserts the *capability* but not which entities).

## Maintenance notes

- 12-month cadence reflects npm-ecosystem churn (major dependency releases, security advisories, framework deprecations). Reviews at cadence may revise the allowlisted dependency list.
- Adding new tools (e.g. switching from vitest to a hypothetical successor) requires a major-version bump.
