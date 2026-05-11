# `sec/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `.specorigin/scripts/build-manifest.ts`. The `sec/planner` reads this slice rather than the full cross-scope MANIFEST so its prompt-cache prefix stays compact and stable across consultations.

## Planner

| Planner       | Description                                                                                                                                             | Status |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `sec/planner` | Stateless planner for the security scope. Primary planner for standalone security reviews; consulted from re/ and arch/ on declared trigger conditions. | v1     |

## `sec/` skills

| Skill                        | Description                                                                                                                                                                                                                | Status      |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `sec/access-control-model`   | Specify the project's explicit access-control model — actors, roles, permissions, role-to-permission matrix, and per-resource access rules — derived from BUC actors + interfaces + SUC actor-action pairs + threat-model. | v1.3        |
| `sec/compliance-check`       | Verify named regulatory frameworks (GDPR, HIPAA, PCI-DSS, SOC2, ISO27001) are addressed by the upstream artifacts; emit gap report.                                                                                        | v1          |
| `sec/emit-policy-as-code`    | Emit policy-as-code rules (OPA Rego / Cedar / Casbin) from sec/policy-check + sec/access-control-model. Inline (templated emission).                                                                                       | v4 (bridge) |
| `sec/policy-check`           | Apply organizational and security policies (encryption, secrets-handling, deployment) to upstream artifacts; emit policy violations.                                                                                       | v1          |
| `sec/render-threat-diagrams` | Render data-flow-diagrams (STRIDE-style) and attack trees (Mermaid) from sec/threat-model. Inline.                                                                                                                         | v4 (bridge) |
| `sec/sast-wrapper`           | Run static application security testing (SAST) tools over a source tree; normalize findings to the SpecOrigin shape.                                                                                                       | v1          |
| `sec/sca-wrapper`            | Run software composition analysis (SCA) over a project's dependency manifests; normalize CVE findings to the SpecOrigin shape.                                                                                             | v1          |
| `sec/secret-scan`            | Scan source trees for hardcoded credentials, tokens, and other secrets via wrapped tooling.                                                                                                                                | v1          |
| `sec/threat-model`           | STRIDE-based threat model over the component graph and data flows.                                                                                                                                                         | v1          |

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
