# Profile: `fintech-eu` (industry)

**Kind:** industry
**Version:** 1.0.0
**Owner:** SpecOrigin reference profiles working group
**Valid until:** 2027-05-09 (24-month review cadence per ADR-004)

## When to use

Use this profile for **EU financial-services software** — banking, payments, insurance, capital markets, fintech B2C/B2B platforms operating in the EU. Includes German-specific BaFin layer (BAIT, VAIT, KAIT) and EU regulatory baseline (DORA, MiFID II, PSD2/PSD3).

This profile is **EU-rooted with German specifics**. For non-DE EU jurisdictions (e.g. Ireland, Netherlands), the EU baseline still applies; substitute the supervisor-specific guidance from the local NCA (national competent authority).

For US financial software, use `fintech-us` instead. For projects spanning both jurisdictions, use a future `fintech-us-eu` hybrid profile (not yet authored — the cross-jurisdiction overlay is non-trivial).

## Regulatory frame

| Framework                                  | What it adds                                                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| **DORA (Digital Operational Resilience Act, EU 2022/2554)** | Mandatory from 2025-01. ICT risk management, ICT incident reporting, digital operational resilience testing, ICT third-party risk. Applies to virtually all financial entities. |
| **MiFID II (2014/65/EU)**                  | Investment services regulation; algorithmic-trading + best-execution requirements where applicable.   |
| **PSD2 + PSD3** (Directive (EU) 2015/2366; PSD3 in transition) | Strong customer authentication, secure communication, open-banking access. Applies to payment services. |
| **GDPR + national data protection laws**    | Personal-data baseline; layered with sector-specific provisions (e.g. BDSG in Germany).                |
| **BaFin BAIT / VAIT / KAIT**               | German banking / insurance / capital-management IT-supervision guidance. ICT-risk + governance specifics. |
| **EBA Guidelines on ICT and security risk management** | EU-wide bank IT-risk guidance; aligns with DORA in many areas.                                       |
| **eIDAS (910/2014, eIDAS 2.0 in transition)** | Electronic identification, trust services, qualified signatures.                                     |
| **AMLD (5th + 6th Anti-Money Laundering Directives)** | KYC, CDD, suspicious-transaction reporting; EU baseline + national implementations.                  |

## What this profile asserts

- **DORA framework** as the cross-cutting backbone: ICT risk register, incident reporting (within tight SLAs), third-party register, digital-operational-resilience testing, ICT contractual register.
- **Strong customer authentication** (PSD2 SCA) on payment flows where applicable.
- **Audit retention** of 5-10 years depending on regulatory class (BaFin / MiFID II / AMLD divergences); this profile's default is 7 years (the most common floor) with project-level escalation when MiFID II / AMLD specifies otherwise.
- **Segregation of duties** baked into authorization model (deal-maker vs. approver vs. operator).
- **Data residency** EU-rooted; out-of-EU processing requires explicit DPIA + Article-44+ transfer mechanism + sectoral compatibility check.
- **AML/KYC** as a first-class concern in arch + sec scopes (regardless of whether the project is the primary KYC system or just touches identity/payment flows).

## What this profile does NOT assert

- **Specific banking-license type** (full bank, payment institution, e-money institution, BaFin authorization-class) — project-level decision.
- **Specific market venue / clearing-house** integrations — implementation specifics.
- **PCI DSS** — only when card data is in scope (covered by parameters.pci_scope or by composing with a future PCI-specific tech-fragment).

## Anti-pattern detection

Pinning this profile signals an EU financial-services project. Without:

- DORA-compliant ICT risk register in pm.risk-register,
- ICT incident-reporting plan + designated reporter (BaFin / national NCA contact),
- Audit retention of at least 7 years,
- AML / KYC flow documented in arch (where transactional),
- DPO designated,

— governance gates should fail.

## Maintenance notes

- 24-month cadence: financial regulation moves slowly relative to tech, faster than medical. DORA implementation experience will drive a 2026 review pass.
- PSD3 is in transition; profile updates when adopted.
- eIDAS 2.0 (digital identity wallet) in rollout; profile updates with EUDI Wallet uptake.
