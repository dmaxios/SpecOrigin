# Fragment: `deploy-cloud` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Cloud-native deployment posture. Captures the assumptions that distinguish managed-cloud from on-prem: managed services are first-class dependencies, observability via cloud-vendor primitives, IaC as the deployment contract, region awareness for data-residency.

## When included

Resolved by the project-description block when `deployment` includes `cloud`. May be combined with `deploy-onprem` when the project supports both modes (resolver includes both fragments).

## What it asserts

- Container-based deployment to a managed orchestrator (Kubernetes, ECS, Cloud Run, App Service, Azure Container Apps, similar).
- Managed services are acceptable first-class dependencies (S3, RDS, managed Redis, etc.) — but the *capability* is what's pinned, not the vendor (e.g. "object storage" not "S3").
- Region pinning is explicit: project config or industry profile asserts region(s); cross-region data movement requires documented rationale.
- Observability via OpenTelemetry export to a managed backend (Datadog, Honeycomb, Grafana Cloud, AWS X-Ray, Azure Monitor, etc.).
- IaC is the deployment contract (Terraform, Pulumi, AWS CDK, Bicep, Helm + ArgoCD). Manual console actions in production are exceptions, not the path.
- Secrets managed via cloud-vendor secret service (AWS Secrets Manager, Azure Key Vault, GCP Secret Manager, HashiCorp Vault if multi-cloud).

## What it does NOT assert

- Specific cloud vendor — deliberately kept neutral; the project picks AWS / Azure / GCP / on-prem-cloud equivalents (OpenStack, OpenShift) per its constraints.
- Specific region — industry profile or project config asserts data-residency.
- Multi-cloud topology — project-engineering concern, not v4-profile.

## Maintenance

- Cloud-vendor primitives churn; review at 12 months.
- Region-pinning rules tighten with EU AI Act / data-sovereignty trends; review aligned with industry-profile reviews.
