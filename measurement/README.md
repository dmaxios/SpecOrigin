# `measurement/` — Phase 1–5 measurement-only code

Code in this directory exists **solely for empirical validation of SpecOrigin's architecture** against a control. Per the [execution plan](../docs/decisions/ADR-001-specorigin-architecture.md) and [MEASUREMENT.md](../docs/design/MEASUREMENT.md), the contents here are:

- **Authored alongside Phase 1–5 deliverables** to provide token-cost controls.
- **Not part of SpecOrigin's runtime architecture** — the meta-orchestrator, planners, and skills under [`specorigin/`](../specorigin/) are the real product.
- **Discarded after Phase 5** validates (or rejects) the architecture. After Phase 5, this directory is removed from the repository.

## Two measurement paths

Phase 1 measurement can be executed in two modes, depending on whether you want absolute-cost rigor or $0 cost:

| Mode | Cost | What's measured | Read first |
| --- | --- | --- | --- |
| **Max-Pro path** *(default)* | $0 — subsumed by Max Pro / Claude Code | SpecOrigin's net contribution above Claude Code alone | [`MAXPRO-RUNBOOK.md`](MAXPRO-RUNBOOK.md) |
| **API-direct path** *(optional)* | ~$8–15 in Anthropic API tokens | SpecOrigin's contribution above an unsubsidized no-framework floor | [`baseline/README.md`](baseline/README.md) |

The Max-Pro path is the default because it measures the cost in the configuration you actually run in. The API-direct path is preserved for those who want a cleaner control isolated from Claude Code's own framework overhead.

## Directory structure

```text
measurement/
├── README.md                           # this file
├── MAXPRO-RUNBOOK.md                   # Max-Pro / Claude-Code-resident path (default)
├── tally-transcript.ts                 # reads a Claude Code session JSONL, emits a tokens.json
├── baseline/                           # API-direct baseline state-machine (optional)
│   ├── README.md                       # how to run + interpret
│   └── run.ts                          # the runner (49 steps; --scopes filter for partial runs)
└── runs/                               # gitignored — measurement run outputs
    └── <run-id>/
        ├── baseline/                   # outputs from a baseline run (nested per-skill layout)
        └── specorigin/                 # outputs from a SpecOrigin run (when captured)
```

The baseline runner output, the meta-orchestrator's `.specorigin/state/runs/<run-id>/...` output, and the [ground truth](../tests/fixtures/expected/) all share one nested path scheme — `<scope>/<skill-basename>/<filename>` matching each SKILL.md's stated output paths. Artifacts are diff-able across all three with identical path expressions.

## What "measurement" means in this project

Per [MEASUREMENT.md](../docs/design/MEASUREMENT.md), Phase 1's gate predicate requires SpecOrigin to consume **≥ 30% fewer tokens** than a baseline walk of the same skills on the demo-fixture, net of planner envelope cost, with no quality regression. Under the Max-Pro path the baseline is a Claude Code session without a planner; under the API-direct path it's a hard-coded state machine. Both report `billableSteadyState` per ADR-005's cache-aware formula so the comparison is apples-to-apples within each path.

## Why this directory is separate

Two reasons:

1. **Code quality discipline.** Measurement code is throwaway. Mixing it with `specorigin/` (which is the binding canonical source) would invite half-finished cleanup work to drift back into the framework. A dedicated directory makes the lifetime of every file explicit.
2. **Clean-room separation hygiene.** Per ADR-001 §Clean-Room-Scope, all SpecOrigin material is authored fresh. Measurement code is also clean-room — but it imitates pre-SpecOrigin patterns (state-machine pipelines) for control purposes. Keeping it physically separated avoids any risk of pre-SpecOrigin patterns leaking into the framework.

## Lifecycle

| Phase    | What lives here                                                                           |
| -------- | ----------------------------------------------------------------------------------------- |
| 1        | `baseline/` — re/ baseline pipeline against the demo-fixture.                             |
| 2        | `baseline/` extended for arch/+sec/.                                                      |
| 3        | E2E baseline + cross-scope measurement.                                                   |
| v2       | `baseline/` extended for dev/+qa/.                                                        |
| v3       | `baseline/` extended for ux/+pm/. Full 7-scope pipeline reaches 49 steps.                 |
| (current)| `baseline/run.ts` supports `--scopes` filter + `--seed-from` for per-scope iterative runs. |
| 5        | Multi-fixture measurement runners.                                                        |
| **6**    | **This directory is deleted.** ADR-001 has been validated (or amended) on the basis of   |
|          | the measurement results; the code is no longer load-bearing.                              |

When the directory is deleted, the corresponding lines in `.gitignore` and `package.json` are removed in the same commit.

## Per-scope partial runs

A full 49-step pipeline against the demo-fixture is expensive (≈ 5× the original re/-only baseline). For iterative work on a single scope, use:

```bash
# Seed upstream scopes from ground truth (zero prior-run dependency)
npm run measure:baseline -- --scopes=qa --repetitions 1 --compare-ground-truth

# Seed upstream scopes from a previous full run
npm run measure:baseline -- --scopes=ux,pm --seed-from=measurement/runs/<prior>/baseline/iteration-1
```

See [`baseline/README.md`](baseline/README.md) for full flag reference.
