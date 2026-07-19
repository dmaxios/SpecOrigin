---
name: dev-emit-observability-config
description: Emit OpenTelemetry SDK config + structured logger config + dashboard-as-code from dev/observability-design. Inline (templated transformation; no subagent).
metadata:
  canonical_name: dev/emit-observability-config
  layer: bridge
  consumes:
  - dev/observability-design/design.json
  - dev/observability-design/schema/
  - arch/component-design/component-set.json
  - arch/fitness-spec/fitness-specs.json
  produces:
  - dev/emit-observability-config/brief.md
  - dev/emit-observability-config/manifest.json
  kind: capability
  exec: deterministic
---
# `dev/emit-observability-config`

## When to Use

Use this skill to emit **executable observability config** — OpenTelemetry SDK initialization, structured logger config, log-event JSON Schema files, Prometheus / OpenMetrics scrape config, Grafana / similar dashboard-as-code JSON, alert rules (Prometheus AlertManager / Grafana Alerting / Datadog monitors).

Inline (no subagent) because observability-config emission is a deterministic transformation from `dev/observability-design`. The design declares *what* gets logged / measured / traced; this skill emits the SDK config that *implements* it in framework-conventional locations.

Position: after `dev/scaffold-project` (target tree exists) and `dev/observability-design` (the design is authored). Often runs in parallel with `dev/emit-lint-config` and `dev/emit-dependency-config`.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source design** — `dev/observability-design/design.json` declares logging, metrics, tracing, dashboards/alerts seed
2. **Source schemas** — `dev/observability-design/schema/` per-event JSON Schemas drive structured logger validation config
3. **Source components** — `arch/component-design/component-set.json` enumerates components; one logger / tracer / metric scope per component
4. **Source fitness specs** — `arch/fitness-spec/fitness-specs.json` declares which fitness functions have `measurement_method: runtime-monitor`; these map directly to emitted metric definitions + alert rules
5. **Tech-stack context** — per-language OpenTelemetry SDK: `@opentelemetry/sdk-node` (Node), `opentelemetry-api` + `opentelemetry-sdk` (Python), `opentelemetry-otlp` (Rust), `io.opentelemetry:opentelemetry-sdk` (Java), `OpenTelemetry.SDK` (.NET); per-language structured logger: `pino` (Node), `structlog` (Python), `tracing` (Rust), `slf4j` + `logback` (Java), `Serilog` (.NET)
6. **Dashboard / alert tooling** — Grafana JSON dashboard schema (default); Datadog monitors-as-code (when tech profile pins Datadog); CloudWatch (when AWS); Azure Monitor (when Azure); etc.

## Emission procedure

1. **Per language**, emit OpenTelemetry SDK initialization in framework-conventional location:
   - Node — `src/observability/telemetry.ts` exporting an `initTelemetry()` function called from app entry; uses `@opentelemetry/sdk-node` with OTLP exporter; resource attrs include `service.name`, `service.version`, `deployment.environment`
   - Python — `app/observability/telemetry.py`; uses `opentelemetry-sdk` + `opentelemetry-exporter-otlp`; auto-instrumentation for `requests`, `flask`/`fastapi`, `psycopg2`, etc. wired in
   - Rust — `src/observability/telemetry.rs`; uses `tracing-opentelemetry` + `opentelemetry-otlp`
   - Java — `src/main/java/.../Observability.java`; uses `opentelemetry-sdk-autoconfigure` with `OTEL_EXPORTER_OTLP_ENDPOINT` env
   - .NET — `Observability.cs`; uses `OpenTelemetry.Extensions.Hosting` with `AddOpenTelemetry()`
   Sampling matches `design.json.tracing.sampling` (head-based 10% default, 100% errors).
2. **Per language**, emit structured logger config:
   - Node — `pino` config with `redact` paths per `design.json.logging.redaction`, `messageKey: "event"`, `formatters.level` for severity ordering; `pino-pretty` only in dev
   - Python — `structlog.configure(...)` with JSONRenderer + RedactingProcessor per redaction paths; `level: INFO` default, debug only with `DEBUG=true` env
   - Rust — `tracing-subscriber` JSON layer + redacting filter
   - Java — `logback-spring.xml` with `JsonLayout` + masking patterns
   - .NET — `Serilog` `Enrich.WithProperty(...)` + JSON formatter + `Filter.ByExcluding` for redaction
   Every component in `components.json` gets a child logger / span scope; correlation-id propagation per design
3. **Log-event JSON Schema** — copy each schema from `design.json/schema/` into `<scaffold-project>/observability/log-events/<event>.schema.json`; emit a tiny runtime validator wired into the logger pipeline (dev mode) so malformed events fail loud during development
4. **Metrics** — for every metric in `design.json.metrics[]`, emit a metric declaration:
   - Node — module `src/observability/metrics.ts` exporting `counter`, `histogram`, `gauge` instances with the declared name + dimensions
   - Python — `meter = metrics.get_meter("...")` + `meter.create_counter(...)` etc.
   - Per-component metric scope: one meter per component name from `components.json`
5. **Prometheus scrape config (optional)** — when tech profile declares Prometheus, emit `prometheus.yml` `scrape_configs[]` for each component's `/metrics` endpoint
6. **Dashboard-as-code** — per `design.json.dashboards_alerts_seed`:
   - One Grafana dashboard JSON per component, in `<scaffold-project>/observability/dashboards/<component>.json`
   - Panels populated for RED (rate / errors / duration) + USE (utilization / saturation / errors) plus business metrics from fitness specs
   - Variables / templating for `environment`, `service`
7. **Alert rules** — per `design.json.dashboards_alerts_seed.alerts[]`:
   - Prometheus AlertManager YAML (default) — `groups[].rules[]` with `alert`, `expr`, `for`, `labels.severity`, `annotations.summary`
   - One alert per `block`-severity fitness function with `measurement_method: runtime-monitor`
   - Severity → routing label: `page` vs `ticket` per design

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-observability-config/brief.md`                |
| Bridge manifest    | `<run-dir>/dev/emit-observability-config/manifest.json`           |
| Summary            | `<run-dir>/dev/emit-observability-config/summary.md`              |
| OTel SDK config    | `<scaffold-project>/.../telemetry.<ext>` (per language)                    |
| Logger config      | `<scaffold-project>/.../logger.<ext>` (per language)                       |
| Log-event schemas  | `<scaffold-project>/observability/log-events/*.schema.json`                |
| Metric declarations | `<scaffold-project>/.../metrics.<ext>` (per language)                     |
| Dashboards (JSON)  | `<scaffold-project>/observability/dashboards/*.json`                       |
| Alert rules        | `<scaffold-project>/observability/alerts/alerts.yaml`                      |

Manifest follows the inline Wave B contract (`delegation: "inline"`, `brief_canonical: false`). Each output records `format: "source-<lang>"` or `"config-<tool>"` or `"dashboard-grafana"` etc., `canonical: true`, `downstream_derived: false`, `source_inputs`, `source_hash`.

## Quality gates

- **brief_completeness_check** — all 6 brief sections; `design.json` + `components.json` + `fitness-specs.json` resolvable
- **emission_consistency_check** — every component has a logger + tracer scope; every metric in `design.json` is declared in code; every log-event schema present; every dashboard component covered; every `block`-severity runtime-monitored fitness function has an alert rule
- **redaction_coverage_check** — every PII path in `design.json.logging.redaction` is reflected in the emitted logger config; no PII field silently absent

## Definition of Done

1. `brief.md` populated
2. OpenTelemetry SDK init emitted per language
3. Structured logger config emitted with redaction + leveling
4. Log-event JSON Schemas present
5. Metric declarations match `design.json.metrics[]`
6. Dashboards emitted per component
7. Alert rules emitted per `block`-severity runtime-monitored fitness function
8. Re-runs idempotent per `source_hash`
9. Quality gates ran

