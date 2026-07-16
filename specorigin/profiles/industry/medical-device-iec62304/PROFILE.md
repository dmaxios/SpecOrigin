# Profile: `medical-device-iec62304` (industry)

**Kind:** industry
**Version:** 1.0.0
**Owner:** SpecOrigin reference profiles working group
**Valid until:** 2027-05-09 (24-month review cadence per ADR-004)

## When to use

Use this profile for software classified as **medical-device software** under IEC 62304:2006/AMD1:2015, intended for use in clinical workflows, diagnostic devices, monitoring systems, or any system whose failure could harm a patient.

The profile assumes **Class B** software safety classification by default ("non-serious injury"), with optional escalation to **Class C** ("serious injury or death") via `parameters.iec62304_class`. Class A ("no injury") is also supported but most defaults remain at Class B since most clinical-adjacent software is Class B in practice.

## Regulatory frame

This profile asserts a substantial regulatory regime:

- **IEC 62304** (medical-device software lifecycle) — full applicability across `re/`, `arch/`, `dev/`, `qa/`, `pm/`. Class B / C requirements drive traceability, structured-development-process documentation, and verification rigor.
- **ISO 14971** (medical-device risk management) — required for `pm/risk-register` outputs; risks must be traceable to harm scenarios and to device-specific hazard categories.
- **ISO 13485** (medical-device QMS) — process-level expectations on `pm/`.
- **FDA 21 CFR Part 820** (US Quality System Regulation) — applicable for FDA-jurisdictional submissions.
- **MDR (EU 2017/745)** — applicable for EU CE-marked devices.
- **HIPAA** (US) / **GDPR** (EU) — applicable when PHI / personal data is processed; not unique to medical-device software but layered on top.

## What changes vs. `small-business-saas`

| Concern                          | small-business-saas              | medical-device-iec62304                                                                                  |
| -------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Audit-log retention              | should — 1y minimum              | **must** — minimum 5 years post-EOL of device + applicable retention per jurisdiction                    |
| Traceability                     | weak — desirable                 | **must** — every requirement → architecture → code → test artifact, bidirectionally                      |
| Test coverage                    | should — 0.80 unit / 0.60 integ   | **must** — Class B: 100% statement coverage on safety-critical code units; Class C: 100% MC/DC coverage |
| Static analysis                  | optional — eslint/clippy         | **must** — complete tool report on every release; no high-severity findings unmitigated                   |
| Change control                   | informal — PR review             | **must** — formal change control with risk reassessment per change                                       |
| Software item documentation      | optional                         | **must** — every architectural component documented with hazard analysis                                  |
| Use of off-the-shelf software    | freely allowed                   | **must** — SOUP (Software Of Unknown Provenance) inventory + risk analysis per item                      |

## Anti-pattern detection

If a project pins this profile but cannot demonstrate at minimum:
- A documented intended use statement (re/),
- A hazard analysis (sec/, pm/),
- A traceability spine (re/ ↔ arch/ ↔ dev/ ↔ qa/),

— then governance gates should fail. The profile relies on these baseline structures being present; without them, the regulatory framing is decorative.

## Maintenance notes

- 24-month cadence: regulatory text moves slowly, but FDA/MDR guidance documents update more frequently.
- Future increments may add support for **IEC 82304-1** (health software for general purpose) and **IEC 62366-1** (usability engineering) — currently out of scope for this profile.
- A separate `gov-fda-510k-submission` profile is anticipated for projects targeting specific FDA submission pathways; this profile is the device-software-lifecycle baseline, not a submission-pathway profile.
