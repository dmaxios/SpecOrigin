# Max-Pro measurement runbook

How to run Phase 1 measurement entirely inside Claude Code on a Max Pro subscription — **no Anthropic API spend**. Both arms (baseline and SpecOrigin) execute as Claude Code sessions; the comparison is between two session transcripts.

This is the **default** measurement path. The API-direct alternative at [`baseline/run.ts`](baseline/run.ts) remains available for those who want an absolute-cost rigor pass (it costs ~$8–15 in API tokens for a full run, but isolates SpecOrigin's contribution from Claude Code's own framework overhead).

## What this measures

Running both arms inside Claude Code changes the meaning of the comparison:

| Metric | Max-Pro path (this runbook) | API-direct path (`baseline/run.ts`) |
| --- | --- | --- |
| Baseline arm | Claude Code session walking 49 skills in flat order, no planner | Direct API calls in a hard-coded state machine |
| SpecOrigin arm | Claude Code session through meta + planners + skills | (Not applicable — SpecOrigin always runs in-agent) |
| Cost to user | **$0** (subsumed by Max Pro) | ~$8–15 of API tokens |
| What's measured | **SpecOrigin's net contribution above Claude Code alone** | SpecOrigin's contribution above an unsubsidized no-framework floor |
| Cache window | 1-hour ephemeral (Claude Code default) | 5-minute ephemeral (run.ts uses default) |

The Max-Pro path is methodologically weaker on absolute cost but **more useful for your real workflow**, because your production runs will also be inside Claude Code.

## Prerequisites

- Max Pro subscription active in this VS Code workspace
- A clean working tree (commit or stash any in-flight changes — runs write to `spor/runs/` and `measurement/runs/`)
- Demo fixture present at [`spor/sources/re/demo-fixture/`](../spor/sources/re/demo-fixture/) (or whichever fixture you want to measure)
- Ground truth at [`tests/fixtures/expected/`](../tests/fixtures/expected/) (for the `--compare-ground-truth` cross-check)

## Three iterations, not one

Per [`MEASUREMENT.md`](../docs/design/MEASUREMENT.md) and ADR-005 §Measurement, the headline figure is the **median across 3 iterations**. LLM runs are non-deterministic; one data point is noise. Run each arm three times in separate sessions, then median the three steady-state billables.

To keep sessions independent, **restart Claude Code between iterations** (or use a fresh session per iteration). Otherwise, iteration 2's cache reads from iteration 1's writes — useful for understanding production warm-cache cost, but conflates the per-iteration figures.

## Procedure — one iteration

### A. Baseline arm

Run this in a **fresh Claude Code session** (new chat, not a continuation):

> **Seed instruction (paste verbatim as the first message):**
>
> ```
> This is a measurement baseline run. Do NOT use any SpecOrigin meta-orchestrator,
> planners, or PLAN & APPROVE workflow. Walk the 49 skills under .specorigin/skills/
> in this exact order, one at a time, applying each skill to the appropriate inputs
> from spor/sources/re/demo-fixture/ and from the artifacts produced by upstream
> steps. For each skill: load <scope>/<skill>/SKILL.md, follow its Skill Execution
> section verbatim, emit the JSON output to spor/runs/baseline-iter-<N>/<scope>/<skill>/
> using the filename(s) from the skill's Outputs section. Do not use any planner.
>
> The 49-step order is the one in measurement/baseline/run.ts (the PIPELINE constant).
> Walk re/ first (5 steps), then arch/ (8), sec/ (3), dev/ (9), qa/ (7), ux/ (10),
> pm/ (7). Skip every <scope>/clarification-handler skill (those require user input;
> demo-fixture's ground-truth path has no error-severity defects so the pipeline
> completes without them).
>
> When all 49 steps are done, report only: "baseline iteration N complete." Do not
> add prose. I will measure the session's token usage from the transcript afterward.
> ```

Replace `<N>` with `1`, `2`, or `3`.

When the run completes, **note the session ID** — it's the JSONL file under `~/.claude/projects/<project-slug>/` that was just modified. Capture it:

```bash
ls -t ~/.claude/projects/<project-slug>/*.jsonl | head -1
```

### B. SpecOrigin arm

In a **separate fresh Claude Code session**, paste the seed instruction:

> ```
> Run the SpecOrigin pipeline on spor/sources/re/demo-fixture/ for all 7 scopes
> (re, arch, sec, dev, qa, ux, pm). Use the meta-orchestrator. Use PLAN & APPROVE
> as designed. The output goes to spor/runs/specorigin-iter-<N>/. When done,
> report only: "specorigin iteration N complete."
> ```

When done, capture the session JSONL the same way.

Repeat A + B for iterations 2 and 3.

### C. Tally each session

For each captured session:

```bash
# Baseline iteration N
npx tsx measurement/tally-transcript.ts \
    ~/.claude/projects/<project-slug>/<baseline-iter-N-session>.jsonl \
    --label baseline-iter-<N> \
    --output measurement/runs/<run-id>/baseline/iter-<N>/tokens.json

# SpecOrigin iteration N
npx tsx measurement/tally-transcript.ts \
    ~/.claude/projects/<project-slug>/<specorigin-iter-N-session>.jsonl \
    --label specorigin-iter-<N> \
    --output measurement/runs/<run-id>/specorigin/iter-<N>/tokens.json
```

### D. Compute the comparison

Take the median `billableSteadyState` across the three iterations for each arm:

```text
% savings = (baseline_median - specorigin_median) / baseline_median
```

Phase 1 gate: **% savings ≥ 0.30** with no quality regression.

Quality regression check: run [`measurement/baseline/run.ts`](baseline/run.ts) in `--compare-ground-truth` mode on each iteration's output directory, or hand-diff per the tolerance bands in [`baseline/README.md`](baseline/README.md).

## Tips

- **Time-window filtering.** If two runs are in the same session (e.g. you forgot to start fresh), use `--since` and `--until` on the tallier to bracket each run's assistant turns.
- **Cache window awareness.** Claude Code's 1-hour cache means iteration 2 within an hour of iteration 1 will reuse iteration 1's cached skill bodies. To measure cold-cache cost, space iterations > 1 hour apart. To measure warm-cache cost, run them back-to-back.
- **Don't compare arms across cache regimes.** If baseline-iter-1 ran cold and specorigin-iter-1 ran warm (because you ran baseline first), the comparison is biased toward SpecOrigin. Either run both arms cold (separate cache windows) or both warm (back-to-back); document which.
- **Capture the transcript filename immediately.** Session JSONL filenames are UUIDs, not human-readable. Copy the path while you know which session it is.

## What success looks like

A `measurement/runs/<run-id>/` directory containing:

```text
measurement/runs/<run-id>/
├── baseline/
│   ├── iter-1/tokens.json
│   ├── iter-2/tokens.json
│   └── iter-3/tokens.json
├── specorigin/
│   ├── iter-1/tokens.json
│   ├── iter-2/tokens.json
│   └── iter-3/tokens.json
└── comparison.md     # written by hand summarizing median billable + % savings + cache regime
```

When the gate fires (≥ 30% savings), the Phase 1 measurement gate is satisfied; ADR-005 promotes from Draft to Accepted.

## Limitations

- The "baseline" arm here is *Claude Code without a planner*, not *Claude Code with no framework at all*. The agent harness's own system prompt, tool budgets, and internal cache management are present in both arms. The comparison reflects SpecOrigin's marginal contribution, not an absolute-cost ceiling.
- LLM stochasticity: 3 iterations is a noise floor. If the gate margin is tight (≤ 0.40 savings), consider running 5+ iterations for confidence.
- Cache regime asymmetry is the biggest source of comparison bias. Document the regime explicitly.
- The seed instructions assume you trust the agent to follow them literally. In practice the baseline arm may shortcut occasionally (e.g. invoking a planner-like reasoning step in its head). The cost of that shortcut shows up in the measurement; treat the baseline figure as "Claude Code's best-effort walk without SpecOrigin's explicit structure," not a strict no-thinking control.
