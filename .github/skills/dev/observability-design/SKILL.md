---
name: dev-observability-design
description: Define logging, metrics, and tracing requirements derived from fitness functions and component responsibilities.
metadata:
  canonical_name: dev/observability-design
  produces:
  - dev/observability-design/design.json
  - dev/observability-design/schema/
  promotes_to: observability
  kind: capability
  exec: llm
---
# `dev/observability-design`

## When to Use

Use this skill once per project (and on revisions when the architecture or fitness specs change) to author the `ObservabilityDesign`: what gets logged at what level, which metrics are emitted, how distributed tracing is propagated, what dashboards/alerts the operations team relies on.

Do **not** use this skill to author actual logging/metrics code — that's downstream. Don't use it to evaluate observability of a running system — that's an audit, not a design.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.component_set_path` — `ComponentSet`.
- `parameters.fitness_specs_path` — `FitnessSpecs`. Fitness functions with `measurement_method: runtime-monitor` map directly to metrics.
- `parameters.interfaces_path` (optional) — `InterfaceContracts`. Async contracts often warrant span-on-emit and span-on-consume tracing.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary references: OpenTelemetry semantic conventions; Google SRE Book (logs/metrics/traces; SLI/SLO/SLA); USE method (Brendan Gregg) and RED method (Tom Wilkie). Full catalog: `docs/methodology/dev-scope.md` (aggregate-citation approach for dev/).

Procedure:

1. **Logging design:**
   - Format: structured JSON (one event per line); never multi-line / pretty-printed.
   - Required fields per event: `ts`, `level`, `service`, `correlation_id`, `event` (event-type id), plus event-specific structured fields.
   - Level discipline:
     - `debug` — developer-only; never enabled in production by default.
     - `info` — significant events worth keeping (request received, mutation persisted).
     - `warn` — recoverable issues (retried network call, fallback path used).
     - `error` — terminal failures requiring investigation.
   - Redaction rules: PII fields per `arch/data-model.json` entities tagged sensitive (supplier contact email/phone, customer addresses, etc.) are never logged in plaintext; emit field name + redacted marker.
2. **Metrics design (RED for request-driven; USE for resource-driven):**
   - Per HTTP/gRPC interface (RED): Rate, Errors, Duration. Counters + histograms.
   - Per resource (USE): Utilization, Saturation, Errors. Gauges + counters.
   - Per fitness function with `measurement_method: runtime-monitor`: declare the metric name + dimensions explicitly; the metric *is* the fitness check.
   - Metric naming: `<service>.<subject>.<verb>.<unit>` (`simplestock.inventory.receive.duration_ms`).
3. **Tracing design (OpenTelemetry-aligned):**
   - Span per inbound request at every component boundary.
   - Span per outbound dependency call (other components, external integrations, database queries).
   - Async commands carry the parent trace context in the message envelope (per CloudEvents `traceparent`).
   - Sampling: head-based at the entry point; default 10% for production traffic, 100% for errors and slow requests.
4. **Dashboard / alert seed:**
   - One dashboard per component (RED metrics + key business metrics).
   - One alert per `block`-severity fitness function (e.g. p99 latency exceeded → page).
   - Document the alert routing (paging vs. ticket) at the policy level; concrete on-call rotation is an operations concern.

**Dispatch mode hint:** *light*. Structured authoring against the architecture.

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Observability design  | `<run-dir>/dev/observability-design/design.json`         |
| Metric / log schema   | `<run-dir>/dev/observability-design/schema/`             |
| Summary               | `<run-dir>/dev/observability-design/summary.md`          |

`design.json` shape: `{ run_id, generated_at, logging: {...}, metrics: [{name, type, dimensions, source_fitness_id?}], tracing: {...}, dashboards_alerts_seed: [...] }`.

The `schema/` subdirectory contains JSON Schema definitions for log event shapes (one schema per `event` type that has structured fields).

## Error Handling

- **Component set or fitness specs missing** — fail.
- **A `block`-severity fitness function with `measurement_method: runtime-monitor` has no corresponding metric** — fail (coverage gap).
- **PII fields not classified in the data model** — emit design but flag the gap in summary; the redaction rule cannot apply without classification.

## Definition of Done

1. Logging design covers format, required fields, level discipline, redaction.
2. Every `block`-severity runtime-monitored fitness function maps to a declared metric.
3. Tracing design covers every component boundary and every outbound call.
4. Dashboard and alert seed enumerate at minimum one entry per component + one alert per `block`-severity fitness function.
5. `summary.md` is ≤ 200 words.
