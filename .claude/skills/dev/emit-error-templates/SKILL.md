---
name: dev-emit-error-templates
description: Emit per-language error-class templates / base classes / error-handling middleware from dev/error-handling-policy + arch/error-catalog. Inline.
metadata:
  canonical_name: dev/emit-error-templates
  layer: bridge
  consumes:
  - dev/error-handling-policy/policy.json
  - arch/error-catalog/error-catalog.json
  - arch/interface-contract/interfaces.json
  produces:
  - dev/emit-error-templates/brief.md
  - dev/emit-error-templates/manifest.json
  kind: capability
  exec: deterministic
---
# `dev/emit-error-templates`

## When to Use

Use this skill to emit **per-language error-class templates** — the base error class hierarchy, error-handling middleware (HTTP / RPC), retry-decision helpers, and RFC 9457 problem-detail serializers — that downstream `dev/emit-*` skills throw + catch.

Inline (no subagent) because error-class emission is templated from `arch/error-catalog` + `dev/error-handling-policy`. Each catalog entry has fixed metadata (code, http_status, retry_semantics); the language-specific projection is mechanical.

Position: after `arch/error-catalog` + `dev/error-handling-policy`. Often runs alongside `dev/emit-lib` (which emits the typed error classes themselves); this skill emits the *templates* (middleware, serializers, retry helpers) that *use* those classes.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source error catalog** — `arch/error-catalog/error-catalog.json` entries: `code`, `http_status`, `retry_semantics`, `severity`, `user_message`, `developer_message`
2. **Source policy** — `dev/error-handling-policy/policy.json` declares uncaught-error fallback, logging interaction, retry strategy, exposure policy (internal vs external messaging)
3. **Source interfaces** — `arch/interface-contract/interfaces.json` for which interfaces require HTTP error mapping vs gRPC mapping vs message-bus error envelope
4. **Tech-stack context** — language + framework: Node-TS (Express middleware / Fastify hooks / Hono error handler), Python (Starlette / Flask exception_handler / Django middleware), Rust (axum / actix error responders), Java (Spring `@ControllerAdvice`), .NET (`IExceptionHandler`)
5. **Overlap with `dev/emit-lib`** — `dev/emit-lib` emits the typed error *classes* from the catalog. This skill emits the *templates* (middleware, serializers, retry helpers). Re-run order: `emit-lib` first, then this skill imports + uses those classes.

## Emission procedure

1. **HTTP error middleware** — per HTTP-interface-bearing framework, emit error-handling middleware that:
   - Catches uncaught exceptions
   - Maps typed errors (from `dev/emit-lib`) to HTTP responses per `error-catalog.http_status`
   - Serializes per RFC 9457 (`application/problem+json`) with `type`, `title`, `status`, `detail`, `instance`, `code`
   - Hides developer-message in production per `policy.exposure_policy`; uses `user_message` for external
   - Logs the error per `dev/observability-design` (correlation-id + redaction-aware)
   - Sets `Retry-After` header for retryable errors per `retry_semantics`
2. **gRPC / RPC error mapping** — for gRPC interfaces, emit a `status.Status`-mapper that translates typed errors to gRPC status codes + details (`google.rpc.ErrorInfo`); for JSON-RPC, emit a similar mapper to `{ code, message, data }`.
3. **Retry helper** — emit a reusable retry helper / decorator / aspect that:
   - Reads `retry_semantics` from the thrown error
   - Applies exponential backoff with jitter per `policy.retry_strategy`
   - Honors max-retry caps; emits `RetryExhaustedError` after limit
4. **Message-bus envelope error path** — for async / event-driven interfaces, emit a poison-message routing template (DLQ-bound; emits structured error event per `dev/observability-design`)
5. **Test scaffolding** — emit basic unit tests asserting status-code mapping per catalog entry; verifies serializer shape against RFC 9457 expectations

## Outputs

| Output              | Path                                                              |
| ------------------- | ----------------------------------------------------------------- |
| Canonical brief     | `<run-dir>/dev/emit-error-templates/brief.md`            |
| Bridge manifest     | `<run-dir>/dev/emit-error-templates/manifest.json`       |
| Summary             | `<run-dir>/dev/emit-error-templates/summary.md`          |
| HTTP middleware     | `<scaffold-project>/...` (per framework)                          |
| RPC mappers         | `<scaffold-project>/...` (per protocol)                           |
| Retry helper        | `<scaffold-project>/...` (per language)                           |
| Bus error template  | `<scaffold-project>/...` (when async interfaces present)          |

Manifest follows inline Wave B contract.

## Quality gates

- **brief_completeness_check** — all 5 sections; error-catalog + policy + interfaces resolvable
- **emission_consistency_check** — every error in catalog has a status-code mapping path; RFC 9457 serializer covers all required fields; retry-helper respects all `retry_semantics` values present in catalog; exposure-policy redacts developer-message in production paths

## Definition of Done

1. `brief.md` populated
2. HTTP middleware emitted per HTTP framework
3. RPC mappers emitted per RPC protocol
4. Retry helper emitted
5. Bus error template emitted when async interfaces exist
6. Test scaffolding emitted
7. Quality gates ran
