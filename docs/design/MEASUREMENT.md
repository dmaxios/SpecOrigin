# Phase 1 measurement methodology

Phase 1's gate predicate (per the execution plan) requires SpecOrigin's `re/`-only pipeline to consume **≥ 30% fewer tokens** than a baseline state-machine implementation on the same fixture, **net of planner envelope cost**, with no regression in artifact quality. This document defines what "tokens", "envelope", "net", and "regression" mean concretely so the measurement is reproducible and falsifiable.

## Subjects under test

Two implementations of the same SDLC slice (the [demo-fixture](../../docs/specorigin/sources/re/demo-fixture/)):

1. **SpecOrigin path** — the meta-orchestrator + `re/planner` + 6 `re/*` skills as authored under `specorigin/`. Runs through PLAN & APPROVE; planner emits a `PlannerOutput`; meta dispatches each action.
2. **Baseline path** — the same skills walked in a flat sequence with no planner, no PLAN & APPROVE, no orchestrator decision-making.

Both paths operate on identical inputs (`docs/specorigin/sources/re/demo-fixture/`) and produce artifacts that are compared against the [ground truth](../../tests/fixtures/expected/re/demo-fixture/).

## How to execute the measurement

Two operational modes (pick one; both produce the same headline metric):

- **Max-Pro path (default)** — both arms run as Claude Code sessions on Max Pro at $0 cost; per-turn token usage is read from session JSONL transcripts using [`measurement/tally-transcript.ts`](../../measurement/tally-transcript.ts). The baseline arm is seeded by a single instruction ("walk these 49 skills in flat order, no planner"). See [`measurement/MAXPRO-RUNBOOK.md`](../../measurement/MAXPRO-RUNBOOK.md) for the procedure. The metric becomes "**SpecOrigin's net contribution above Claude Code alone**" — methodologically weaker on absolute cost but more representative of the production deployment.
- **API-direct path (optional, ~$8–15)** — the baseline runs as a hard-coded state machine calling the Anthropic API directly; SpecOrigin runs through Claude Code. Isolates SpecOrigin's contribution from Claude Code's own framework overhead at the cost of real API tokens. See [`measurement/baseline/README.md`](../../measurement/baseline/).

**On ground-truth location.** Ground truth lives under `tests/fixtures/expected/<scope>/<fixture>/`, deliberately *outside* the `spor/` tree the agent operates against during a measurement run. This isolation prevents agents from reading the expected outputs as input — a contamination path that invalidated an earlier measurement (the agent reproduced ground truth verbatim because it was visible at `docs/specorigin/re/demo-fixture/`, the canonical promotion target). Measurement runs read from `docs/specorigin/sources/<scope>/<fixture>/` and write to `.specorigin/state/runs/<run-id>/`; the comparison harness is the only thing that reads `tests/fixtures/expected/`.

## Token accounting

For each path, count:

- **`input_tokens`** — total tokens fed to the model across all calls in the path.
- **`output_tokens`** — total tokens generated.
- **`cache_read_tokens`** / **`cache_creation_tokens`** — Anthropic prompt-caching counters when applicable.

The headline metric is **billable tokens**:

```
billable = input_tokens + output_tokens
```

Cache reads are not free but are materially cheaper; report them separately.

**Cache-strategy contract.** The SpecOrigin path's caching follows the three-tier nested strategy defined in [ADR-005](../decisions/ADR-005-prompt-cache-strategy.md):

- **Tier 1** (run-stable: meta + cross-scope manifest + project.yaml + effective profiles)
- **Tier 2** (planner-stable: per-scope planner body + per-scope manifest slice)
- **Tier 3** (skill-stable: SKILL.md body + shared templates)

The resolver writes `cache_boundaries` into `resolution-summary.json` at run start: per-tier file lists + SHA-256 content hashes. The measurement runner uses these as the canonical cache-key boundaries when instrumenting `cache_control` breakpoints. Phase 1 numbers are only meaningful when cache hits are attributed to the correct tier; without that, savings are an upper bound, not a verdict (per ADR-005 §Implementation notes).

### "Net of planner envelope cost"

The SpecOrigin path pays a planner envelope: the input tokens the planner spends being invoked (its prompt + manifest + user goal). The execution plan requires ≥ 30% savings *net* of that cost — i.e. the comparison is the **full** SpecOrigin path including planner versus the **full** baseline. This is a stricter test than measuring savings only on skill dispatch; it makes the planner earn its keep across the whole pipeline.

If `billable_specorigin < billable_baseline` and `(billable_baseline - billable_specorigin) / billable_baseline ≥ 0.30`, the gate passes for tokens.

## Quality regression check

Per skill, compare the produced artifact against the ground truth in `tests/fixtures/expected/re/demo-fixture/` using the tolerance bands documented in that directory's [README](../../tests/fixtures/expected/re/demo-fixture/README.md). For the headline gate:

- `counts.error` in `defects.json` must be 0 on both paths.
- `quality.json:overall_score` must be within ±0.05 of ground truth on both paths.
- `governance-report.json:verdict` must be `pass` on both paths.

If either path fails any of these, the run does not count toward measurement (it is a correctness regression, not a token comparison). Investigate the regression first.

## Dual-runtime equivalence

Per ADR-001 §Runtime-Neutrality, the same SpecOrigin path must produce equivalent artifacts in both Copilot Agent Mode and Claude Code. Run the demo-fixture through both runtimes and compare:

- Bit-exact equivalence is not required (LLM nondeterminism). Use the same tolerance bands as ground-truth comparison.
- `governance-report.json:verdict` must agree across runtimes.
- Token counts may differ; record both, do not gate on one.

The Phase 1 dual-runtime smoke test (under `tests/`) validates the build pipeline. Phase 1's full E2E equivalence check is the demo-fixture run through both runtimes — manually triggered until Phase 5 telemetry automation lands.

## Run protocol

A single measurement run produces one row of data per (path × runtime × repetition). Suggested matrix:

| Path        | Runtime          | Repetitions | Notes                                                           |
| ----------- | ---------------- | ----------- | --------------------------------------------------------------- |
| SpecOrigin  | Claude Code      | 3           | `claude -p` headless against `.claude/` agents.                |
| SpecOrigin  | Copilot Agent    | 3           | Copilot Agent Mode against `.github/agents/`.                  |
| Baseline    | Direct Anthropic SDK | 3       | No agent framework; SDK calls the API with each SKILL.md prompt. |

Three repetitions per cell controls for run-to-run nondeterminism. The headline figure is **median billable tokens per cell**, not best-of-three.

## What constitutes a passing Phase 1 measurement

All of the following hold:

1. SpecOrigin (median across both runtimes) ≤ 0.70 × baseline (median) on billable tokens.
2. Quality regression check passes for every cell (error count 0, score within tolerance, governance verdict pass).
3. Dual-runtime equivalence holds for SpecOrigin: same governance verdict, scores within ±0.05.
4. Meta-orchestrator prompt ≤ 250 lines (CI-enforced); `re/planner` prompt ≤ 200 lines (CI-enforced); both held throughout the run (i.e. no mid-Phase-1 cap-busting).

## What constitutes a failing Phase 1 measurement

Any of:

- SpecOrigin tokens within 30% of baseline → planner envelope is not amortizing. Investigate: is the planner firing too often (replan loops)? Are skills dispatching wrong (heavy-as-inline)?
- Quality regression → some skill's methodology is not landing artifacts within tolerance. Investigate the specific skill before declaring the architecture broken.
- Dual-runtime divergence → build-step asymmetry has leaked into runtime semantics. Investigate the vocabulary table and `hooks.yaml`.
- Caps blown → factoring is wrong. Split a planner before raising any cap.

## Why this measurement, this fixture, this point in time

- **Why net-of-envelope.** A token-savings metric that excludes the planner's own cost is gaming the gate. The planner is a real cost; the architecture has to pay for it across the whole pipeline.
- **Why median-of-three.** LLM nondeterminism is real; one-shot measurements are noisy. Three repetitions smooths the noise without exploding token spend on measurement itself.
- **Why one fixture.** Phase 1 is the smallest possible empirical proof point. Phase 5 expands to three fixtures of different SDLC shapes (a brownfield refinement and a pure architecture-design slice) — that broader set is needed before declaring the architecture validated, but Phase 1 can fall before that point if the pattern doesn't hold on even the simplest case.

## What's deliberately not in this document

- **Wall-time measurement.** Phase 5 telemetry adds latency dimensions; Phase 1 gates on tokens because tokens correlate with cost more directly than latency does at this scale.
- **Cost-in-dollars.** Tokens are the canonical unit. Dollar conversion is a model-pricing concern, not an architectural one.
- **Specific Claude model selection.** Both paths use the same model and parameters; document which one in the run-record for reproducibility, but the architecture should win on any reasonable Claude model.
