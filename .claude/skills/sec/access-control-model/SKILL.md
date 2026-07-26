---
name: sec-access-control-model
description: Specify the project's explicit access-control model — actors, roles, permissions, role-to-permission matrix, and per-resource access rules — derived from BUC actors + interfaces + SUC actor-action pairs + threat-model.
metadata:
  canonical_name: sec/access-control-model
  produces:
  - sec/access-control-model/access-control.json
  - sec/access-control-model/coverage.json
  promotes_to: access-control
  kind: capability
  exec: llm
---
# `sec/access-control-model`

## When to Use

Use this skill to author the project's `AccessControlModel` — an explicit RBAC / ABAC / ReBAC specification covering: actors (who can act), roles (named permission bundles), permissions (granular operations), the role-to-permission matrix, and per-resource access rules.

Position: after `re/business-use-cases` + `arch/component-design` + `arch/interface-contract` + `arch/system-use-cases` + `sec/threat-model`. Consumed by `dev/emit-api` (Wave B; auth-enforcement code), `sec/emit-policy-as-code` (Wave D; OPA Rego / Cedar emission), `sec/policy-check` (compliance validation), and `qa/emit-tests` (Wave B; auth-test generation).

Why it exists: today access control is implicit and distributed — `arch/interface-contract` declares `auth_required: <role>` per interface; `sec/threat-model` identifies auth threats; `sec/policy-check` validates auth-required on external boundaries. There's no central model declaring the full role taxonomy, permission grants, or how roles compose. Without it, `dev/emit-api` infers auth enforcement per-endpoint and `sec/emit-policy-as-code` has no canonical input.

## Prerequisites

- `parameters.run_id`
- `parameters.bucs_path` — `BUCSet` (actors are derived primarily from BUCs)
- `parameters.component_set_path` — `ComponentSet` (some components own permissions)
- `parameters.interfaces_path` — `InterfaceContracts` (each interface's auth requirement)
- `parameters.system_use_cases_path` — `SystemUseCaseSet` (SUC primary_actor + supporting_actors)
- `parameters.threat_model_path` — `ThreatModel` (auth-bypass threats identify model gaps)
- `parameters.tech_profile_effective_path` (optional) — when the profile declares `agent_runtime`, the unit of least privilege is the **tool grant per agent** (`sec.access-control-model.unit_of_least_privilege`), propagating subset-only down delegation edges. Model the grant matrix here; `sec/agentic-threat-model` reasons about its blast radius.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary references: NIST SP 800-162 (Attribute-Based Access Control), NIST SP 800-205 (ABAC considerations), Role-Based Access Control as defined in ANSI INCITS 359-2004, NIST SP 800-207 (Zero Trust principles where applicable), OWASP Authorization Cheat Sheet, OAuth 2.0 / OIDC for federated identity. Full catalog: `docs/methodology/sec-scope.md`.

Procedure:

1. **Identify actors.** Walk BUC actor lists + SUC primary_actor + supporting_actors. Cluster into human actors + system actors:
   - Human actors: identified by user-facing role names (Customer, Admin, Operator)
   - System actors: identified by component/service identity (InternalScheduler, PaymentGateway-Webhook)
2. **Derive roles.** Roles are named permission bundles aligned with actors. Typical role taxonomy:
   - `anonymous` — no credentials presented
   - `authenticated` — any valid identity (lowest privileged level)
   - Per-domain roles derived from actors (`customer`, `merchant-staff`, `merchant-admin`, `platform-operator`, etc.)
   - System-internal roles (`internal-scheduler`, `webhook-receiver`)
   - Role hierarchy (when applicable): which roles inherit from which (avoid hierarchies > 3 levels deep — they get unmaintainable)
3. **Enumerate permissions.** Each permission is a (resource_type, operation) pair:
   - Resource types: derived from `data-model.json` entities + component-owned external concepts
   - Operations: `read`, `list`, `create`, `update`, `delete`, plus domain-specific verbs (`approve`, `reject`, `cancel`, `refund`, `audit`)
   - Permission IDs: `PERM-<resource>-<operation>` (e.g. `PERM-order-create`, `PERM-order-cancel`, `PERM-payment-refund`)
4. **Role-to-permission matrix.** For each role, list the permissions it grants. The matrix is the canonical policy.
5. **Per-resource access rules.** Beyond role-based grants, some resources have row-level / attribute-based rules:
   - `Order.cancel` — granted to `merchant-staff` OR to `customer` when `order.customer_id == subject.id` (ownership)
   - `User.update` — granted to `platform-operator` OR to `authenticated` when `user.id == subject.id` (self)
   - Express these as ABAC-style rules with subject + resource attributes
6. **Cross-reference validation:**
   - Every `interface.auth_required` value matches a role in the model (or is `anonymous`)
   - Every SUC primary_actor + supporting_actor maps to a role
   - Every threat from `threat-model.json` of category `S` (spoofing) or related to elevation-of-privilege is addressed by either a role/permission entry or a policy gap in `clarifications_needed[]`
7. **Coverage check.** Every component that owns sensitive resources (per data-model `sensitivity` tags) has explicit permission entries.

**Dispatch mode hint:** *light*. Pure aggregation + matrix construction.

## Outputs

| Output                | Path                                                                |
| --------------------- | ------------------------------------------------------------------- |
| Access-control model  | `<run-dir>/sec/access-control-model/access-control.json`   |
| Coverage map          | `<run-dir>/sec/access-control-model/coverage.json`         |
| Summary               | `<run-dir>/sec/access-control-model/summary.md`            |

`access-control.json` shape:

```json
{
  "run_id": "...",
  "model_type": "rbac-with-abac-overlays",
  "actors": [
    { "id": "ACT-customer", "name": "Customer", "kind": "human", "linked_buc_actors": [...] }
  ],
  "roles": [
    { "id": "ROLE-customer", "name": "customer", "inherits_from": ["authenticated"], "linked_actor_id": "ACT-customer" }
  ],
  "permissions": [
    { "id": "PERM-order-create", "resource_type": "Order", "operation": "create" }
  ],
  "role_permission_matrix": [
    { "role_id": "ROLE-customer", "permission_ids": ["PERM-order-create", "PERM-order-read-own", "PERM-order-cancel-own"] }
  ],
  "access_rules": [{
    "id": "RULE-1",
    "resource": "Order",
    "operation": "cancel",
    "subject_role": "customer",
    "abac_condition": "resource.customer_id == subject.id",
    "description": "Customers can cancel their own orders"
  }]
}
```

`coverage.json` shape: `{ interface_role_coverage: [...], suc_actor_coverage: [...], sensitive_resource_coverage: [...], unresolved_threats: [] }`.

`summary.md` is ≤ 150 words: actor count, role count, permission count, role-permission edge count, coverage flags.

## Error Handling

- **Inputs missing or schema-invalid** — fail.
- **Interface auth_required value not in model** — fail with `{ error: "orphan_auth_requirement", interface_id, missing_role }`.
- **SUC actor not mapped to any role** — fail with `{ error: "orphan_suc_actor", suc_id, actor }`.
- **Role hierarchy cycle** — fail.
- **Threat-model spoofing/EoP threat with no addressing permission** — emit but flag.

## Definition of Done

1. Every interface in `interfaces.json` with `auth_required` set has the role defined in the model.
2. Every actor referenced by any BUC or SUC is mapped to a role.
3. Every role in the matrix grants at least one permission (unused roles surface as clarification).
4. Sensitive resources (per data-model) have explicit permission entries.
5. ABAC-style access rules cover ownership / self-service cases not expressible via role alone.
6. `access-control.json` validates against the (Phase 2+) `AccessControlModel` schema.

## Downstream consumers

- `dev/emit-api` (Wave B) — emits auth-enforcement middleware/decorators per endpoint matching role + access-rule requirements
- `sec/emit-policy-as-code` (Wave D optional) — generates OPA Rego / Cedar policies from the matrix + rules
- `sec/policy-check` — validates auth-required boundaries match the model
- `qa/emit-tests` (Wave B) — generates auth-positive + auth-negative tests per role
- Bridge skill `sec/render-access-matrix` (future Wave A addendum) — renders the matrix as an HTML grid + role-hierarchy diagram
