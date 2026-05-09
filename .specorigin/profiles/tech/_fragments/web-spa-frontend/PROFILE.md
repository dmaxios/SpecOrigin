# Fragment: `web-spa-frontend` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Web-stack frontend conventions for any project whose user-facing surface is a browser-rendered Single-Page Application. Captures the SPA baseline: build tooling, accessibility floor, browser-target conventions, frontend-test approach. Does not pin a specific frontend framework — React / Vue / Svelte / Solid / Angular are all in scope.

## When included

Two ways this fragment is composed into an effective profile:

- **Project-description-driven composition** (preferred — per [ADR-004](../../../../../docs/decisions/ADR-004-profiles.md) §Project-description-driven-composition): the resolver in [`load-profile.ts`](../../../../scripts/load-profile.ts) maps `project.frontend: spa` to this fragment.
- **Explicit `includes` in a curated umbrella** (e.g. [`tech/web-spa-node-ts`](../../web-spa-node-ts/)) when the umbrella exists for a vetted, named combination.

Do **not** map other `frontend` aspect values to this fragment:
- `server-rendered` (classical JSF, Razor Pages without SPA front, server-side Django templates) — would warrant a separate `web-server-rendered` fragment.
- `mobile-native` (iOS / Android / Flutter / React Native) — warrants its own fragment.
- `embedded` (JTAG console, on-device LCD) — warrants its own fragment.

## What it asserts

- **Framework family**: React / Vue / Svelte / Solid / Angular accepted; assumes one is chosen per project.
- **Build tooling**: Vite preferred for new projects; webpack acceptable for legacy.
- **Accessibility**: WCAG 2.1 AA target; axe-core integration in CI.
- **Browser targets**: evergreen browsers (Chrome / Firefox / Safari / Edge last 2 major versions) by default.
- **Frontend tests**: component tests (Testing Library family) + e2e (Playwright).
- **i18n posture**: i18n hooks present even if a project ships only one locale at v1.

## What it does NOT assert

- **Specific framework choice.** That's a project decision via `parameters.frontend_framework` or in the outer profile.
- **CSS / styling approach.** Many viable options; this fragment is silent.
- **State-management library.** Project-specific.
- **Backend integration protocol.** That belongs to the backend tech profile.

## Maintenance

- Browser-evergreen baseline drifts: review every 12 months as Edge/Safari/Firefox version cadence shifts.
- WCAG version pinning: 2.1 AA today; expected upgrade to 2.2 AA when EAA enforcement matures (~2026 review).
