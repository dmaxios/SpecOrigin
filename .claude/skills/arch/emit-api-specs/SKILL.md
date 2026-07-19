---
name: arch-emit-api-specs
description: Emit machine-readable API contract files (OpenAPI / AsyncAPI / Protobuf) from arch/interface-contract + system-use-cases + error-catalog + access-control-model.
metadata:
  canonical_name: arch/emit-api-specs
  layer: bridge
  consumes:
  - arch/interface-contract/interfaces.json
  - arch/system-use-cases/system-use-cases.json
  - arch/error-catalog/error-catalog.json
  - sec/access-control-model/access-control.json
  - arch/component-design/component-set.json
  produces:
  - arch/emit-api-specs/index.md
  - arch/emit-api-specs/manifest.json
  kind: capability
  exec: llm
---
# `arch/emit-api-specs`

## When to Use

Use this skill to emit **machine-readable API contract files** from the project's structured interface contracts:

- **OpenAPI 3.x** (`.yaml`) for REST/HTTP endpoints
- **AsyncAPI 3.x** (`.yaml`) for event-driven / message-bus contracts
- **Protocol Buffers** (`.proto`) for gRPC services

Each contract file is a *machine-consumable artifact* downstream tools can use directly: API documentation generators (Redoc, Swagger UI), code generators (openapi-generator, asyncapi-codegen, protoc), API gateways, contract-testing tools (Pact, Schemathesis), and Wave B's `dev/emit-api` for endpoint implementation.

This is a *bridge-layer* skill. It is **inline** (no subagent dispatch — pure transformation from structured spec to structured-format file). Establishes the Wave B contract conventions (manifest shape, audit trail, idempotency-key conventions for re-emission, brief-as-canonical-artifact framing for the subagent-delegated skills that follow).

Position: after all upstream specs (interfaces, SUCs, error-catalog, access-control-model) are complete. Most teams will run this once per release cycle (or on every spec change in CI).

Do **not** use this skill to **author** API contracts. Authoring happens in `arch/interface-contract` (signatures + schemas) + `arch/system-use-cases` (behavior) + `arch/error-catalog` (errors) + `sec/access-control-model` (auth). This skill *renders* those into machine-readable formats.

## Prerequisites

- `parameters.run_id`
- `parameters.interfaces_path` — `InterfaceContracts`
- `parameters.system_use_cases_path` — `SystemUseCaseSet` (descriptions + flow context for endpoint documentation)
- `parameters.error_catalog_path` — `ErrorCatalog` (responses)
- `parameters.access_control_path` — `AccessControlModel` (security schemes)
- `parameters.component_set_path` — `ComponentSet` (tag/group endpoints by owning component)
- `parameters.formats` (optional) — `["openapi", "asyncapi", "protobuf"]`. Default: auto-detect from `interfaces.json` (REST interfaces → OpenAPI; event interfaces → AsyncAPI; gRPC interfaces → Protobuf).
- `parameters.openapi_version` (optional) — `3.0.3 | 3.1.0`. Default `3.1.0`.
- `parameters.asyncapi_version` (optional) — `3.0.0`. Default `3.0.0`.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: OpenAPI Specification 3.x; AsyncAPI Specification 3.0; Protocol Buffers v3 syntax; CloudEvents 1.0 for async-message envelopes (when interfaces declare CloudEvents). REST endpoint emissions follow Microsoft REST API Guidelines + Google API Design Guide where applicable. Full catalog: `docs/methodology/arch-scope.md`.

Procedure:

1. **Group interfaces by protocol.** Walk `interfaces.json#interfaces[]`; partition by `protocol` field:
   - `sync-rest` / `sync-http` → OpenAPI document
   - `async-event` / `pub-sub` → AsyncAPI document
   - `sync-rpc` (gRPC, Thrift, etc.) → Protobuf file(s)
2. **OpenAPI emission** for REST interfaces:
   - One OpenAPI document per *component* (or per logical service grouping)
   - `info` block: title (component name), version (project-config + interface-set hash), description (component responsibility + SUC summary)
   - `tags[]`: one tag per source component, for endpoint grouping
   - `paths[]`: derived from `interface.endpoint_pattern` + `method`
   - `parameters[]`: from `interface.request_schema.path_params` + `query_params` + `headers`
   - `requestBody`: from `interface.request_schema.body` + `content_type`
   - `responses[]`: success response from `interface.response_schema`; error responses derived by joining `interface.error_status_codes[]` to `error-catalog.json` (each error becomes a response with the catalog's `user_message_default` + content schema)
   - `security[]`: derived from `interface.auth_required` mapped to `access-control.json`'s role definitions
   - `components.securitySchemes`: emitted from `access-control.json` (Bearer / OAuth2 / API key per the model)
   - Per-operation: `summary` from interface name; `description` from interface description + linked SUC (preconditions, primary-flow summary, exception flows)
   - Examples: derived from `interface.examples[]` if present; otherwise auto-generated from schema
3. **AsyncAPI emission** for event interfaces:
   - `info`: same pattern as OpenAPI
   - `channels[]`: from `interface.channel_name`
   - `messages[]`: from `interface.message_schema`
   - `operations[]`: publish / subscribe actions per interface
   - `servers[]`: derived from `integrations.json` external bindings (Kafka/NATS/RabbitMQ/SNS/etc.)
   - `components.schemas`: shared schemas
   - When `interface` declares CloudEvents → emit per CloudEvents binding
4. **Protobuf emission** for gRPC interfaces:
   - One `.proto` file per service component
   - `package` from component naming convention
   - Service definitions: from `interface` declarations
   - Message types: from `interface.request_schema` + `interface.response_schema`
   - Error responses: gRPC status codes from `error-catalog`'s `protocol_alternatives.grpc` field
5. **Cross-format consistency.** When the same logical operation is exposed via multiple protocols (REST + gRPC, common for high-traffic systems), emit cross-references in each format's description block pointing at the other(s). Detect via `interface.cross_protocol_alias` field.
6. **Validation.** Run the emitted files through their respective schema validators (OpenAPI 3.x JSON Schema, AsyncAPI parser, protoc) before completion. Validation failures are framework defects (the inputs were inconsistent); emit a failure manifest.
7. **Audit trail.** Each emitted file's footer includes a generated-on timestamp + a SHA-256 of the source interface IDs it covers (for change detection in CI).

**Dispatch mode hint:** *inline*. Pure transformation. Large interface counts (> 50) may benefit from per-component parallelism but typical projects don't need it.

## Outputs

| Output                     | Path                                                                       |
| -------------------------- | -------------------------------------------------------------------------- |
| OpenAPI documents          | `<run-dir>/arch/emit-api-specs/openapi/<component>.openapi.yaml`   |
| AsyncAPI documents         | `<run-dir>/arch/emit-api-specs/asyncapi/<component>.asyncapi.yaml` |
| Protobuf files             | `<run-dir>/arch/emit-api-specs/protobuf/<component>.proto`         |
| Cross-protocol index       | `<run-dir>/arch/emit-api-specs/index.md`                          |
| Bridge manifest            | `<run-dir>/arch/emit-api-specs/manifest.json`                     |
| Summary                    | `<run-dir>/arch/emit-api-specs/summary.md`                        |

`manifest.json` shape (establishes the Wave B contract):

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "arch/emit-api-specs",
  "wave": "B",
  "delegation": "inline",
  "brief_canonical": false,
  "inputs": {
    "interfaces": "<run-dir>/.../interfaces.json",
    "system_use_cases": "<run-dir>/.../system-use-cases.json",
    "error_catalog": "<run-dir>/.../error-catalog.json",
    "access_control": "<run-dir>/.../access-control.json",
    "component_set": "<run-dir>/.../component-set.json"
  },
  "outputs": [{
    "path": "openapi/order-service.openapi.yaml",
    "format": "openapi-3.1.0",
    "canonical": true,
    "component_id": "CMP-0001",
    "source_interface_ids": ["IFC-0001", "IFC-0002", "IFC-0007"],
    "source_hash": "sha256:...",
    "validation": "pass"
  }],
  "stats": {
    "interfaces_processed": 23,
    "openapi_documents": 5,
    "asyncapi_documents": 2,
    "protobuf_files": 1,
    "total_endpoints": 47,
    "total_messages": 11,
    "errors_referenced": 18,
    "security_schemes_emitted": 3
  }
}
```

Note the `delegation: "inline"` + `brief_canonical: false` fields — these are the **Wave B contract markers** that distinguish this skill from the subagent-delegating Wave B skills (where `delegation: "subagent"` + `brief_canonical: true`).

`summary.md` is ≤ 150 words: format counts, endpoint count, error coverage, security scheme list, validation results.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Interface declares protocol not in `formats`** — emit warning in manifest; skip that interface; continue.
- **Interface error_status_code not in error-catalog** — fail with `{ error: "orphan_error_reference", interface_id, status_code }`.
- **Interface auth_required not in access-control-model** — fail with `{ error: "orphan_auth_role", interface_id, role }`.
- **Emitted file fails validator** — fail with `{ error: "validation_failed", format, file, validator_output }`. Includes validator stderr so the upstream spec gap can be diagnosed.
- **Empty interfaces** — emit empty index + summary; do not fail.

## Definition of Done

1. Every interface in `interfaces.json` results in either an emitted-spec entry or an explicit skip-with-reason in the manifest.
2. Every error_status_code referenced by an interface maps to an error-catalog entry.
3. Every auth_required value referenced by an interface maps to an access-control-model role.
4. Every emitted file passes its format's schema validator.
5. Each emitted file's footer includes generated-on timestamp + source SHA-256.
6. `index.md` lists every emitted file + its source interfaces.
7. Quality gate (`arch/governance-check`) can verify: every interface has a corresponding entry; every emitted file validates.

## Wave B contract this skill establishes

This is **the first Wave B skill**. Conventions it establishes (that subsequent Wave B emit-* skills inherit):

| Convention | Value here | Why |
| --- | --- | --- |
| **Manifest field `wave`** | `"B"` | Distinguishes Wave-B bridge skills from Wave-A renderers |
| **Manifest field `delegation`** | `"inline"` (here) vs `"subagent"` (most Wave B) | Pure-transformation skills are inline; iterative-emission skills delegate |
| **Manifest field `brief_canonical`** | `false` here; `true` for subagent-delegated | When `true`, `brief.md` is the canonical artifact (downstream subagent emits the implementation); when `false`, the emitted files are canonical |
| **Per-output `source_hash`** | sha256 of input interface IDs | Enables CI to detect when emitted specs are stale relative to source |
| **Validation gate** | Mandatory; fail on validator failure | Wave B output is *machine-consumable*; passing the validator is non-negotiable |
| **Audit trail** | Footer in each emitted file with generated-on + source-hash | Downstream tools (gateways, code generators) can verify they're consuming current specs |

Subsequent Wave B skills (`dev/emit-api`, `dev/emit-business-logic`, `dev/emit-worker`, etc.) inherit this manifest shape and contract structure. The next Wave B skill — `dev/scaffold-project` — is the second inline skill before the subagent-delegated ones start.

## Downstream consumers

- API documentation tooling (Redoc, Swagger UI, AsyncAPI Studio) — directly consumes emitted specs
- Code generators (openapi-generator, asyncapi-codegen, protoc) — generate clients + servers
- `dev/emit-api` (Wave B subagent skill) — the subagent's brief includes these specs as the canonical contract to implement against
- `qa/emit-tests` (Wave B subagent skill) — uses specs for contract-testing tests (Schemathesis-style)
- API gateways (Kong, Tyk, Apigee) — load specs as routing config
