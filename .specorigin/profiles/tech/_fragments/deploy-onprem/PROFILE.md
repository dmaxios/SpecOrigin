# Fragment: `deploy-onprem` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

On-premise / customer-data-center deployment posture. Captures the constraints that distinguish on-prem from cloud-managed: customer-controlled infrastructure, air-gapped operation acceptable, no managed-service dependencies, version-pinning required for reproducibility.

## When included

Resolved by the project-description block when `deployment` includes `on-prem`. May be combined with `deploy-cloud` when the project supports both modes (resolver includes both fragments).

## What it asserts

- All third-party services run inside the customer's perimeter (or are stubbed for air-gapped operation).
- No runtime dependency on managed cloud services (no S3, no managed Redis, no DynamoDB, etc.). Equivalent self-hostable substitutes (MinIO, Redis-OSS, PostgreSQL) are the defaults.
- Deployment artifact = container image + IaC (Helm chart, Ansible playbook, or Terraform module targeting the customer's infrastructure layer).
- Air-gapped operation supported: no telemetry-home; license validation via offline mechanism; updates delivered as signed artifacts.
- Version pinning at every layer (OS image, container runtime, application image, schema migrations).
- Customer-side TLS terminates at customer's reverse proxy (NGINX, HAProxy, F5, etc.); the application is HTTP-only behind the proxy by default.

## What it does NOT assert

- Specific orchestrator (Kubernetes, Docker Swarm, plain Docker Compose) — customer environment dictates.
- Specific OS — customer environment dictates.
- High-availability / DR topology — customer-engineering concern.

## Maintenance

- On-prem trends move slowly; review at 24 months.
- Air-gapped requirements may tighten (e.g. signed updates, SBOM mandatory) per evolving regulatory frameworks (KRITIS, NIS2).
