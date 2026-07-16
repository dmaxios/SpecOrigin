# Profile: `small-business-saas` (industry)

**Kind:** industry
**Version:** 1.0.0
**Owner:** SpecOrigin reference profiles working group
**Valid until:** 2027-05-09 (24-month review cadence per ADR-004)

## When to use

Use this profile for projects with **modest regulatory exposure** and **no industry-specific certification regime**: small-to-medium business operational tools, internal back-office systems, B2B SaaS targeting non-regulated verticals, generic line-of-business applications.

Examples:
- Inventory tracking for a trading company (the demo-fixture's target)
- Internal CRM for a small services firm
- B2B reporting tool for an unregulated supply-chain niche

Do **not** use this profile for:
- Healthcare, pharma, or medical-device software (use `medical-device-iec62304`)
- Payment processing or financial-services core (use `fintech-eu` when authored)
- Automotive ECU or safety-critical control systems (use `automotive-iso26262` when authored)
- Government, defense, or classified-environment work (use `gov-fedramp` when authored)

## Regulatory frame

Modest exposure:

- **GDPR** (where EU data subjects are involved). Articles 25 (data protection by design), 32 (security of processing), 17 (right to erasure) typically applicable. Profile asserts these as `must`-severity principles when EU exposure is confirmed by the project, otherwise `should`.
- **General data-handling hygiene** — encryption-in-transit, encryption-at-rest for sensitive entities, audit logging for mutations, role-based access control. Industry-standard baselines, not regulator-specific mandates.

The profile **does not** assert PCI DSS, HIPAA, SOX, or sector-specific frameworks. A project surface that touches those should pin a more specific industry profile.

## Why this profile defines so few `defaults`

The point of `small-business-saas` is to capture the **lowest-common-denominator industry context** — projects without strong vertical constraints. Most opinionated decisions are technology-driven, not industry-driven, for this segment. The profile is intentionally thin; tech profiles do the heavy lifting.

Where industry context *does* matter (e.g. audit-log retention, data-residency, encryption posture), the profile expresses those as `should`-severity principles that downstream skills can adopt.

## Anti-pattern detection

If the project genuinely belongs in a regulated vertical but pins this profile to avoid the friction of stricter compliance — that's a misuse. Mitigation lives outside the profile mechanism (project-config governance is a downstream concern, not a profile concern).

## Maintenance notes

- The 24-month review cadence is set against GDPR enforcement-pattern evolution (DPA decisions, court rulings) and industry-standard hygiene drift (e.g. TLS version baselines, OWASP Top-10 churn).
- `valid_until` automatically expires the profile; planners surface a clarification when an expired profile is in active use.
- New `defaults` sections may be added in v1.x increments without a major version bump, provided existing fields keep their semantics.
