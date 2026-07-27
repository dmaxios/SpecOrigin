# `sec/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `specorigin/scripts/build-manifest.ts`. The `sec/planner` reads this slice rather than the full cross-scope MANIFEST so its prompt-cache prefix stays compact and stable across consultations.

## `sec/` skills

| Skill                        | Description                                                                                                                                                                                                                                                             | Status          |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `sec/access-control-model`   | Specify the project's explicit access-control model — actors, roles, permissions, role-to-permission matrix, and per-resource access rules — derived from BUC actors + interfaces + SUC actor-action pairs + threat-model.                                              | v1.3            |
| `sec/agentic-threat-model`   | Threat model for the agentic layer — prompt injection (direct and indirect), excessive agency, tool misuse, memory poisoning, sensitive-information disclosure — analysed against the agent topology and context architecture. Complements STRIDE, does not replace it. | v5 (promptware) |
| `sec/clarification-handler`  | Resolve outstanding security clarifications; update affected artifacts (threat model, access-control model, findings sets, privacy analysis). Risk acceptance is recorded with an accountable owner, never applied silently.                                            | v1              |
| `sec/compliance-check`       | Verify named regulatory frameworks (GDPR, HIPAA, PCI-DSS, SOC2, ISO27001) are addressed by the upstream artifacts; emit gap report.                                                                                                                                     | v1              |
| `sec/emit-policy-as-code`    | Emit policy-as-code rules (OPA Rego / Cedar / Casbin) from sec/policy-check + sec/access-control-model. Inline (templated emission).                                                                                                                                    | v4 (bridge)     |
| `sec/pentest-plan`           | Penetration-test planning for an AUTHORIZED engagement — scope and rules of engagement, threat-model-derived test objectives, methodology mapping, and evidence/reporting requirements. Planning only; it executes nothing and emits no exploit content.                | v1              |
| `sec/policy-check`           | Apply organizational and security policies (encryption, secrets-handling, deployment) to upstream artifacts; emit policy violations.                                                                                                                                    | v1              |
| `sec/privacy-analysis`       | PII data-flow mapping and DPIA input — which personal data enters, flows where, persists how long, under which lawful basis; risk-rated processing activities. Grounds the GDPR-class obligations the industry profiles reference.                                      | v1              |
| `sec/render-threat-diagrams` | Render data-flow-diagrams (STRIDE-style) and attack trees (Mermaid) from sec/threat-model. Inline.                                                                                                                                                                      | v4 (bridge)     |
| `sec/sast-wrapper`           | Run static application security testing (SAST) tools over a source tree; normalize findings to the SpecOrigin shape.                                                                                                                                                    | v1              |
| `sec/sca-wrapper`            | Run software composition analysis (SCA) over a project's dependency manifests; normalize CVE findings to the SpecOrigin shape.                                                                                                                                          | v1              |
| `sec/secret-scan`            | Scan source trees for hardcoded credentials, tokens, and other secrets via wrapped tooling.                                                                                                                                                                             | v1              |
| `sec/threat-model`           | STRIDE-based threat model over the component graph and data flows.                                                                                                                                                                                                      | v1              |

## Applicability

Skills below are **aspect-gated** (ADR-012 D3): applicable only when the project's effective tech profile declares the named aspect with a value other than `none`. Every skill not listed here is universally applicable.

Do not emit an action for a gated skill whose aspect is unmet. When the user's goal implies one, surface that it was skipped and why — a silent omission reads as "nothing to do here".

- `agent_runtime` — `sec/agentic-threat-model`

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `<framework-root>/specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
