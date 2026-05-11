# `sec/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `.specorigin/scripts/build-manifest.ts` for prompt-cache Tier 2 reuse (per [ADR-005](../../../docs/decisions/ADR-005-prompt-cache-strategy.md)). The `sec/planner` reads this slice rather than the full cross-scope MANIFEST so its Tier 2 cache prefix stays compact and stable across consultations.

## Planner

| Planner       | Description                                                                                                                                             | Status |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `sec/planner` | Stateless planner for the security scope. Primary planner for standalone security reviews; consulted from re/ and arch/ on declared trigger conditions. | v1     |

## `sec/` skills

| Skill                      | Description                                                                                                                                                                                                                | Status |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `sec/access-control-model` | Specify the project's explicit access-control model — actors, roles, permissions, role-to-permission matrix, and per-resource access rules — derived from BUC actors + interfaces + SUC actor-action pairs + threat-model. | v1.3   |
| `sec/compliance-check`     | Verify named regulatory frameworks (GDPR, HIPAA, PCI-DSS, SOC2, ISO27001) are addressed by the upstream artifacts; emit gap report.                                                                                        | v1     |
| `sec/policy-check`         | Apply organizational and security policies (encryption, secrets-handling, deployment) to upstream artifacts; emit policy violations.                                                                                       | v1     |
| `sec/sast-wrapper`         | Run static application security testing (SAST) tools over a source tree; normalize findings to the SpecOrigin shape.                                                                                                       | v1     |
| `sec/sca-wrapper`          | Run software composition analysis (SCA) over a project's dependency manifests; normalize CVE findings to the SpecOrigin shape.                                                                                             | v1     |
| `sec/secret-scan`          | Scan source trees for hardcoded credentials, tokens, and other secrets via wrapped tooling.                                                                                                                                | v1     |
| `sec/threat-model`         | STRIDE-based threat model over the component graph and data flows.                                                                                                                                                         | v1     |

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
