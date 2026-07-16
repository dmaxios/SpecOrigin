# Profile: `energy-software-de` (industry)

**Kind:** industry
**Version:** 1.0.0
**Owner:** SpecOrigin reference profiles working group
**Valid until:** 2027-05-09 (24-month review cadence per ADR-004)

## When to use

Use this profile for software serving the **German energy sector** — operators of electricity / gas networks, energy generation, distribution-grid operators, energy-trading platforms, smart-meter gateways, and adjacent solutions. Subject to a dense German + EU regulatory frame:

- **§ 11 EnWG (Energiewirtschaftsgesetz)** + IT-Sicherheitskatalog of the Bundesnetzagentur (BNetzA) — for network operators.
- **KRITIS-V** — energy is one of the seven sectors classified as critical infrastructure.
- **NIS2 Directive (EU 2022/2555)** — implemented in Germany as NIS2UmsuCG (NIS2-Umsetzungs- und Cybersicherheitsstärkungsgesetz, 2024+).
- **ISO 27001 + ISO/IEC 27019** — information security management systems; energy-utility-specific extensions (27019).
- **EnWG, EEG, GEG, BImSchG** — domain laws (electricity, renewable, building energy, immission protection).
- **BDSG + DSGVO** — for personal data within the energy operator (customer-facing apps, smart-meter data → personal data classification under EU 2019/944).

## Regulatory frame

| Framework                       | What it adds                                                                                                |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **§ 11 EnWG + BNetzA IT-Sicherheitskatalog** | IT-security baseline for network operators. ISO 27001 certification mandatory for the operator's IT infrastructure relevant to grid operation. |
| **KRITIS-V**                    | Reporting + audit obligations for entities exceeding sector thresholds (e.g. ≥ 3,700 MWh/year electricity for KRITIS classification). |
| **NIS2UmsuCG**                  | German NIS2 implementation: extends scope vs. NIS1 + introduces personal-liability for management for non-compliance. |
| **ISO/IEC 27019**               | ISMS controls specific to energy utility process control systems (SCADA, EMS, DMS).                          |
| **TR-03109** (BSI Smart Metering) | Smart-meter gateway technical guidelines (when the project touches metering data).                           |
| **EU NIS2 Directive (2022/2555)**| Baseline-EU mandate; layered with NIS2UmsuCG.                                                              |
| **EU AI Act** (where applicable) | Energy forecasting / dispatch with AI elements: depending on classification, additional governance.        |

## What this profile asserts

- ISO 27001 + ISO/IEC 27019 ISMS as the security baseline (KRITIS-driven).
- BNetzA IT-Sicherheitskatalog conformance for grid-operator software.
- 24h incident-reporting to BSI for KRITIS-classified events; severe events to BNetzA where regulatory-affecting.
- Strong segregation between IT (office, customer-facing) and OT (process control, SCADA) network zones.
- Data-residency: EU regions; Germany preferred; out-of-region processing requires explicit DPIA + EnWG-compatibility assessment.
- Personal-data handling (smart-meter, customer portals) under DSGVO + BDSG; smart-meter data classified per EU Directive 2019/944.

## What this profile does NOT assert

- Specific OT-stack technology (vendor-specific SCADA / EMS systems) — that's tech-profile territory.
- Specific market-coupling integration (entso-e, JAO, etc.) — implementation specifics, not v4-profile.
- Building-energy-act (GEG) defaults — overlaps but distinct; if the project's primary regulatory regime is GEG, pin a different profile.

## Anti-pattern detection

Pinning this profile signals a German energy-sector project. Without:

- ISMS evidence (ISO 27001 + 27019 certification scope or accepted-equivalent),
- KRITIS classification clarified (or explicit non-classification with rationale),
- IT/OT segmentation in arch/component-design,
- Incident-reporting plan in pm.risk-register,
- BNetzA / BSI contact in pm.charter (where KRITIS),

— governance gates should fail.

## Maintenance notes

- 24-month cadence: KRITIS thresholds + BNetzA IT-Sicherheitskatalog updates align roughly to this cadence.
- NIS2UmsuCG implementation is recent (2024+); reviews should track BSI implementation guidance.
- TR-03109 versions evolve with metering rollout phases.
