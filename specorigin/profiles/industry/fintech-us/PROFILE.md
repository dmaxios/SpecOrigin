# Profile: `fintech-us` (industry)

**Kind:** industry
**Version:** 1.0.0
**Owner:** SpecOrigin reference profiles working group
**Valid until:** 2027-05-09 (24-month review cadence per ADR-004)

## When to use

Use this profile for **US financial-services software** — banking, payments, broker-dealer, insurance, fintech B2C/B2B platforms operating under US regulation. Multiple federal + state regulators apply; this profile asserts the convergent baseline.

For EU financial software, use `fintech-eu` instead. For projects spanning both jurisdictions, a cross-jurisdiction hybrid (`fintech-us-eu`) is anticipated but not yet authored.

## Regulatory frame

| Framework                                          | What it adds                                                                                              |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **SOX (Sarbanes-Oxley Act, 2002)**                 | Internal control over financial reporting (Section 404). Section 302 CEO/CFO certifications. Audit-trail rigor. |
| **GLBA (Gramm-Leach-Bliley Act)**                  | Privacy notices, safeguards rule, opt-out for nonpublic personal information.                              |
| **PCI DSS** (where card data is in scope)           | Payment card data security standard; current version 4.0+.                                                 |
| **FFIEC IT Handbook**                              | Federal Financial Institutions Examination Council; cross-agency examination guidance.                     |
| **FINRA** (where broker-dealer)                    | Broker-dealer specific recordkeeping (Rule 4511), supervisory procedures.                                  |
| **SEC Rule 17a-4** (where broker-dealer)           | Recordkeeping format (write-once-read-many or audit-trail equivalent for regulatory records).              |
| **NIST SP 800-53 / NIST CSF**                       | Federal-baseline security controls; widely adopted in private sector for FFIEC alignment.                  |
| **State-level breach-notification laws**           | All 50 states + DC + territories; varying SLAs (typically 30-90 days); harmonized by IAPP-tracked summary.  |
| **CCPA / CPRA (California Consumer Privacy)**       | Most consumer-protective US privacy law; applies to projects with California-resident customers above thresholds. |
| **NYDFS Cybersecurity Regulation (23 NYCRR 500)**  | Applies to financial entities operating in New York; broader than other state regimes.                     |
| **OCC / FRB / FDIC supervision**                   | Federal banking regulators; supervisory expectations on third-party risk + cloud + AI.                     |

## What this profile asserts

- **SOX-grade audit trails** for any system whose data feeds financial reporting: append-only, time-synced, retained ≥ 7 years.
- **GLBA Safeguards Rule** as the privacy + security baseline; layered with state-specific regimes.
- **PCI DSS 4.0+ scope analysis** when card data is in flight or at rest; segmentation enforced to limit scope creep.
- **FFIEC IT examination readiness** as the cross-cutting governance check; align with the IT Handbook booklets relevant to the project (e.g. Operations, Information Security, Outsourcing).
- **State breach-notification compliance** baked into the incident-response plan; convergent floor of ≤ 30 days for personal-information breaches.
- **NIST SP 800-53 (Moderate baseline)** as the security-control reference; align gaps to specific FFIEC examination expectations.
- **NYDFS scope gating** when New York operations exist; profile-level escalation of authentication, access-control, and 72h-incident-reporting requirements.

## What this profile does NOT assert

- **Specific federal supervisor** (OCC vs. FRB vs. FDIC vs. CFPB) — depends on the entity's charter; project decision.
- **Specific state-portfolio** — assert state breach-notification + CCPA/CPRA in scope where applicable; specific other state regimes (NY-DFS, NJ, etc.) gated by parameters.
- **HIPAA** — out of scope; that's healthcare, not finance. (A health-fintech crossover would compose with a hypothetical `health-us` profile or use `medical-software-us`.)

## Anti-pattern detection

Pinning this profile signals a US financial-services project. Without:

- SOX-class audit-trail design where data feeds financial reporting,
- GLBA notice + safeguards documented,
- PCI DSS scope decision recorded (in-scope or out-of-scope with rationale),
- State breach-notification SLAs + named contact,
- NIST 800-53 mapping where infosec is examined,

— governance gates should fail.

## Maintenance notes

- 24-month cadence; US regulatory landscape changes through agency rulemaking + state legislatures faster than the EU.
- PCI DSS major-version churn (4.0 active; future versions reviewed as published).
- State privacy law proliferation (5+ states active, more pending) will drive scope updates.
