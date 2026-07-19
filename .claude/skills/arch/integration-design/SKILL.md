---
name: arch-integration-design
description: Design external integration patterns — sync/async, retry, idempotency, error semantics — for boundary interfaces.
metadata:
  canonical_name: arch/integration-design
  produces:
  - arch/integration-design/integrations.json
  kind: capability
  exec: llm
---
# `arch/integration-design`

## When to Use

Use this skill when the requirement set or component design surfaces interactions with **external systems** (third-party APIs, partner systems, B2B exchanges, vendor-managed services). It elaborates each external boundary interface with the resilience patterns the system needs: retry/backoff, idempotency strategy, timeout, circuit-breaking, error semantics, and webhook/callback design.

Do **not** use this skill on internal component edges — those are covered by `arch/interface-contract`. This skill is specifically for the trust-boundary edges where SpecOrigin doesn't own the other side.

## Prerequisites

- `parameters.component_set_path` — `ComponentSet`.
- `parameters.interfaces_path` — `InterfaceContracts` (this skill consumes contracts where `boundary: external`).
- `parameters.requirements_path` — `RequirementsSet` (external integrations should trace to requirements that introduced them).
- `parameters.run_id` — active run id.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §2 (Designing software architecture; integration patterns). Full catalog + supplementary references (*Release It*, Enterprise Integration Patterns, CloudEvents spec): `docs/methodology/arch-scope.md`. Patterns applied: circuit breaker, retry with exponential backoff, idempotency keys, dead-letter queues, the saga pattern for distributed coordination, the outbox pattern for at-least-once event publishing.

Procedure:

1. **Identify external boundaries.** From `interfaces.json`, filter contracts where `boundary: external`. Each becomes one integration design entry.
2. **For each boundary, characterize the failure modes:**
   - Latency: typical / p99 / worst-case observed by the external system.
   - Availability: SLA stated by the vendor (or a conservative estimate).
   - Idempotency: does the external API support idempotency keys natively?
   - Error semantics: structured (HTTP status + JSON body) or opaque (textual)?
3. **Author the resilience design:**
   - `id` — `INT-<NNNN>`.
   - `interface_id` — back-reference.
   - `external_system` — name of the external system.
   - `failure_modes[]` — the characterization above.
   - `retry_policy` — `{ strategy: "exponential" | "linear" | "none", max_attempts, base_delay_ms, max_delay_ms, jitter: bool }`. None is allowed; document why.
   - `timeout_ms` — request timeout for sync; queue-time-to-live for async.
   - `idempotency_strategy` — `client-key | natural-key | sequence-number | not-required`. Justify if `not-required`.
   - `circuit_breaker` — `{ enabled: bool, failure_threshold, recovery_window_ms }`. Required for sync boundaries with downstream-criticality.
   - `error_mapping` — table of external error codes → internal semantic (`retry | fail | escalate`).
   - `compensation` — for async commands, how is a failed downstream operation rolled back? `manual | automated-saga | not-applicable`.
   - `webhook_design` (when applicable) — verification mechanism (HMAC signature, shared secret, mutual TLS), replay-protection (timestamp + nonce), idempotency strategy on receipt.
4. **Cross-reference fitness functions.** When `arch/fitness-spec` has produced fitness functions for these boundaries (latency thresholds, error budgets), the integration design's resilience parameters must satisfy them. Surface mismatches as defects rather than silently overriding.
5. **Vendor-lock-in marker.** When the integration design depends on a vendor-specific SDK, idempotency-key format, or webhook signing scheme, flag with `vendor_specific: true` and recommend an `arch/decision-record` for the lock-in tradeoff.

**Dispatch mode hint:** *heavy* — each integration is its own design problem with significant input context.

## Outputs

| Output                | Path                                                                  |
| --------------------- | --------------------------------------------------------------------- |
| Integration designs   | `<run-dir>/arch/integration-design/integrations.json`        |
| Summary               | `<run-dir>/arch/integration-design/summary.md`               |

`integrations.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "integrations": [{
    "id": "INT-0001", "interface_id": "IFC-0042",
    "external_system": "MicrosoftGraph",
    "failure_modes": [],
    "retry_policy": { "strategy": "exponential", "max_attempts": 3, "base_delay_ms": 200, "max_delay_ms": 5000, "jitter": true },
    "timeout_ms": 5000,
    "idempotency_strategy": "client-key",
    "circuit_breaker": { "enabled": true, "failure_threshold": 5, "recovery_window_ms": 30000 },
    "error_mapping": [],
    "compensation": "not-applicable",
    "webhook_design": null,
    "vendor_specific": true
  }]
}
```

## Error Handling

- **Boundary interface lacks idempotency strategy and is async** — fail with `{ error: "async_no_idempotency" }`. Async + non-idempotent is a known anti-pattern.
- **Sync boundary without timeout** — fail with `{ error: "no_timeout" }`. Unbounded sync calls are a known anti-pattern.
- **Webhook design missing replay protection** — fail with `{ error: "webhook_no_replay_protection" }`. Webhooks without replay-protection are exploitable.

## Definition of Done

1. Every external boundary interface has a corresponding integration design entry.
2. Every async integration has an idempotency strategy and (when applicable) a compensation strategy.
3. Every sync integration has a timeout and (for downstream-critical) a circuit breaker.
4. Vendor-specific integrations are flagged for ADR review.
5. `integrations.json` validates against the (Phase 2+) `IntegrationDesigns` schema.
6. `summary.md` is ≤ 200 words and lists integration count, vendor-locked count, and the boundary interfaces that lack a fitness function (governance pickup).
