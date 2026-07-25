# Baseline state-machine — `measurement/baseline/`

> **This is the optional API-direct measurement path.** The default Phase 1 path runs both arms inside Claude Code at $0 cost — see [`../MAXPRO-RUNBOOK.md`](../MAXPRO-RUNBOOK.md). Use the API-direct path here only when you want absolute-cost rigor isolated from Claude Code's own framework overhead (cost: ~$8–15 in Anthropic API tokens for a full 3-iteration run).

Hard-coded sequential implementation of the [demo-fixture](../../docs/specorigin/sources/re/demo-fixture/) full-pipeline run (re/ → arch/+sec/ → dev/+qa/ → ux/+pm/). Authored as the **token-cost control** for the measurement gate (per [`docs/design/MEASUREMENT.md`](../../docs/design/MEASUREMENT.md)).

## What it does

- Loads each `<scope>/*` SKILL.md as a system prompt.
- Calls the Claude API directly (Anthropic SDK; no agent framework).
- Runs 49 steps in a fixed order across 7 scopes (`re/` 5 → `arch/` 8 → `sec/` 3 → `dev/` 9 → `qa/` 7 → `ux/` 10 → `pm/` 7).
- Tallies input + output tokens per step and across the run.
- Optionally compares per-iteration outputs against ground truth at [`tests/fixtures/expected/`](../../tests/fixtures/expected/) on key tolerance bands.

`<scope>/clarification-handler` skills are **skipped** in every scope because resolving clarifications requires user input and would block a non-interactive run; ground-truth runs have no error-severity defects, so the pipeline completes without them. SpecOrigin's planners will reach the same conclusion on this fixture; the comparison stays fair.

## What it is not

- **Not a SpecOrigin runner.** No meta-orchestrator, no planner, no PLAN & APPROVE, no manifest reads, no consultation. The pipeline shape is hard-coded.
- **Not part of the framework.** Per [`measurement/README.md`](../README.md), this code is **discarded after Phase 5** validates (or rejects) ADR-001.

## Running

Set `ANTHROPIC_API_KEY`, then:

```bash
# Full 49-step pipeline, 3 iterations
npm run measure:baseline -- --repetitions 3 --compare-ground-truth

# Just one scope (qa/), upstream artifacts seeded from ground truth — ~7 LLM calls
npm run measure:baseline -- --scopes=qa --repetitions 1 --compare-ground-truth

# Two scopes, upstream seeded from a previous full run
npm run measure:baseline -- \
    --scopes=ux,pm \
    --seed-from=measurement/runs/20260509-120000-baseline/baseline/iteration-1
```

Flags:

| Flag                      | Default                                | Purpose                                                                |
| ------------------------- | -------------------------------------- | ---------------------------------------------------------------------- |
| `--fixture <dir>`         | `docs/specorigin/sources/re/demo-fixture`         | Source documents to feed into the pipeline.                            |
| `--output <dir>`          | `measurement/runs/<timestamp>-baseline` | Where iteration outputs and `tokens.json` land.                        |
| `--model <id>`            | `claude-opus-4-7`                      | Model id for every step.                                               |
| `--repetitions <n>`       | `1`                                    | Number of iterations. Per `MEASUREMENT.md`, use 3 for headline figures. |
| `--compare-ground-truth`  | off                                    | After each iteration, run light comparison against ground truth and emit `comparison.json`. |
| `--scopes <list>`         | all                                    | Comma-separated subset (e.g. `qa,ux`). Steps from the listed scopes run; everything else is upstream. |
| `--seed-from <iter-dir>`  | ground truth                           | When `--scopes` is set: load upstream artifacts from a prior iteration directory (nested SKILL.md layout). Defaults to ground truth at `tests/fixtures/expected/`. |
| `--dry-run`               | off                                    | Build all prompts + emit token *estimates* (char/4 heuristic) without calling the API. Use to verify cache wiring + seed paths + prompt assembly before authorizing a billable run. Skips `ANTHROPIC_API_KEY` check; emits placeholder artifacts. |
| `--resolution-summary <path>` | none                               | Cross-reference the resolver's `cache_boundaries` (from `resolve-project-profiles.ts` output). The baseline does not include framework artifacts in its prompts, so this is diagnostic only — the resulting `tokens.json` records the Tier 1 file count + hash and the Tier 2 planner set that the SpecOrigin path would cache, making the comparison's tier accounting auditable. |

### Per-scope semantics

When `--scopes` is given, the runner partitions PIPELINE into:
- **stepsToRun** (those in the listed scopes — actually invoke the LLM)
- **upstreamSteps** (everything else — load their outputs into the in-memory cache)

Upstream artifacts are read from `--seed-from <iter-dir>` if provided, otherwise from `tests/fixtures/expected/<scope>/<fixture-name>/<skill>/<filename>`. Both sources use the same nested layout — no per-source mapping needed.

If a required upstream artifact is missing in the chosen source, the runner errors out with the missing path. The fix is either to supply `--seed-from` pointing at a more complete prior run, or to author the missing ground-truth file.

## Outputs

The on-disk layout matches each SKILL.md's stated output paths (and the meta runtime's run directory):

```text
measurement/runs/<run-id>/baseline/
├── iteration-1/
│   ├── re/
│   │   ├── extract-requirements/{requirements.json}
│   │   ├── validate-requirements/{defects.json}
│   │   ├── quality-scorer/{quality.json}
│   │   ├── business-use-cases/{buc-set.json, coverage.json}
│   │   └── governance-check/{governance-report.json}
│   ├── arch/
│   │   ├── component-design/{component-set.json}
│   │   ├── data-architecture/{data-model.json}
│   │   ├── interface-contract/{interfaces.json}
│   │   ├── fitness-spec/{fitness-specs.json}
│   │   ├── dependency-graph/{graph.json}
│   │   ├── integration-design/{integrations.json}
│   │   ├── quality-attributes/{quality.json}
│   │   └── governance-check/{governance-report.json}
│   ├── sec/
│   │   ├── threat-model/{threat-model.json}
│   │   ├── compliance-check/{compliance.json}
│   │   └── policy-check/{violations.json}
│   ├── dev/
│   │   ├── refine-prp/{prp.json}
│   │   ├── decompose-tasks/{tasks.json}
│   │   ├── coding-standard/{standard.json}
│   │   ├── test-strategy/{strategy.json}
│   │   ├── code-review-policy/{policy.json}
│   │   ├── dependency-policy/{policy.json, allowlist.json}
│   │   ├── error-handling-policy/{policy.json}
│   │   ├── observability-design/{design.json}
│   │   └── governance-check/{governance-report.json}
│   ├── qa/
│   │   ├── test-plan/{test-plan.json}
│   │   ├── acceptance-criteria/{criteria.json, coverage.json}
│   │   ├── test-cases/{test-cases.json, coverage.json}
│   │   ├── coverage-analysis/{coverage.json}
│   │   ├── test-data-strategy/{strategy.json, per-entity.json}
│   │   ├── regression-set/{regression-set.json}
│   │   └── governance-check/{governance-report.json}
│   ├── ux/
│   │   ├── research-plan/{research-plan.json}
│   │   ├── personas/{persona-set.json, evidence-map.json}
│   │   ├── journey-map/{journey-maps.json, opportunities.json}
│   │   ├── information-architecture/{ia.json, content-model.json}
│   │   ├── interaction-design/{interactions.json}
│   │   ├── wireframe-spec/{wireframes.json}
│   │   ├── clickdummy-spec/{clickdummies.json}
│   │   ├── accessibility-spec/{spec.json}
│   │   ├── usability-test-plan/{test-plan.json, tasks.json}
│   │   └── governance-check/{governance-report.json}
│   └── pm/
│       ├── charter/{charter.json}
│       ├── stakeholder-map/{stakeholder-map.json, raci.json}
│       ├── risk-register/{register.json}
│       ├── schedule/{schedule.json}
│       ├── decision-log/{decisions-delta.json}
│       ├── status-report/{template.json}
│       └── governance-check/{governance-report.json}
├── iteration-2/...
└── tokens.json     # per-iteration totals + median billable
```

The same path scheme is used by the meta runtime (`.specorigin/state/runs/<run-id>/...`) and by ground truth (`tests/fixtures/expected/<scope>/<fixture>/...`), so artifacts are diff-able across all three with identical path expressions.

## Token accounting

Per [`docs/design/MEASUREMENT.md`](../../docs/design/MEASUREMENT.md) and [`docs/decisions/ADR-005-prompt-cache-strategy.md`](../../docs/decisions/ADR-005-prompt-cache-strategy.md):

- **Raw billable** = `input_tokens + output_tokens + cache_creation_input_tokens + cache_read_input_tokens` summed across all steps in one iteration. This is the cold-cache figure.
- **Steady-state billable** = `input_tokens + output_tokens + 0.10 × cache_read_input_tokens + 1.25 × cache_creation_input_tokens`, applying Anthropic's published rates. This reflects production cost after the first call to each skill warms the cache.
- **Headline figure** = median *steady-state* billable across the 3 iterations.
- **Comparison metric** = `(baseline_median - specorigin_median) / baseline_median`. Phase 1 gate: `≥ 0.30`.

### Cache instrumentation

Each step calls the API with the SKILL.md system prompt marked `cache_control: { type: "ephemeral" }`. This provides **Tier-3-equivalent caching** per [ADR-005](../../docs/decisions/ADR-005-prompt-cache-strategy.md) — the SKILL.md body is the longest stable prefix in the baseline path. With three iterations within the 5-minute TTL, the second and third iteration should report `cache_read_input_tokens > 0` and `cache_creation_input_tokens` close to 0 for each skill.

`tokens.json` includes:
- `iterations[].steps[].cacheCreationTokens` + `cacheReadTokens` — per-step API-reported counters.
- `iterations[].totals.cacheCreationTokens` + `cacheReadTokens` — per-iteration aggregate.
- `cache_stats.cache_hit_rate` = `cache_read / (cache_read + cache_creation)`. Expect ~0.66 with 3 iterations (1 cold + 2 warm) on a well-cached run.
- `cache_strategy` — declares this run's caching contract: `version: "tier-3-equivalent"`, `system_block_count: 1`, `cached_block_label: "skill_body"`. When `--resolution-summary <path>` is supplied, this block also carries `specorigin_path_tier_reference` — the Tier 1 file count + hash and Tier 2 planner set that the SpecOrigin path would cache, so the comparison's tier accounting is auditable end-to-end.
- `per_skill_cache_reuse` — per-skill `appearances`, `cold_iterations`, `warm_iterations`, `anomalies`. Anomalies flag iteration 1 reading cache (unexpected) or iteration 2+ NOT reading cache for a repeated skill (TTL expired or prompt drift).
- `sanity_anomalies` — flat list of anomaly messages, surfaced to stderr at run end. Suppressed under `--dry-run` since cache fields are always 0 there.

Use `--dry-run` first to verify the prompt assembly and seed wiring without spending tokens. The dry-run does not exercise cache_control (no API call), but confirms that all SKILL.md system prompts load and all upstream seeds resolve before a billable run is authorized.

## Quality regression check

When invoked with `--compare-ground-truth`, each iteration runs structural tolerance checks across all scopes that ran. Sample of the bands:

| Artifact                                          | Tolerance                                               |
| ------------------------------------------------- | ------------------------------------------------------- |
| `re/extract-requirements/requirements.json`       | count within ±3 of 19.                                  |
| `re/validate-requirements/defects.json`           | `counts.error == 0`.                                    |
| `re/quality-scorer/quality.json`                  | `overall_score` within ±0.05 of 0.892.                  |
| `re/governance-check/governance-report.json`      | `verdict == "pass"`.                                    |
| `arch/component-design/component-set.json`        | 4 ≤ component count ≤ 7 (ground truth 5).               |
| `arch/dependency-graph/graph.json`                | 0 critical cycles.                                      |
| `arch/quality-attributes/quality.json`            | `overall_score` within ±0.10 of 0.871.                  |
| `arch/governance-check/governance-report.json`    | `verdict == "pass"`.                                    |
| `sec/threat-model/threat-model.json`              | All 6 STRIDE categories present.                        |
| `sec/compliance-check/compliance.json`            | `tally.gap == 0`.                                       |
| `sec/policy-check/violations.json`                | `tally.block == 0`.                                     |
| `dev/refine-prp/prp.json`                         | 4 ≤ work-unit count ≤ 8.                                |
| `dev/decompose-tasks/tasks.json`                  | task count within ±5 of 26; 0 tasks > 8h.               |
| `dev/governance-check/governance-report.json`     | `verdict == "pass"`.                                    |
| `qa/acceptance-criteria/criteria.json`            | criterion count within ±4 of 16.                        |
| `qa/test-cases/test-cases.json`                   | test-case count within ±6 of 26.                        |
| `qa/coverage-analysis/coverage.json`              | `overall_score` within ±0.05 of 0.91.                   |
| `qa/governance-check/governance-report.json`      | `verdict == "pass"`.                                    |
| `ux/personas/persona-set.json`                    | 2 ≤ persona count ≤ 5.                                  |
| `ux/journey-map/journey-maps.json`                | journey count ≥ 3.                                      |
| `ux/wireframe-spec/wireframes.json`               | 6 ≤ wireframe count ≤ 12.                               |
| `ux/clickdummy-spec/clickdummies.json`            | 2 ≤ clickdummy count ≤ 5.                               |
| `ux/accessibility-spec/spec.json`                 | WCAG 2.x AA target; ≥ 8 requirements.                   |
| `ux/governance-check/governance-report.json`      | `verdict == "pass"`.                                    |
| `pm/charter/charter.json`                         | ≥ 3 objectives; ≥ 3 in-scope items.                     |
| `pm/stakeholder-map/stakeholder-map.json`         | 4 ≤ stakeholder count ≤ 12.                             |
| `pm/risk-register/register.json`                  | risk count within ±3 of 8.                              |
| `pm/schedule/schedule.json`                       | critical-path length ≥ 3; ≥ 6 milestones.               |
| `pm/governance-check/governance-report.json`      | `verdict == "pass"`.                                    |

A failure in any band indicates a *correctness regression*, not a token comparison signal. Investigate before logging a measurement run.

When `--scopes` filters the run, the comparator silently skips checks for artifacts not produced (their `tryRead` returns undefined, gating the corresponding check).

## Limitations

- Runs are non-deterministic (LLM stochasticity). Three repetitions, median figure.
- Prompt caching is wired at Tier-3 (per-skill SKILL.md). The cache hit rate is reported in `tokens.json` so the steady-state vs. raw figures can be inspected. A cold-cache run (first iteration) is necessarily higher than the steady-state estimate.
- `<scope>/clarification-handler` skipped (interactive). Both paths skip it on this fixture.
- The comparison harness is *light* — full tolerance per [`MEASUREMENT.md`](../../docs/design/MEASUREMENT.md) is broader; the in-runner check is the structural floor only.
- A full 49-step run is roughly 5× the original re/-only run in token cost. Use `--scopes` for iterative work on a single scope.
- `--dry-run` token figures are coarse `length / 4` estimates and intentionally do not match the API's tokenizer. Use them only for wiring verification, never for gate comparison.
