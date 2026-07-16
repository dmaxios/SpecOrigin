# Profile: `medical-software-de` (industry)

**Kind:** industry
**Version:** 1.0.0
**Owner:** SpecOrigin reference profiles working group
**Valid until:** 2027-05-09 (24-month review cadence per ADR-004)

## Composition

This profile **includes** [`industry/medical-device-iec62304`](../medical-device-iec62304/PROFILE.md) as its baseline. All IEC 62304 + ISO 14971 + FDA 21 CFR 820 + EU MDR principles and defaults are inherited. This profile **adds** the German-specific regulatory layer.

## When to use

Use this profile for medical software projects where **Germany is a primary market** — either:

- **Medical-device software** (MDR-classified) marketed in Germany. Subject to MPDG (Medizinprodukterecht-Durchführungsgesetz, the German MDR-implementation law) in addition to the EU MDR.
- **Hospital information systems and clinical IT** operated by German healthcare providers, even when not classified as medical devices. Subject to § 75c SGB V (IT security obligations for hospitals) and BSI IT-Grundschutz.
- **DiGA (Digital Health Applications)** seeking BfArM listing for German statutory-insurance reimbursement. Subject to DiGA-V process requirements layered on IEC 62304.

## Regulatory frame

Layered on the IEC 62304 baseline:

| Framework                                        | What it adds                                                                                                |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| **MPDG** (Medizinprodukterecht-Durchführungsgesetz) | German implementation of EU MDR; replaces the old MPG since 2021. Notification to BfArM (Federal Institute for Drugs and Medical Devices). |
| **§ 75c SGB V**                                  | IT-security obligations for hospitals from 2022; mandates state-of-the-art IT security per BSI orientation. |
| **BSI IT-Grundschutz**                           | German-government information-security baseline; informs § 75c implementation.                              |
| **KRITIS-V** (where applicable)                  | If the operator qualifies as critical infrastructure (≥ 30,000 inpatient cases/year per 2018 BSI-KritisV), additional incident-reporting + audit-trail obligations. |
| **DiGA-V** (optional, when reimbursement-seeking) | BfArM listing requirements; ISO 13485 + ISO 27001 mandatory; specific data-security + interoperability requirements (e.g. FHIR). |
| **DSGVO + BDSG**                                 | GDPR + German Federal Data Protection Act; layered on top of GDPR with German-specific provisions (e.g. employee data, special-category processing thresholds). |

## What changes vs. the IEC 62304 baseline

This profile asserts (in addition to the IEC 62304 inheritance):

- **MPDG-specific notification + post-market surveillance flow** with BfArM as the regulatory contact.
- **§ 75c SGB V hospital-IT controls** when the customer is a hospital — even when the software itself is not MDR-classified.
- **BSI IT-Grundschutz baseline** as the security floor (IT-Grundschutz-Profil for healthcare scenarios).
- **DiGA-specific requirements** (data minimization, FHIR-based interoperability, transparency reporting) when the project pursues BfArM listing — gated by `parameters.diga_listing_pursued`.
- **German data residency** — strong default to EU regions (often Germany specifically) for personal data; rationale required for any out-of-region processing.
- **Documentation in German** for regulator-facing artifacts (technical file submitted to BfArM); internal documentation may remain English.

## Anti-pattern detection

Pinning this profile signals a German medical software project. Without all of:

- IEC 62304 inheritance applied (this profile's `includes` mechanism handles this automatically),
- A documented intended-use statement with regulatory classification (MDR class IIa/IIb/III; or non-medical-device with hospital-IT classification),
- A risk-management file (ISO 14971) maintained current,
- A traceability spine (re/ ↔ arch/ ↔ dev/ ↔ qa/),
- BfArM contact / Datenschutzbeauftragter (DPO) named in `pm.charter`,

— governance gates should fail.

## Maintenance notes

- 24-month cadence: regulatory text moves slowly, but BfArM guidance + § 75c implementation guidance update more frequently.
- KRITIS thresholds are updated periodically — review when BSI-KritisV is revised.
- DiGA-V process is evolving (transparency reports, post-market study requirements); re-review on each DiGA-V revision.
