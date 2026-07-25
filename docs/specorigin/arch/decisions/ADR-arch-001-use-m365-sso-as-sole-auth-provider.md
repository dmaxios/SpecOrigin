# ADR-arch-001: Use Microsoft 365 SSO as the sole authentication provider

**Status:** Draft

**Run:** 20260508-151243-demo-e2e

---

## Context

SimpleStock must authenticate all users before they can perform any inventory or supplier operation. The company (Halberd Trading Co.) operates a Microsoft 365 tenant. IT Security has a hard policy against local account creation in line-of-business systems and against storing credentials in client-side code. The system will process GDPR-relevant personal data (supplier contacts, EU customer ship-to addresses in reports), which raises the bar for authentication assurance.

Decision drivers:
1. Company policy mandates M365 tenant SSO — local accounts are explicitly forbidden (RE-0010, privacy-note.md Required Controls §1).
2. Budget constraint rules out standing up a dedicated identity provider (IdP) for a 5-user system.
3. GDPR data-residency (RE-0014) is satisfied by M365 EU-tenant configuration, reducing the surface of a separate IdP decision.

---

## Decision

SimpleStack will authenticate users directly against the company's Microsoft 365 tenant using OAuth 2.0 / OIDC (MSAL library). No intermediate federated IdP will be introduced. The AuthGateway component (CMP-0004) owns this integration via IFC-0007.

---

## Consequences

**Positive:**
- Zero additional infrastructure cost for identity management.
- M365 EU-tenant hosting satisfies GDPR data-residency for authentication tokens without additional controls.
- MFA, conditional access, and role-claim propagation are inherited from the company's existing M365 configuration.

**Negative:**
- Vendor lock-in: migrating away from M365 SSO requires reworking IFC-0007, the AuthGateway, and all role-claim parsing logic. This is classified as a "vendor-specific" integration (INT-0001, `vendor_specific: true`).
- SimpleStock availability is bounded below by M365 uptime; M365 incidents cause full login blockage. Mitigated by circuit-breaker in INT-0001, but the dependency is architectural.

**Neutral:**
- Admin role is never assigned to production users by default (RE-0011); this is enforced in M365 role assignments, not in SimpleStock code.

---

## Alternatives Considered

| Alternative | Description | Rejected because |
|---|---|---|
| **M365 SSO (direct)** ← *chosen* | Authenticate directly against the company M365 tenant via MSAL/OAuth2. | — |
| **Federated IdP (e.g. Keycloak)** | Stand up an IdP that federates to M365, allowing future provider swap. | Adds operational cost (hosting, patching, monitoring) and a new failure point for a 5-user system. Fails **Decision Driver 2** (budget constraint) and introduces a second GDPR data processor without clear benefit. |

---

## References

- INT-0001: M365 integration design (retry, circuit-breaker, timeout)
- IFC-0007: validateM365Token interface contract
- RE-0010: M365 SSO authentication constraint
- RE-0011: RBAC three-role model
- RE-0014: EU data-residency constraint
- Privacy Note, Required Controls §1–2
