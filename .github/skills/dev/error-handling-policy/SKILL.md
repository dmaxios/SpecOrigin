---
name: dev-error-handling-policy
description: Codify structured error patterns aligned to interface contracts and observability design.
metadata:
  canonical_name: dev/error-handling-policy
  produces:
  - dev/error-handling-policy/policy.json
  kind: capability
  exec: llm
---
# `dev/error-handling-policy`

## When to Use

Use this skill once per project (and on revisions when the architecture's interface surface changes materially) to author the `ErrorHandlingPolicy`: structured error shape, when to throw vs. return, retry/circuit-breaker placement, error-to-log mapping, user-visible error semantics. The policy aligns with `arch/interface-contract` errors and `arch/integration-design` retry policies — those declare the *contract surface*; this skill codifies *the implementation discipline*.

Do **not** use this skill to author actual error-handling code or middleware — that's downstream tooling.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.languages[]` — primary language(s); influences exception vs. result-type idioms.
- `parameters.interfaces_path` — `InterfaceContracts`. Contract `errors[]` arrays anchor the user-visible error surface.
- `parameters.integrations_path` (optional) — `IntegrationDesigns` for retry/circuit-breaker context.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary references: *Effective Java* item 69 (exceptions for exceptional conditions); RFC 7807 (Problem Details for HTTP APIs); Result/Either monads (functional traditions). Full catalog: `docs/methodology/dev-scope.md` (aggregate-citation approach for dev/).

Procedure:

1. **Structured error shape.** Define the universal error envelope used internally:
   - `code` — stable string id (`INVENTORY_INSUFFICIENT_STOCK`); maps to interface contracts' `errors[].code`.
   - `message` — human-readable; not used for control flow.
   - `cause` — optional inner error or exception (preserved for diagnostics; not exposed to users).
   - `context` — structured key-value of relevant state (no secrets, no PII).
   - `correlation_id` — propagated through the request for trace correlation.
   - `severity` — `recoverable | terminal`.
2. **Throw vs. return:**
   - Result/Either-style (Rust `Result`, Go's tuple-return, TypeScript's `Result<T, E>` where idiomatic): for *expected* error cases — those listed in interface contracts.
   - Exceptions: for *unexpected* errors (programming bugs, infrastructure failures). Caught at the outermost layer and converted to the structured envelope.
3. **Retry / circuit-breaker placement:**
   - At the *integration boundary* (per `IntegrationDesigns` policies); never inside business-logic components.
   - Idempotency required for any retried operation (consistent with `arch/interface-contract` `idempotency: required`).
4. **Error-to-log mapping** (interaction with `dev/observability-design`):
   - Recoverable errors at boundary: log at `warn` with full context.
   - Terminal errors: log at `error` with full stack trace.
   - User input errors: log at `info` (high volume; do not pollute `warn`/`error`).
5. **User-visible error semantics:**
   - HTTP APIs follow RFC 7807 Problem Details (when language ecosystem supports).
   - Internal-only contracts use the structured envelope directly.
   - Never expose internal stack traces, file paths, or third-party error details to end users.
6. **Cross-cutting concerns:**
   - Audit-log writes for security-sensitive errors (auth failures, authz denials).
   - PII redaction in error messages and context (works with `sec/policy-check`'s data-classification work).

**Dispatch mode hint:** *light*. Structured authoring.

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Error-handling policy | `<run-dir>/dev/error-handling-policy/policy.json`        |
| Code-shape examples   | `<run-dir>/dev/error-handling-policy/examples/`          |
| Summary               | `<run-dir>/dev/error-handling-policy/summary.md`         |

`policy.json` shape: `{ run_id, generated_at, structured_error_shape, throw_vs_return, retry_placement, error_to_log_mapping, user_visible_semantics, cross_cutting }`.

The `examples/` subdirectory contains short language-specific snippets demonstrating the structured envelope and the throw-vs-return rule per language in scope. Snippets are *illustrative*, not enforceable.

## Error Handling

- **No language specified** — fail.
- **Interfaces missing** — fail (the policy anchors on contract errors).
- **Conflicting integration retry policies** (e.g. one boundary specifies retry-everything, another specifies fail-fast) — emit policy with both surfaces and flag the inconsistency for `dev/governance-check`.

## Definition of Done

1. Policy covers all six domains in the procedure above.
2. Structured error shape names every required field with type and purpose.
3. Throw-vs-return rules are language-specific (each named language has clear guidance).
4. User-visible semantics include both internal and external error surfaces.
5. `summary.md` is ≤ 200 words.
