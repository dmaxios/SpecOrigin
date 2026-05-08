# Phase 1 baseline state-machine — `measurement/baseline/`

Hard-coded sequential implementation of the [demo-fixture](../../spor/sources/re/demo-fixture/) `re/`-only pipeline. Authored as the **token-cost control** for the Phase 1 measurement gate (per [`docs/design/MEASUREMENT.md`](../../docs/design/MEASUREMENT.md)).

## What it does

- Loads each `re/*` SKILL.md as a system prompt.
- Calls the Claude API directly (Anthropic SDK; no agent framework).
- Runs the pipeline in a fixed order — `extract → validate → quality → bucs → governance`.
- Tallies input + output tokens per step and across the run.
- Optionally compares per-iteration outputs against the [ground truth](../../tests/fixtures/expected/re/demo-fixture/) on key tolerance bands.

`re/clarification-handler` is **skipped** in the baseline pipeline because resolving clarifications requires user input and would block a non-interactive run; ground truth has no error-severity defects, so the pipeline can complete without it. SpecOrigin's `re/planner` will reach the same conclusion (skip clarification on this fixture); the comparison stays fair.

## What it is not

- **Not a SpecOrigin runner.** No meta-orchestrator, no planner, no PLAN & APPROVE, no manifest reads, no consultation. The pipeline shape is hard-coded.
- **Not part of the framework.** Per [`measurement/README.md`](../README.md), this code is **discarded after Phase 5** validates (or rejects) ADR-001.

## Running

Set `ANTHROPIC_API_KEY`, then:

```bash
npm run measure:baseline -- --repetitions 3 --compare-ground-truth
```

Common flags:

| Flag                      | Default                                | Purpose                                                                |
| ------------------------- | -------------------------------------- | ---------------------------------------------------------------------- |
| `--fixture <dir>`         | `spor/sources/re/demo-fixture`         | Source documents to feed into the pipeline.                            |
| `--output <dir>`          | `measurement/runs/<timestamp>-baseline` | Where iteration outputs and `tokens.json` land.                        |
| `--model <id>`            | `claude-opus-4-7`                      | Model id for every step.                                               |
| `--repetitions <n>`       | `1`                                    | Number of iterations. Per `MEASUREMENT.md`, use 3 for headline figures. |
| `--compare-ground-truth`  | off                                    | After each iteration, run light comparison against the demo-fixture ground truth and emit `comparison.json`. |

## Outputs

```text
measurement/runs/<run-id>/baseline/
├── iteration-1/
│   ├── requirements.json
│   ├── defects.json
│   ├── quality.json
│   ├── buc-set.json
│   ├── coverage.json
│   └── governance-report.json
├── iteration-2/...
├── iteration-3/...
└── tokens.json     # per-iteration totals + median billable
```

## Token accounting

Per [`docs/design/MEASUREMENT.md`](../../docs/design/MEASUREMENT.md):

- **Billable** = `input_tokens + output_tokens` summed across the 5 steps in one iteration.
- **Headline figure** = median billable across the 3 iterations.
- **Comparison metric** = `(baseline_median - specorigin_median) / baseline_median`. Phase 1 gate: `≥ 0.30`.

This baseline does **not** use prompt caching. The SpecOrigin path running through Claude Code may benefit from cache hits across the meta + planner + skill prompts; the comparison is therefore *conservative against SpecOrigin* — the architecture should win by an even larger margin in practice than the unchecked numbers show.

## Quality regression check

When invoked with `--compare-ground-truth`, each iteration runs four light tolerance checks:

| Artifact                  | Tolerance                                               |
| ------------------------- | ------------------------------------------------------- |
| `requirements.json`       | count within ±2 of 15.                                  |
| `defects.json`            | `counts.error == 0`.                                    |
| `quality.json`            | `overall_score` within ±0.05 of 0.873.                  |
| `governance-report.json`  | `verdict == "pass"`.                                    |

A failure in any of these indicates a *correctness regression*, not a token comparison signal. Investigate before logging a measurement run.

## Limitations

- Runs are non-deterministic (LLM stochasticity). Three repetitions, median figure.
- No prompt caching; baseline is conservatively expensive. See note above.
- `re/clarification-handler` skipped (interactive). Both paths skip it on this fixture.
- The comparison harness is *light* — full tolerance per [`MEASUREMENT.md`](../../docs/design/MEASUREMENT.md) is broader; the in-runner check is the structural floor only.
