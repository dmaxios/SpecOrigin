---
name: sec-emit-policy-as-code
description: Emit policy-as-code rules (OPA Rego / Cedar / Casbin) from sec/policy-check + sec/access-control-model. Inline (templated emission).
metadata:
  canonical_name: sec/emit-policy-as-code
  layer: bridge
  consumes:
  - sec/policy-check/violations.json
  - sec/access-control-model/access-control.json
  - arch/component-design/component-set.json
  produces:
  - sec/emit-policy-as-code/brief.md
  - sec/emit-policy-as-code/manifest.json
  kind: capability
  exec: deterministic
---
# `sec/emit-policy-as-code`

## When to Use

Use this skill to emit **executable policy-as-code** — OPA Rego policies, AWS Cedar policies, Casbin models — from the declared security policy + access-control model. These policies run at request-time (gateway, sidecar, app-layer middleware) to enforce authorization, data residency, and other policy rules.

Inline (no subagent) because policy emission is a templated transformation from structured policy spec.

Position: after `sec/policy-check` (authored policy) and `sec/access-control-model` (RBAC/ABAC matrix). Often runs alongside `dev/emit-auth` (optional extension).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source policy violations + assertions** — `sec/policy-check/violations.json` records detected violations; the underlying *assertions* (positive policy rules) live alongside; this skill emits the rules that prevent violations
2. **Source access-control model** — `access-control.json` with roles, permissions, role-permission grants, ABAC predicates
3. **Source components** — `components.json` to scope policies (per-component policy packages)
4. **Tech-stack context** — Rego (OPA) is the default; Cedar (AWS) when tech profile pins AWS Cedar; Casbin when language is Go / Node and Casbin idiomatic; XACML only when explicitly profile-pinned
5. **Enforcement-point convention** — gateway-tier policies in `policies/gateway/`; service-tier in `policies/<service>/`; cross-cutting (data-residency, audit) in `policies/global/`

## Emission procedure

1. **Per role**, emit role-permission tuples:
   - Rego — `role_permissions := { "admin": {"orders:read", "orders:write", ...}, ... }`
   - Cedar — separate `permit` policies per (principal-role, action, resource-type)
   - Casbin — RBAC model definition + policy CSV file
2. **Per ABAC predicate**, emit condition rules:
   - Rego — `default allow = false` + `allow { ... predicate ... }` rules
   - Cedar — `when { ... }` clauses
   - Casbin — matchers in the model definition + augmented policy lines
3. **Per declared global policy** (e.g. data-residency, encryption-at-rest enforcement):
   - Rego policy package `data.residency` with `deny[msg]` rules
   - Cedar deny policies
4. **Test fixtures per policy** — emit a sibling `*_test.rego` (or framework equivalent) with positive + negative test cases derived from `access-control.json` examples
5. **Bundle config** — emit `policies/.manifest` (OPA) or `policies/manifest.cedar` listing all policy files for bundle distribution

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/sec/emit-policy-as-code/brief.md`             |
| Bridge manifest    | `<run-dir>/sec/emit-policy-as-code/manifest.json`        |
| Summary            | `<run-dir>/sec/emit-policy-as-code/summary.md`           |
| Policy files       | `<scaffold-project>/policies/...` (Rego / Cedar / Casbin)         |
| Policy tests       | `<scaffold-project>/policies/...test files`                       |

Manifest follows inline Wave B contract.

## Quality gates

- **brief_completeness_check** — all 5 sections; access-control + policy sources resolvable
- **emission_consistency_check** — every role in `access-control.json` has emitted permissions; every ABAC predicate has a condition rule; every global policy assertion has a deny rule; positive + negative tests cover declared example scenarios
- **safety_invariant** — `default allow = false` always present in Rego; missing default-deny is a hard fail

## Definition of Done

1. `brief.md` populated
2. Per-role permission policies emitted
3. ABAC predicates emitted as condition rules
4. Global policies emitted as deny rules
5. Default-deny safety invariant verified
6. Policy tests emitted
7. Bundle manifest emitted
8. Quality gates ran
