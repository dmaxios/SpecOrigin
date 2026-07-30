---
name: re-reverse-engineering
description: Extract implicit requirements from an existing source-code base — observed behaviors, contracts, and constraints that documentation does not capture.
metadata:
  canonical_name: re/reverse-engineering
  reads_workspace: true
  produces:
  - re/reverse-engineering/coverage.json
  - re/reverse-engineering/requirements.json
  - re/reverse-engineering/signals.json
  promotes_to: requirements
  kind: capability
  exec: llm
---
# `re/reverse-engineering`

## When to Use

Use this skill in **brownfield projects** where source code exists but documentation is incomplete. The skill harvests *implicit requirements* — capabilities, contracts, error semantics, and constraints — that the codebase enforces but no document states. These are emitted as RequirementsSet entries with `source_origin: reverse_engineered`, alongside (not instead of) entries from `re/extract-requirements`.

Typical positions:

- Sibling to `re/extract-requirements` when source code is in scope. Both run in parallel; outputs merge into one set downstream.
- Standalone for a *behavior-audit* run (e.g. "what does the current system actually do?"), without textual extraction.
- After a new module or service has been added that is not yet documented; rerun against the changed source set.

Skip this skill when the project is fully greenfield (no code exists yet) or when the existing code is out of scope for the current run (e.g. only a new module is being designed).

This skill performs **reverse engineering** (BABOK v3 §10.31), not testing or static analysis for security defects (those are `qa/*` and `sec/sast-wrapper` respectively).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.source_code_path` — path to the source-code root to analyze (directory). Required.
- `parameters.tech_profile_path` (optional) — effective tech profile from `resolve-project-profiles.ts`. When present, the skill uses language hints + framework-specific extraction strategies declared by the profile.
- `parameters.scope_filter` (optional) — list of glob patterns (`**/*.java`, `src/api/**`) to narrow the analysis. Default: scan everything under `source_code_path`.
- `parameters.depth` (optional, default `standard`) — `light | standard | deep`. Controls per-file LLM analysis time vs. coverage; see §Methodology.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: BABOK v3 §10.31 (Reverse Engineering) + IEEE-1219 (Software Maintenance). IREB CPRE-FL does not cover reverse engineering — see the rationale in `docs/methodology/re-scope.md`. The skill is **LLM-driven for v1**; v2+ will add language-aware AST parsing as a deterministic pre-pass (mirrors how `sec/sast-wrapper` started as a thin wrapper and grew structural sophistication).

### Two-stage extraction

**Stage 1 — Structural signals (deterministic where possible).**

Walk the codebase and extract structural artifacts that downstream LLM analysis can reason about:

| Signal kind        | What to capture                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `interface`        | Public APIs (HTTP routes, gRPC services, exported functions/methods); name, parameters, return shapes. |
| `entity`           | Persisted domain entities (DB models, ORM classes, schema definitions); fields and types.              |
| `state-machine`    | Explicit state transitions (status enums, workflow definitions, finite-state libraries).               |
| `policy`           | Authorization checks, validation rules, rate limits, retry/timeout configurations.                     |
| `integration`      | Outbound calls to external systems (HTTP clients, message queues, third-party SDKs).                   |
| `configuration`    | Environment-driven behavior (feature flags, region pinning, license modes).                            |
| `error-semantics`  | Exception types, error codes, retry/idempotency declarations.                                          |

For v1, this stage uses **simple grep/glob patterns + file structure traversal**. For v2+, plug in language-aware tooling per tech profile (e.g. `java-parser` for `jvm-spring-boot`, `ts-morph` for `typescript`, `rustc --emit=metadata` for `rust`).

**Stage 2 — Implicit requirement synthesis (LLM judgment).**

For each structural signal cluster, synthesize zero or more requirement entries. The LLM is given:
- The signal cluster (e.g. all interfaces under `src/api/orders/`).
- The tech profile (when present), so domain language is calibrated.
- A small slice of the surrounding code for context.

The LLM produces RequirementsSet entries with these specific fields:

- `id` — `RE-RE-<NNNN>` (allocated sequentially within the reverse-engineered subset; the `RE` prefix matches `re/extract-requirements`'s scheme; the `RE-RE` doubled segment marks reverse-engineered origin).
- `text` — single sentence stating the observed capability or constraint, *not* the implementation. ("The system rejects orders below $10 with HTTP 400 and message code `min-order-violation`." — not "The `validateOrder` function checks `total >= 10`.")
- `kind` — one of `functional` | `non-functional` | `constraint` | `interface` (same as extract-requirements).
- `priority` — defaults to `should` (observed-behavior priority is unknown; surface in `notes`).
- `source_ref` — `{ path, locator }` where locator is `<file>:<line-range>` or `<file>:<symbol>`.
- `source_origin` — `reverse_engineered` (controlled vocabulary value; `extract-requirements` uses `document`).
- `rationale` — short statement of *why* this is a requirement, not just a code fact.
- `notes` — caveats: "behavior may be incidental, not intentional"; "no test coverage for this path"; "appears in 2 places with different thresholds".
- `confidence` — `high` (core invariant, multi-call-site), `medium` (single call site, plausible), `low` (incidental, possibly accidental).

### Depth modes

| Depth      | Behavior                                                                                                       |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| `light`    | Stage 1 only emits `interface` + `entity` + `policy`. Stage 2 caps at 1 requirement per signal cluster.        |
| `standard` | All signal kinds. Stage 2 caps at 3 requirements per cluster. Default.                                          |
| `deep`     | All signal kinds; stage 2 produces unbounded entries per cluster, with cross-cluster correlation analysis.     |

**Dispatch mode hint:** *heavy* on any non-trivial codebase. Subagent dispatch with parallel replicas pays off when the source tree partitions cleanly by module.

## Outputs

| Output                          | Path                                                                  |
| ------------------------------- | --------------------------------------------------------------------- |
| Reverse-engineered requirements | `<run-dir>/re/reverse-engineering/requirements.json`         |
| Structural signal map           | `<run-dir>/re/reverse-engineering/signals.json`              |
| Coverage report                 | `<run-dir>/re/reverse-engineering/coverage.json`             |
| Summary                         | `<run-dir>/re/reverse-engineering/summary.md`                |

`requirements.json` shape mirrors `re/extract-requirements/requirements.json` so downstream skills (`re/validate-requirements`, `re/business-use-cases`, `re/quality-scorer`) consume both transparently. Differentiation is via `source_origin`.

`signals.json` records the Stage-1 extraction so it can be audited or re-used:

```json
{
  "run_id": "...",
  "scanned_at": "ISO-8601",
  "source_code_path": "...",
  "tech_profile": "<name-or-null>",
  "signals": [
    { "id": "SIG-0001", "kind": "interface",
      "location": "src/api/orders.ts:12-48",
      "summary": "POST /orders endpoint; required body { items[], userId }; returns 201 + order id.",
      "depth": "standard" }
  ],
  "tally": { "interface": 0, "entity": 0, "state-machine": 0,
             "policy": 0, "integration": 0, "configuration": 0, "error-semantics": 0 }
}
```

`coverage.json` reports which files were analyzed and which were skipped (binary, generated, vendored, beyond depth caps):

```json
{
  "scanned_files": 0, "skipped_files": 0,
  "scan_lines": 0, "scan_duration_seconds": 0,
  "skipped_paths_sample": ["..."]
}
```

## Error Handling

- **Source path missing** — fail with `{ error: "source_code_not_found", path }`.
- **Source path empty** — fail with `{ error: "source_code_empty" }`. A behavior audit on no code is meaningless.
- **Unsupported language** (when `tech_profile` declares one but no extraction strategy exists) — proceed with language-agnostic Stage 1 (file structure + grep heuristics) and record a degraded-confidence note in `summary.md`. Do not fail; partial value is better than none.
- **Input cap exceeded** — fail with `{ error: "input_cap_exceeded", scanned_files }` and recommend partition via `scope_filter`. Do not silently truncate.
- **Generated / vendored code in scope** — auto-skip directories matching `node_modules/`, `vendor/`, `target/`, `dist/`, `build/`, `.git/`. Record skipped paths in `coverage.json`.

The orchestrator's uniform retry policy (max 2 attempts) applies.

## Definition of Done

1. The structural-signal extraction completed across all in-scope files (or failed cleanly per Error Handling).
2. Every emitted requirement has `id`, `text`, `kind`, `source_ref`, `source_origin: reverse_engineered`, and `confidence` populated.
3. Every requirement traces back to at least one signal in `signals.json`.
4. `coverage.json` reports actual scan counts (not estimates).
5. `summary.md` is ≤ 200 words and lists: scan size (files + LOC), signal-kind tally, top 5 high-confidence requirements, depth mode used.
6. When run alongside `re/extract-requirements`, the two outputs together still validate against the (Phase 1+) `RequirementsSet` schema — duplicate-id collisions across the two subsets are a defect surfaced by `re/validate-requirements`, not an extraction failure here.
