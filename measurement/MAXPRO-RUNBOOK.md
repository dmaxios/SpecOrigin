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

## Scope of measurement (what's in, what's out)

**In:** the 49 spec-layer skills (re/ 5 + arch/ 8 + sec/ 3 + dev/ 9 + qa/ 7 + ux/ 10 + pm/ 7). Phase 1's headline ≥ 30 % savings gate (per [ADR-005](../docs/decisions/ADR-005-prompt-cache-strategy.md)) is defined against this surface — the spec composition cost compared to an unframed baseline walking the same 49 skills.

**Out:** the 44 bridge skills (`<scope>/render-*`, `dev/emit-*`, `qa/emit-*`) and the 9 integration skills (`integration/<target>/<skill>`). Excluded for four structural reasons:

1. **`delegation: subagent` bridge skills are incompatible with this runbook.** The 8 subagent-delegated emit-* skills (per the brief-as-canonical-artifact contract — [ADR-006 §Brief-as-canonical-artifact](../docs/decisions/ADR-006-implementation-bridge.md)) dispatch a downstream code-gen agent. The runbook forbids `Agent` / `subagent_type` / `Task` dispatch (§Procedure below) because subagent activity collapses into one opaque `usage` aggregate in the parent transcript. The framework's contract for those skills is the brief, not the emitted source.
2. **Integration writes emit external side effects.** `integration/<target>/create-*` skills create real GitHub issues / Jira tickets / Confluence pages. The runbook's 3-iteration model would create them 3 times. Integration has its own per-action `dry_run: true` safety default that's incompatible with a repeated-iteration measurement.
3. **Ground truth only exists for spec artifacts.** [`tests/fixtures/expected/`](../tests/fixtures/expected/) carries reference JSON for the 49 spec skills. No reference `.mmd` / source / test files; no reference integration manifests. ADR-006 §Demo-fixture-extension records the extension as sequenced per scope after bridge-skill stabilization.
4. **Bridge + integration gates are Phase 2+.** [ADR-006 §Adoption plan item 12](../docs/decisions/ADR-006-implementation-bridge.md) ("Phase 2 measurement design. Define a new gate covering end-to-end spec → implementation cost; methodology design parallels Phase 1's structure") is not yet authored. ADR-007 (integration) is already Accepted on design-completeness grounds (per [PROMOTION.md](../docs/decisions/PROMOTION.md)) — its operational measurement gate is also Phase 2.

**What Phase 1 will tell you:** whether the spec-layer architecture (meta + planners + per-scope spec skills) earns its envelope cost on the 49-skill pipeline. If the gate fires, ADR-005 promotes Draft → Accepted. If it fails, the spec-layer overhead exceeds its savings — architectural revision, not just tuning.

**What it will not tell you:** whether bridge subagent dispatch is cost-effective, whether the brief-as-canonical-artifact contract earns its keep, or whether integration writes are operationally sound. Those questions belong to Phase 2 / live-system verification.

## Prerequisites

- Max Pro subscription active in this VS Code workspace
- A clean working tree (commit or stash any in-flight changes — runs write to `.specorigin/state/runs/` and `measurement/runs/`)
- Demo fixture present at [`docs/specorigin/sources/re/demo-fixture/`](../docs/specorigin/sources/re/demo-fixture/) (or whichever fixture you want to measure)
- Ground truth at [`tests/fixtures/expected/`](../tests/fixtures/expected/) (for the `--compare-ground-truth` cross-check)

## Three iterations, not one

Per [`MEASUREMENT.md`](../docs/design/MEASUREMENT.md) and ADR-005 §Measurement, the headline figure is the **median across 3 iterations**. LLM runs are non-deterministic; one data point is noise. Run each arm three times in separate sessions, then median the three steady-state billables.

To keep sessions independent, **restart Claude Code between iterations** (or use a fresh session per iteration). Otherwise, iteration 2's cache reads from iteration 1's writes — useful for understanding production warm-cache cost, but conflates the per-iteration figures.

## Procedure — one iteration

> **Critical: both arms must run inline in the parent session.** Do **not** invoke `Agent` / `subagent_type` / `Task` for either arm. The parent transcript only records per-turn `usage` for assistant turns it generates directly; a subagent invocation collapses into a single tool-result with an opaque aggregate (e.g. `<usage>total_tokens: 130964</usage>`) that has undocumented semantics and cannot be compared against per-turn detail from the other arm. See [Lessons from iteration 1](#lessons-from-iteration-1) below.

### A. Baseline arm

Run this in a **fresh Claude Code session** (new chat, not a continuation):

> **Seed instruction (paste verbatim as the first message):**
>
> ```
> This is a measurement baseline run. You — the main agent in this session — will
> execute the work directly. Do NOT delegate to any subagent (do not call Agent,
> do not call any tool with subagent_type or Task). Do NOT use any SpecOrigin
> meta-orchestrator, planners, or PLAN & APPROVE workflow.
>
> Walk the 49 skills under specorigin/skills/ in this exact order, one at a time,
> applying each skill to the appropriate inputs from docs/specorigin/sources/re/demo-fixture/
> and from the artifacts produced by upstream steps.
>
> For each skill:
>   1. Read specorigin/skills/<scope>/<skill>/SKILL.md
>   2. Follow its "Skill Execution" section verbatim
>   3. Emit ONLY the files listed in the skill's "Outputs" section — no extras.
>      Specifically: do NOT generate summary.md, do NOT add provenance.json or
>      coverage.json unless the SKILL.md's Outputs section explicitly lists them
>      as files-to-emit (some skills list them, most don't).
>   4. Use the EXACT filenames the SKILL.md "Outputs" section specifies (do not
>      pluralize, do not abbreviate, do not rename).
>   5. Write under: .specorigin/state/runs/baseline-iter-<N>/<scope>/<skill>/<filename>
>
> The 49-step order is the one in measurement/baseline/run.ts (the PIPELINE
> constant). Walk re/ first (5 steps), then arch/ (8), sec/ (3), dev/ (9), qa/
> (7), ux/ (10), pm/ (7). Skip every <scope>/clarification-handler skill (those
> require user input; demo-fixture's ground-truth path has no error-severity
> defects so the pipeline completes without them).
>
> When all 49 steps are done, report only: "baseline iteration N complete."
> Do not add prose. I will measure the session's token usage from the transcript
> afterward.
> ```

Replace `<N>` with `1`, `2`, or `3`.

When the run completes, **note the session ID** — it's the JSONL file under `~/.claude/projects/<project-slug>/` that was just modified (`<project-slug>` is the repo's absolute path with every non-alphanumeric character replaced by `-`, e.g. `-Users-alice-code-specorigin`). Capture it:

```bash
ls -t ~/.claude/projects/<project-slug>/*.jsonl | head -1
```

### B. SpecOrigin arm

In a **separate fresh Claude Code session**, paste the seed instruction:

> **Seed instruction (paste verbatim as the first message):**
>
> ```
> This is a measurement SpecOrigin run. You — the main agent in this session — will
> execute the meta-orchestrator role directly. Do NOT delegate to any subagent (do
> not call the Agent tool, do not pass subagent_type, do not call Task). The work
> must happen as your own assistant turns so per-turn token usage is recorded in
> this session's transcript.
>
> Operate AS the meta-orchestrator defined at specorigin/meta/meta-orchestrator.md:
> read that file first, then follow its protocol. Specifically:
>   1. Resolve project profiles (specorigin/scripts/resolve-project-profiles.ts
>      output for this fixture; load .specorigin/state/runs/specorigin-iter-<N>/_context/ if it
>      already exists, otherwise resolve).
>   2. For each scope in [re, arch, sec, dev, qa, ux, pm]:
>      - Read the scope planner at specorigin/planners/<scope>.planner.md and
>        invoke it inline (as your own turn, not via Agent): produce a
>        PlannerOutput per the schema.
>      - Execute the planner's actions in order, dispatching each skill inline
>        (read the SKILL.md, apply it, emit only the SKILL.md Outputs section's
>        listed files using the EXACT filenames specified).
>      - Honor PLAN & APPROVE structure: produce a plan summary per scope, then
>        execute without asking me for approval (single-shot run for measurement).
>
> The fixture is docs/specorigin/sources/re/demo-fixture/. Outputs go to
> .specorigin/state/runs/specorigin-iter-<N>/<scope>/<skill>/<filename>.
>
> Emit ONLY the files listed in each skill's "Outputs" section using the EXACT
> filenames specified — no summary.md, no extra side-files, no renaming.
>
> Skip every <scope>/clarification-handler skill (no user input available).
>
> When all 7 scopes are done, report only: "specorigin iteration N complete."
> ```

When done, capture the session JSONL the same way.

Repeat A + B for iterations 2 and 3.

### Verifying the arms ran symmetrically

Before tallying, sanity-check the artifact counts:

```bash
for scope in re arch sec dev qa ux pm; do
  bl=$(find .specorigin/state/runs/baseline-iter-<N>/$scope -type f 2>/dev/null | wc -l | tr -d ' ')
  so=$(find .specorigin/state/runs/specorigin-iter-<N>/$scope -type f 2>/dev/null | wc -l | tr -d ' ')
  printf "  %-6s baseline=%3s  specorigin=%3s\n" "$scope" "$bl" "$so"
done
```

If the totals diverge by more than ~10%, one arm did extra work (typically: emitted summary.md files or extra side-artifacts the seed instruction was supposed to forbid). The token comparison is meaningless until artifact counts are within the same band — re-run the divergent arm before proceeding to the tally.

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

## Lessons from iteration 1

These three confounds invalidated iter-1's headline figure. The seed instructions and verification steps above are designed to prevent them.

1. **Subagent dispatch hides per-turn detail.** Iter-1's SpecOrigin run was launched via the `Agent` tool dispatching to the meta-orchestrator subagent. The parent transcript captured only the tool result with a single coarse `<usage>total_tokens: 130964, tool_uses: 87, duration_ms: 890198</usage>` line, while the baseline arm — run inline — produced 210 fully-recorded assistant turns. The two are not comparable. *Mitigation*: both arms now explicitly forbid `Agent` / `subagent_type` / `Task` dispatch in their seed instructions.

2. **Artifact-set divergence.** Iter-1's baseline produced 126 output files (52 markdown summaries + 74 JSON); iter-1's SpecOrigin produced 60 (canonical JSON only). The baseline arm interpreted "follow Skill Execution verbatim" as "produce every artifact the skill ever discusses including summary prose", while the meta-orchestrator stuck to the SKILL.md `Outputs` section. The baseline therefore did ~2× the work, biasing its token count upward. *Mitigation*: the seed instructions now say "emit ONLY the files listed in the skill's Outputs section — no summary.md, no extras". The post-run artifact-count check rejects runs that diverge.

3. **Filename drift.** Iter-1's baseline used `component-set.json`, `governance-report.json`, `test-cases.json`, `stakeholder-map.json`; SpecOrigin used `components.json`, `governance.json`, `cases.json`, `map.json`. Same content, different names — but the comparison harness key-matches by filename, so diffs would falsely flag every artifact as different. *Mitigation*: the seed instructions now say "use the EXACT filenames the SKILL.md Outputs section specifies".

If you encounter a new confound while running iter-2, add it here before re-running iter-3 — measurement methodology drift is the worst kind of measurement bug.

## Limitations

- The "baseline" arm here is *Claude Code without a planner*, not *Claude Code with no framework at all*. The agent harness's own system prompt, tool budgets, and internal cache management are present in both arms. The comparison reflects SpecOrigin's marginal contribution, not an absolute-cost ceiling.
- LLM stochasticity: 3 iterations is a noise floor. If the gate margin is tight (≤ 0.40 savings), consider running 5+ iterations for confidence.
- Cache regime asymmetry is a significant source of comparison bias. Document the regime explicitly.
- The seed instructions assume you trust the agent to follow them literally. In practice the baseline arm may shortcut occasionally (e.g. invoking a planner-like reasoning step in its head). The cost of that shortcut shows up in the measurement; treat the baseline figure as "Claude Code's best-effort walk without SpecOrigin's explicit structure," not a strict no-thinking control.
- The seed instructions also assume the agent honors the no-subagent-dispatch directive. If a run still ends up using `Agent` (visible in the transcript's `tool_use` records), discard it and re-run — the data is not salvageable.
