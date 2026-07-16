# `sec/` scope methodology

## OWASP-centered aggregate — Top 10 + ASVS as baseline anchors

The `sec/` scope uses an **OWASP-centered aggregate** of canonical security references. Two OWASP bodies are promoted as **baseline anchors** (2026-05-11):

- **OWASP Top 10** — the de facto industry baseline for web-application vulnerability classes. Skill citations use OWASP Top 10 item IDs (e.g. `A03:2021 — Injection`) where applicable to keep the audit trail machine-checkable.
- **OWASP ASVS** (Application Security Verification Standard) — verification levels (L1/L2/L3) that map to risk tiers. ASVS levels are the default `severity` filter in `sec/governance-check`.

Application security as a discipline does not have a single Foundation-Level body in the IREB / iSAQB / ISTQB sense — its public-domain foundations are distributed across:

- **OWASP** — the most coherent open public-domain reference family (ASVS, SAMM, SCVS, Top 10, Code Review Guide, Cheat Sheets). The two baselines above sit within it.
- **NIST SP 800-series** — US-government-issued but freely distributed standards on security and privacy controls.
- **Threat-modeling methods** — STRIDE (primary for threat-model), with PASTA, LINDDUN, DREAD as alternates.
- **Compliance frameworks** — GDPR, HIPAA, PCI-DSS, SOC2, ISO/IEC 27001/27002, each with their own published controls.

### Why aggregate, not single

- **Distributed authority.** Threat modeling has its own canon (Microsoft STRIDE, derivatives); compliance has framework-specific controls; verification has OWASP ASVS; dependency security has OWASP SCVS + NVD/CVE. No single body covers all of these.
- **OWASP is a federation, not a foundation cert.** The OWASP family is the most coherent open security reference, but it's a project family with its own internal structure — closer to a constellation than a Foundation Level syllabus.
- **NIST is paywall-free but US-origin.** NIST SP 800-series is openly distributed and globally cited; it's the natural standards-baseline supplementary across sec/ skills, especially for compliance-check.

The aggregate approach is honest given the field's structure.

## For skill authors — how to cite

The sec/ scope uses an OWASP-centered aggregate approach (no single Foundation-Level body). When authoring or updating a SKILL.md under `sec/`, the Methodology block follows this convention:

```md
**Methodology** — primary references: <primary references for this skill>.
Full catalog: `docs/methodology/sec-scope.md` (sec/ uses an OWASP-centered aggregate-citation approach).
```

Pick the closest matching primary references from the §Per-skill mapping table below. STRIDE is the primary for threat-model; OWASP ASVS + NIST SP 800-53 for policy-check; tool-wrapper pattern + OWASP/NIST/CWE for the wrappers; framework-specific texts (GDPR, HIPAA, PCI-DSS, SOC2, ISO 27001) for compliance-check. When a new sec/ skill is authored, cite the most direct bodies for its domain.

## For auditors — provenance chain

The per-skill mapping table below records each sec/ skill's primary references. The supplementary reference catalog further down documents the OWASP family, NIST family, threat-modeling methods, compliance frameworks, and vulnerability/weakness catalogs the framework draws on, plus the cross-scope cross-references.

### Per-skill mapping

| Skill | Primary references | Supplementary references |
| ----- | ------------------ | ------------------------- |
| `sec/threat-model` | STRIDE methodology (Microsoft) + **OWASP Top 10** (current edition; vulnerability-class anchor) | PASTA (Process for Attack Simulation and Threat Analysis); LINDDUN (privacy-focused); DREAD (deprecated by Microsoft but still referenced); MITRE ATT&CK (tactics/techniques catalog) |
| `sec/policy-check` | **OWASP ASVS** (Application Security Verification Standard; baseline anchor) + NIST SP 800-53 (Security and Privacy Controls) | OWASP SAMM (Software Assurance Maturity Model) for maturity framing |
| `sec/compliance-check` | GDPR articles; HIPAA Security Rule (45 CFR §164.302–§164.318); PCI-DSS v4.0; SOC2 Trust Services Criteria; ISO/IEC 27001:2022 Annex A | ISO/IEC 27002 controls catalog; NIST SP 800-53 cross-mapping; ENISA guidelines for EU-specific compliance interpretation |
| `sec/secret-scan` | Tool wrapper (gitleaks default; trufflehog, detect-secrets alternates) | OWASP Cheat Sheet on credentials; CWE-798 (Use of Hard-coded Credentials); CWE-259 (Hard-coded Password) |
| `sec/sast-wrapper` | Tool wrapper (Semgrep default; CodeQL, Bandit, Brakeman, ESLint-security alternates) | OWASP Top 10; CWE Top 25; SARIF (Static Analysis Results Interchange Format) for cross-tool normalization |
| `sec/sca-wrapper` | Tool wrapper (Trivy default; Snyk Open Source, OWASP Dependency-Check, npm audit, pip-audit, osv-scanner alternates) | OWASP SCVS (Software Component Verification Standard); CVSS v3.1 / v4.0 for severity; NVD (National Vulnerability Database); OSV.dev; GitHub Advisory Database |

### Aggregate reference catalog

### OWASP family

- **OWASP ASVS** (Application Security Verification Standard) — verification requirements at three levels (L1/L2/L3); the most-direct reference for `sec/policy-check`.
- **OWASP SAMM** (Software Assurance Maturity Model) — maturity-assessment framework for application-security programs; supplementary for governance-check across scopes.
- **OWASP SCVS** (Software Component Verification Standard) — supply-chain security; primary supplementary for `sec/sca-wrapper`.
- **OWASP Top 10** — most-critical web application security risks; baseline for `sec/sast-wrapper` rule selection.
- **OWASP Code Review Guide** — security-focused code-review patterns; cross-cited in dev-scope.
- **OWASP Cheat Sheets** — focused reference for specific topics (Credentials, Authentication, Authorization, Cryptographic Storage, etc.).
- **OWASP Dependency-Check** — open-source SCA tool; one of the wrappers `sec/sca-wrapper` supports.

### NIST family

- **NIST SP 800-53** (Security and Privacy Controls for Information Systems and Organizations) — comprehensive controls catalog; primary supplementary for `sec/policy-check` and `sec/compliance-check`.
- **NIST SP 800-30** (Guide for Conducting Risk Assessments) — risk-assessment process; supplementary for `sec/threat-model`.
- **NIST SSDF** (Secure Software Development Framework, SP 800-218) — practices catalog for the SDLC; cross-cuts the sec/ scope.
- **NIST CSF** (Cybersecurity Framework, SP 800-CSF) — high-level functions (Identify/Protect/Detect/Respond/Recover); supplementary.

### Threat-modeling methods

- **STRIDE** (Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege) — Microsoft-origin; primary for `sec/threat-model`.
- **PASTA** (Process for Attack Simulation and Threat Analysis, Tony UcedaVélez) — risk-centric, seven-stage method.
- **LINDDUN** (Linkability, Identifiability, Non-repudiation, Detectability, Disclosure of information, Unawareness, Non-compliance) — privacy-focused; complementary to STRIDE for privacy-sensitive systems.
- **DREAD** — quantitative scoring (Damage, Reproducibility, Exploitability, Affected users, Discoverability); deprecated by Microsoft but still referenced.
- **MITRE ATT&CK** — adversary tactics/techniques catalog; supplementary for downstream threat-model triage.
- **Trike** — threat-modeling framework focused on stakeholder risk acceptability; rare but academically established.

### Compliance frameworks

- **GDPR** (Regulation (EU) 2016/679) — data-protection regulation; primary for EU-scoped fintech / medical / energy projects (cross-cuts `fintech-eu`, `medical-software-de`, `energy-software-de` industry profiles).
- **HIPAA Security Rule** (45 CFR §164.302–§164.318) — US healthcare data protection.
- **PCI-DSS v4.0** (Payment Card Industry Data Security Standard) — payment-card processing.
- **SOC2 Trust Services Criteria** (AICPA) — service-organization controls, common for SaaS providers.
- **ISO/IEC 27001:2022** + **27002:2022** — information-security management system + controls catalog.
- **EBA / EIOPA / ESMA** guidance — EU financial-sector supervisory guidance (cross with `fintech-eu`).
- **MDR / IVDR** (EU Medical Devices Regulation / In Vitro Diagnostic Medical Devices Regulation) — cross with `medical-software-de`.

### Vulnerability and weakness catalogs

- **CWE** (Common Weakness Enumeration, MITRE) — weakness classification; CWE Top 25 is the practical priority list.
- **CVE** (Common Vulnerabilities and Exposures, MITRE) — public vulnerability identifiers.
- **CVSS** (Common Vulnerability Scoring System) v3.1 and v4.0 — vulnerability severity scoring.
- **NVD** (National Vulnerability Database, NIST) — CVE enrichment with CVSS scores and references.
- **OSV.dev** (Google) — open-source vulnerability database.
- **GitHub Advisory Database** — curated advisories with ecosystem-aware version data.

### Result-format standards

- **SARIF** (Static Analysis Results Interchange Format, OASIS) — vendor-neutral SAST findings format; foundation for cross-tool normalization in `sec/sast-wrapper`.

### Cross-scope cross-references

- **dev/coding-standard** + **dev/dependency-policy** cross with sec-scope (OWASP family).
- **arch/integration-design** + **arch/interface-contract** cross with sec-scope at trust boundaries.
- **re/quality-scorer** v1.1 includes a `feasibility` dimension that crosses with sec-scope when the tech profile constrains security choices.

### Provenance and authorship

The sec/ scope's references were already grounded in canonical public-domain sources (OWASP, NIST, STRIDE, regulatory texts) before the catalog round. The 2026-05-10 round consolidated the per-skill citation lists into this catalog and updated the SKILL.md files to the thin-inline + cross-link pattern, with no behavioral changes.

The honest absence of a single primary body is recorded explicitly: `sec/` is one of two scopes (alongside `dev/`) that does not collapse to a single EU-origin Foundation-Level syllabus, because the field's authority is genuinely distributed across OWASP, NIST, threat-modeling methods, and compliance frameworks.
