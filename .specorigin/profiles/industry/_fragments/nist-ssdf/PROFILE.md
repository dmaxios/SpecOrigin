# Industry-fragment — `nist-ssdf`

**Pattern source:** NIST SP 800-218 — *Secure Software Development Framework (SSDF), v1.1* (February 2022).

## When to compose

Compose this fragment into an industry profile when:

- The project is subject to US federal-government software contracts (NIST SSDF is mandated by OMB M-22-18 / EO 14028 for federal software acquisition).
- The project operates in a regulated industry where SSDF compliance is a procurement or audit requirement (defense, critical infrastructure, healthcare, financial services that take federal money).
- The project's security maturity program voluntarily adopts SSDF as its baseline (common for B2B SaaS selling into regulated buyers).
- An auditor or vendor-management process explicitly asks "are you SSDF-aligned?"

Do **not** compose for projects without any of these drivers — SSDF adds significant governance overhead (every practice has documented evidence requirements). For unregulated projects, the framework's default sec/ posture (OWASP-centered aggregate) is sufficient.

## What this fragment changes

NIST SSDF defines 19 practices across 4 categories, totaling ~40 tasks. This fragment maps the load-bearing subset (26 practices) to the framework's skills.

### Prepare Organization (PO)
- **PO.1.1** — Security requirements in the baseline → `re.governance-check` enforces presence; `sec.compliance-check` validates against named frameworks.
- **PO.2.1 / PO.2.2** — Roles and accountabilities → `pm.governance-check` validates RACI coverage for security responsibilities.
- **PO.3.1–PO.3.3** — Toolchain (SAST/SCA/secret-scan/signing) → existing `sec.*-wrapper` skills + `dev.dependency-policy` capture this.
- **PO.5.1** — Security checks every phase → per-scope governance gates include security checks.

### Protect Software (PS)
- **PS.1.1** — Code protected from unauthorized access/tampering → `sec.policy-check` + `dev.dependency-policy` (signed package sources).
- **PS.2.1** — Code integrity verification → install pipeline verifies signatures or pinned digests.
- **PS.3.1** — Release archival + provenance → SBOM-required policy; immutable release storage.

### Produce Well-Secured Software (PW)
- **PW.1.1 / PW.1.2** — Design for security, document risk responses → `sec.threat-model` is mandatory; mitigations are reviewed.
- **PW.4.1 / PW.4.4** — Secure coding + code review → `dev.coding-standard` + `dev.code-review-policy` + `sec.sast-wrapper`.
- **PW.5.1 / PW.9.1** — Secure defaults documented → `dev.coding-standard` pins secure-default patterns.
- **PW.6.1** — Build tooling hardened → build-flag configuration.
- **PW.7.1** — Pre-release scan (SAST + SCA) → `sec.sast-wrapper` + `sec.sca-wrapper` at the release gate.
- **PW.8.1 / PW.8.2** — Security testing → `qa.test-strategy` + `qa.test-cases` with security-test inclusion; ASVS L2 default verification level.

### Respond to Vulnerabilities (RV)
- **RV.1.1 / RV.1.2** — Vulnerability identification + analysis → `sec.sca-wrapper` CVE pipeline.
- **RV.2.1 / RV.2.2** — Remediation with SLA → `dev.dependency-policy` declares CVE remediation cadence (critical: 7 days, high: 30 days; configurable per project).
- **RV.3.1 / RV.3.2** — Root-cause analysis post-incident → `pm.governance-check` requires documented RCA for shipped block-severity vulnerabilities.

## What this fragment does NOT cover

The SSDF's ~40 tasks include practices this fragment intentionally omits:

- **Supply-chain attestation specifics** (SBOM-format-specific, SLSA-level commitments). These belong in industry-specific add-on fragments (e.g. `slsa-level-3-attestation`).
- **Procurement / vendor-management** practices (PO.4). Out of scope of a software-development framework; belongs to organizational policy.
- **Specific cryptographic algorithm choices** (FIPS-validated cryptography). Handled per industry profile (`fips-validated-crypto` would be a separate fragment).

These can be authored as composable fragments on top of this one.

## Composition example

A federal-contract SaaS project might pin:

```yaml
# .specorigin/configs/project.yaml
profiles:
  industry: federal-saas        # umbrella profile composing the fragments
```

Where `industry/federal-saas/profile.yaml` includes:

```yaml
includes:
  - industry/_fragments/nist-ssdf
  - industry/_fragments/fedramp-moderate     # (future fragment, not yet authored)
  - industry/_fragments/fips-validated-crypto # (future fragment)
```

A healthcare SaaS project handling US health data might pin:

```yaml
includes:
  - industry/_fragments/hipaa-security-rule  # (existing, not yet refactored as fragment)
  - industry/_fragments/nist-ssdf            # this fragment
```

## Evidence trail

SSDF compliance audits typically require evidence of practice adherence. The framework supports this:

- **Per-practice evidence** — every principle's `binds_to` lists the skills whose outputs constitute evidence. E.g. PW.1.1 (threat modeling) evidence = `sec/threat-model/threat-model.json` for the run.
- **SBOM** — `dev.dependency-policy` produces an allowlist + provenance manifest; combined with the run's dependency snapshot this constitutes a partial SBOM. Full SPDX/CycloneDX emission is not yet implemented — see `dev/emit-sbom` (optional extension, future).
- **CVE-remediation SLA tracking** — `sec/sca-wrapper` findings + `dev.dependency-policy` SLA = audit-ready remediation timeline.

## References

- NIST SP 800-218 *Secure Software Development Framework (SSDF) Version 1.1: Recommendations for Mitigating the Risk of Software Vulnerabilities* (Feb 2022). <https://csrc.nist.gov/publications/detail/sp/800-218/final>. The authoritative source for all practice IDs.
- NIST SP 800-218A *SSDF Recommendations for Generative AI* (2024). Extension for AI-assisted development workflows; relevant to AI-coding-assistant integration scenarios.
- OMB M-22-18 *Enhancing the Security of the Software Supply Chain through Secure Software Development Practices* (Sept 2022). Mandate for federal agencies to require SSDF self-attestation from software vendors.
- Executive Order 14028 *Improving the Nation's Cybersecurity* (May 2021). Origin of the federal software-supply-chain push.

## Audit trail

Practice IDs in this fragment match the NIST SP 800-218 publication's notation (PO.x.y, PS.x.y, PW.x.y, RV.x.y) one-for-one. Auditors can map each framework-emitted artifact back to its source practice via the `binds_to` field. The framework's independent-original-work boundary is preserved: NIST SSDF is a US-government public-domain publication; the framework's customization (specific `applies_to`/`binds_to`/`defaults` mappings) is original work.
