---
name: arch-error-catalog
description: Produce the project's system-wide error catalog — a unified taxonomy of error codes, semantic categories, HTTP status mappings, user messages, and recovery hints derived from interfaces + SUCs + threat-model.
metadata:
  canonical_name: arch/error-catalog
  produces:
  - arch/error-catalog/coverage.json
  - arch/error-catalog/error-catalog.json
  kind: capability
  exec: llm
---
# `arch/error-catalog`

## When to Use

Use this skill to author the project's `ErrorCatalog` — a single canonical taxonomy of every error the system can return, with consistent codes, semantic categories, HTTP status mappings (or equivalent per protocol), default user-facing messages, and recovery hints. Position: after `arch/interface-contract` + `arch/system-use-cases` + `sec/threat-model`; consumed by `dev/emit-api`, `dev/emit-business-logic`, `dev/emit-worker`, `qa/emit-tests`, `qa/acceptance-criteria`.

Why it exists: error responses are otherwise distributed across each interface contract (per-endpoint), `dev/error-handling-policy` (language-level conventions), `sec/threat-model` (security errors), `qa/acceptance-criteria` (test scenarios). Without a central catalog, each endpoint invents its own error codes; semantic consistency suffers; users see different error styles for similar problems.

Do **not** use this skill to design *how* errors are raised in code (that's `dev/error-handling-policy`'s language-level conventions). The catalog is the *what* and *what-it-means*; the policy is the *how-to-emit-it*.

## Prerequisites

- `parameters.run_id`
- `parameters.interfaces_path` — `InterfaceContracts` (each interface's error responses)
- `parameters.system_use_cases_path` — `SystemUseCaseSet` (exception-flow conditions become error sources)
- `parameters.threat_model_path` (optional) — `ThreatModel` (security-error categories)
- `parameters.compliance_path` (optional) — `ComplianceCheck` (regulatory-mandated error codes; e.g. GDPR-required denial reasons)

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary references: HTTP status code semantics (RFC 9110); IETF Problem Details for HTTP APIs (RFC 9457 / formerly 7807); CWE error-handling weakness patterns. Full catalog: `docs/methodology/arch-scope.md`.

Procedure:

1. **Enumerate error sources:**
   - For each interface in `interfaces.json#interfaces[]`, read declared error responses (status codes + descriptions)
   - For each SUC in `system-use-cases.json`, walk every exception_flow — each is a distinct error trigger
   - For each threat in `threat-model.json` (if present), surface the error-class identification it implies (e.g. STRIDE-I → authorization-denied class)
2. **Cluster by semantic category.** Errors with the same *meaning to the user* share a category, even if they originate in different components. Default category set (extensible per project):
   - `client-validation` — bad request shape, missing fields, schema violations
   - `client-conflict` — request conflicts with current state (duplicate, out-of-stock, version mismatch)
   - `auth-required` — caller is not authenticated
   - `auth-forbidden` — caller is authenticated but lacks permission
   - `resource-not-found`
   - `rate-limited`
   - `upstream-unavailable` — depended-on service is down
   - `upstream-timeout`
   - `internal` — unexpected server-side error
   - `compliance-denial` — request denied for regulatory reasons (GDPR right-to-erasure delay, etc.)
3. **Per error in the catalog:**
   - `code` — short stable identifier (`ERR-VALIDATION-MISSING-FIELD`, `ERR-CONFLICT-OUT-OF-STOCK`); never reuse a code for a different meaning
   - `category` — one of the cluster categories
   - `http_status` — RFC 9110 status code (or equivalent per protocol)
   - `protocol_alternatives` — when the project supports multiple protocols: gRPC code + GraphQL extension code mappings
   - `user_message_default` — i18n-able default; downstream may override per locale
   - `recovery_hint` — what the user (or calling system) should do
   - `retry_semantics` — `not-retryable | retry-immediate | retry-with-backoff | retry-after-N-seconds`
   - `triggered_by[]` — interface IDs + SUC exception-flow IDs that produce this error
   - `compliance_required_by[]` — regulatory frameworks that mandate this error class (e.g. `gdpr-article-15` for data-subject-access-denied)
4. **Cross-reference validation:**
   - Every interface error response in `interfaces.json` maps to exactly one error in the catalog
   - Every SUC exception_flow maps to exactly one error
   - Any regulatory framework that mandates a specific error class (GDPR, HIPAA, PCI-DSS) has the required entry
5. **Anti-duplication guard.** Two errors with the same category + http_status + user_message should be merged. Surface candidates as `clarifications_needed[]`.

**Dispatch mode hint:** *light*. Pure data aggregation + clustering.

## Outputs

| Output         | Path                                                              |
| -------------- | ----------------------------------------------------------------- |
| Error catalog  | `<run-dir>/arch/error-catalog/error-catalog.json`        |
| Coverage map   | `<run-dir>/arch/error-catalog/coverage.json`             |
| Summary        | `<run-dir>/arch/error-catalog/summary.md`                |

`error-catalog.json` shape:

```json
{
  "run_id": "...",
  "categories": [
    { "id": "client-validation", "description": "Bad request shape, missing fields, schema violations" }
  ],
  "errors": [{
    "code": "ERR-VALIDATION-MISSING-FIELD",
    "category": "client-validation",
    "http_status": 400,
    "protocol_alternatives": { "grpc": "INVALID_ARGUMENT", "graphql": "BAD_USER_INPUT" },
    "user_message_default": "A required field is missing from your request.",
    "recovery_hint": "Check your request body against the API documentation.",
    "retry_semantics": "not-retryable",
    "triggered_by": ["IFC-0001", "IFC-0007", "SUC-0001:EF-VALIDATION"],
    "compliance_required_by": []
  }]
}
```

`coverage.json` shape: `{ interface_error_coverage: [...], suc_error_coverage: [...], compliance_required_coverage: [...] }`.

`summary.md` is ≤ 150 words: error count per category; retry-semantics distribution; compliance-required entries; orphan errors (declared by interfaces/SUCs but not in catalog) or vice versa.

## Error Handling

- **Inputs missing or schema-invalid** — fail.
- **Interface error not mappable to any catalog entry** — fail with `{ error: "uncategorized_error", interface_id, status_code }`.
- **Two errors share the same code** — fail with `{ error: "duplicate_code", code }`. Codes are stable IDs; collisions break downstream consumers.
- **Compliance framework requires an error class not in catalog** — fail with `{ error: "compliance_gap", framework, required_class }`.

## Definition of Done

1. Every interface error response is mapped to a catalog entry.
2. Every SUC exception_flow is mapped to a catalog entry.
3. Every catalog entry has a unique `code`, valid `category`, valid `http_status`, populated `user_message_default` + `recovery_hint` + `retry_semantics`.
4. Compliance-required entries are present and traced to their framework.
5. `error-catalog.json` validates against the (Phase 2+) `ErrorCatalog` schema.
6. `summary.md` ≤ 150 words.

## Downstream consumers

- `dev/emit-api` (Wave B) — emits consistent error responses across endpoints
- `dev/emit-business-logic` (Wave B) — typed domain errors map to catalog entries
- `dev/emit-worker` (Wave B) — retry-vs-fail decisions driven by `retry_semantics`
- `qa/emit-tests` (Wave B) — generates negative-path tests per catalog entry
- `qa/acceptance-criteria` — exception-path criteria reference catalog codes
- `sec/policy-check` — validates compliance-required entries are present
