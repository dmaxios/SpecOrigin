---
name: sec-policy-check
description: Apply organizational and security policies (encryption, secrets-handling, deployment) to upstream artifacts; emit policy violations.
metadata:
  canonical_name: sec/policy-check
  produces:
  - sec/policy-check/violations.json
  kind: capability
  exec: llm
---
# `sec/policy-check`

## When to Use

Use this skill to check upstream artifacts (requirements, components, contracts, integrations) against organizational/security policies. Typical positions:

- In a standalone `sec/`-primary review pipeline, after threat modeling.
- Recommended via consultation from `re/plan` or `arch/plan` when policy-relevant signals appear (auth scope, encryption, secret handling, deployment topology).

The check is **policy compliance**, not regulatory compliance — that's `sec/compliance-check`. Policies are organization-defined (or framework-defaulted in this Phase 2 v1); regulations are externally-mandated.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.target_artifact_paths[]` — paths to artifacts to check. At least one required.
- `parameters.policy_path` (optional) — `configs/sec/policies.yaml` (when authored). Phase 2 default policies (below) used otherwise.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: **OWASP ASVS** (Application Security Verification Standard; baseline anchor — verification levels L1/L2/L3 drive default severity filters) + NIST SP 800-53 (Security and Privacy Controls). Policies cite ASVS verification IDs (e.g. `V2.1.1 — Verify that user set passwords are at least 12 characters`) and/or OWASP Top 10 item IDs where applicable, making the audit trail machine-checkable. Full catalog: `docs/methodology/sec-scope.md` (sec/ uses an OWASP-centered aggregate-citation approach). Execution is **script-first** for the deterministic checks; LLM judgment is reserved only for natural-language policies (e.g. *"sensitive data must not be logged in plaintext"* — requires reading log-related contracts and assessing). The skill processes one artifact at a time but emits a single consolidated violation list.

### Phase 2 default policy set

| Policy id              | Severity | Targets               | Check                                                                                  |
| ---------------------- | -------- | --------------------- | -------------------------------------------------------------------------------------- |
| `SP-NO-CLIENT-SECRETS` | block    | requirements, contracts | No requirement or interface implies storing credentials/secrets in client-side code or local storage. |
| `SP-AUTH-ON-EXTERNAL`  | block    | interfaces, integrations | Every external boundary contract has `auth_required != "none"`.                       |
| `SP-IDEMPOTENCY-ASYNC` | block    | interfaces            | Every async contract declares an idempotency strategy. (Mirrors `arch/governance-check`'s `GA-IDEMPOTENCY`.) |
| `SP-ENCRYPTION-AT-REST`| block    | data-model            | Every entity flagged with `sensitivity: high` (PII, PHI, credentials) declares `at_rest_encryption: required`. |
| `SP-ENCRYPTION-IN-TRANSIT` | block | interfaces            | Every contract crossing a trust boundary uses TLS or equivalent (declared in contract metadata). |
| `SP-AUDIT-LOG-COVERAGE` | block   | requirements, components | Every `kind: constraint` requirement implying audit/non-repudiation maps to a fitness function or contract for audit logging. |
| `SP-NO-DEFAULT-ADMIN`  | block    | requirements          | If a role-based authorization model exists, no production user is defaulted to a privileged role. (Mirrors RBAC-design pattern.) |
| `SP-LEAST-PRIVILEGE`   | warn     | interfaces            | Every contract's `auth_required` is the *minimum* role needed; flag where a contract permits more access than the source requirements imply. |
| `SP-SECRET-DETECTION-CONFIGURED` | warn | configs            | A `sec/secret-scan` configuration exists in `configs/sec/`. Surfaces operational readiness, not architectural integrity. |

### Verdict per violation

For each violation found:
- `id` — `SPV-<NNNN>`.
- `policy_id`.
- `severity` — `block | warn | info`.
- `target_artifact` — path of the artifact + the field/element implicated.
- `description` — what's wrong, in concrete terms.
- `recommended_remediation` — how to fix.

**Dispatch mode hint:** *light* for the deterministic policies; *heavy* when the policy set includes natural-language policies that require LLM judgment over multiple artifacts.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Policy violations  | `<run-dir>/sec/policy-check/violations.json`             |
| Summary            | `<run-dir>/sec/policy-check/summary.md`                  |

`violations.json` shape:

```json
{
  "run_id": "...", "checked_at": "ISO-8601",
  "policy_set": { "version": "1.0.0", "source": "default" },
  "verdict": "pass" | "warn" | "fail",
  "violations": [{ "id": "SPV-0001", "policy_id": "SP-AUTH-ON-EXTERNAL", "severity": "block",
                    "target_artifact": "...", "description": "...", "recommended_remediation": "..." }],
  "tally": { "block": 0, "warn": 0, "info": 0 }
}
```

## Error Handling

- **Target artifact missing** — fail with `{ error: "target_missing", path }`.
- **Policy file invalid** — fail with `{ error: "policy_invalid", path }`.
- **Policy references field that doesn't exist on target artifact** — record as a warning `notes: "policy not applicable to this artifact shape"` rather than fail. Policies sometimes target evolving schemas.

## Definition of Done

1. Every active policy has been evaluated against every applicable target artifact.
2. Every violation has policy_id, severity, target, description, and recommendation populated.
3. `violations.json` validates against the (Phase 2+) `PolicyViolations` schema.
4. `summary.md` is ≤ 200 words and lists violations by severity, top 5 violations with one-line rationale.
