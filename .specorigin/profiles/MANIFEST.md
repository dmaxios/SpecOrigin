# SpecOrigin profiles manifest

Profiles are the framework's customization surface for industry-specific (regulatory, terminology) and technology-specific (language, framework, deployment) defaults. Per [ADR-004](../../docs/decisions/ADR-004-profiles.md), they are configuration artifacts consumed by skills via `parameters.industry_profile_path` and `parameters.tech_profile_path`.

**Authority:** [ADR-004 §Decision](../../docs/decisions/ADR-004-profiles.md). The manifest is the lightweight discovery surface; per-profile content lives in each profile's directory (PROFILE.md + profile.yaml).

**Update protocol** — same as the skills manifest: hand-edited, CI-linted against the actual `.specorigin/profiles/` tree. Adding a profile requires a manifest line in the same change.

## Industry profiles

| Profile                          | Description                                                                                       | Status |
| -------------------------------- | ------------------------------------------------------------------------------------------------- | ------ |
| `industry/small-business-saas`   | Generic small-business SaaS baseline. Modest GDPR exposure, no specialized regulatory regime.      | v4     |
| `industry/medical-device-iec62304` | Medical-device software per IEC 62304 + FDA 510(k) submission baseline. Class B/C software, audit-grade traceability, MISRA-aware code. | v4     |

## Technology profiles

| Profile                       | Description                                                                                       | Status |
| ----------------------------- | ------------------------------------------------------------------------------------------------- | ------ |
| `tech/web-spa-node-ts`        | Web SPA frontend + Node/TypeScript backend; cloud-native deployment; standard observability stack. | v4     |
| `tech/embedded-c-misra`       | Embedded firmware in C with MISRA-C 2012 compliance; deterministic timing; no dynamic allocation.  | v4     |

## Status values

- `v4 (planned)` — directory and PROFILE.md authored; profile.yaml in flight.
- `v4` — fully authored; consumed by ≥ 1 adapted skill.
- `v4.N (extended)` — additional defaults sections added in a later increment.
- `superseded by <ref>` — replaced by a newer profile.
