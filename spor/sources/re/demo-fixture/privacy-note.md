# Privacy Note — SimpleStock

**Prepared by:** IT Security, Halberd Trading Co.
**Date:** 2026-04-28

## Data scope

SimpleStock will store the following personal data fields, all subject to GDPR as the company processes data of EU customers:

- Supplier contact name, email, and phone (Article 4 personal data — controllers).
- Customer ship-to addresses appear in shipment records and the weekly finance report.
- Operations team account identifiers (linked to Microsoft 365 tenant; covered by the existing M365 DPIA).

## Required controls

- **Authentication** — single sign-on via the company Microsoft 365 tenant. Local accounts are forbidden.
- **Authorization** — three roles: Ops (read/write inventory and supplier records), Finance (read-only across all data), Admin (manage roles; not assigned to any production user by default).
- **Audit log** — every mutation (receive, ship, supplier change, role change) must be logged with actor identity and timestamp. Audit log retention: 7 years per company policy.
- **Right to erasure** — supplier contact records must support deletion on request, with audit-log retention of the deletion event itself.
- **Data residency** — all data must remain within EU regions. Cloud hosting is permitted only in EU-resident services.

## Out of scope for this note

- Encryption-at-rest specifics (the underlying database vendor handles this; we'll inherit their controls).
- Network security (covered by the company's perimeter policy).
- Backup and disaster recovery (covered by the company's BCP, not application-specific).
