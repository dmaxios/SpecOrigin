# Fragment: `keycloak-iam` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Identity and access management via Keycloak — open-source, self-hostable, OIDC + SAML compliant. Captures realm topology, client-registration conventions, role-mapping defaults, and operational expectations.

## When included

Include this fragment in tech profiles whose IAM is Keycloak. Resolved by the project-description block when `iam: keycloak` is declared.

Do **not** include for projects using a different IAM (Okta, Auth0, Entra ID, Cognito, Active Directory). Each of those warrants its own fragment.

## What it asserts

- Self-hosted Keycloak (current LTS) with PostgreSQL backend; managed Keycloak alternatives (Phasetwo, Keycloak.X cloud) acceptable but not assumed.
- Single realm per environment by default; multi-realm only with explicit ADR.
- OIDC for browser-based clients; client-credentials grant for service-to-service.
- Roles modeled at the realm level for cross-application reuse; client-roles only for application-scoped permissions.
- Token lifetime: 5-minute access tokens; 30-minute refresh tokens by default (override per project's session-policy).
- Audit log: Keycloak event listener with `jboss-logging` to file; central forwarding optional.

## What it does NOT assert

- Specific user-federation (LDAP/AD) integration — project decision.
- SCIM provisioning — project decision.
- Custom theming / branding — project decision.

## Maintenance

- Keycloak LTS cadence: ~12 months. Profile reviews against current LTS.
- OIDC spec stability: low churn; review at 24 months.
