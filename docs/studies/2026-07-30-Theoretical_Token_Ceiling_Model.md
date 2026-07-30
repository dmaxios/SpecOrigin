# Theoretical Token Ceiling Model for AI Workflows

- **Date:** 2026-07-30
- **Type:** study (design-time cost model + measured validation)
- **Status:** the model is validated against one run; the retention analysis is analytic with measured parameters
- **Feeds:** [ADR-015](../decisions/ADR-015-planning-effort.md) D3.5 (what the ceiling is denominated in) · ADR-021 (draft — cost metering and the units of a cost claim)
- **Measured against:** run `20260725-200734`, transcript `3f1ca9dc…jsonl`, **90 de-duplicated conductor API calls**
- **⚠ Corrected 2026-07-30 (same day, before merge):** the first draft summed the raw transcript, counting **134 streaming duplicate records** as if they were separate model calls. Every absolute figure was ~2.2× too high. See §Correction.

## Purpose

This model defines a **theoretical upper bound** for workflow token consumption that is independent of measured runtime data. It is intended for design-time budgeting, implementation guidance, and cost governance.

**Two questions are separated throughout, because they have opposite answers.** Conflating them is the main way a cost model misleads:

| | Question | Right answer |
| --- | --- | --- |
| **Ceiling** | What must the workflow not exceed? | The **most pessimistic** model — a bound that can be exceeded is not a bound |
| **Policy** | What should the workflow actually do? | The **cheapest** model that preserves correctness |

§Alternative-Models answers the first. §Retention-Economics answers the second, and the two recommendations differ by **4.6×**.

## Correction — de-duplication, and what it does and does not move

The first draft of this study summed **every** usage-bearing record in the transcript. Claude Code emits **several streamed assistant records per API response, each carrying the same `usage` block**, so that over-counts. The repository already knew this and already fixed it — [`tally-transcript.ts`](../../measurement/tally-transcript.ts) de-duplicates on `requestId ?? message.id`, measured at **104–162 % inflation** across this corpus (WP-R5, commit `d24e59e`).

**134 of 224 records in this transcript are duplicates.** Corrected figures, whole transcript:

| | first draft (raw) | **corrected (de-duplicated)** |
| --- | --- | --- |
| model calls | 224 | **90** |
| `billable_raw` | 35.05 M | **14.18 M** |
| **ITE** | 5.63 M | **2.73 M** |
| growth per call | 1,081 | **2,580** |
| R² of linear growth | 0.9879 | **0.9715** |
| retention vs. one re-read | 11.3× | **4.6×** |
| output share of cost | 31 % | **26 %** |

**What is unchanged, and this is the point:** `C₀` = 31.1 k, `C_f` = 275.7 k, and the **20 % fixed / 80 % accumulated split — identical to the digit.** De-duplication removes records, not context: the trajectory endpoints are real measurements either way, and the ratio is scale-free. **Every structural conclusion survives; only the absolute magnitudes move.**

### The same defect is in the repository's most-cited number

`run-telemetry.json` for this run was collected **2026-07-26 09:39 UTC**. The de-duplication fix landed **the same day at 19:38 UTC** — ten hours later — and the run's telemetry was never re-collected. The file carried no `duplicate_records_skipped` field at all, which is what identifies it as pre-fix output.

> **`29.6 M billable tokens / 174 turns` is a pre-fix figure. Re-collected with the current collector over the same window: `13,598,690` and `79` — the recorded number is 2.18× inflated**, squarely inside WP-R5's measured 104–162 % band.

That figure is quoted in **eight tracked documents**, including [ADR-015](../decisions/ADR-015-planning-effort.md)'s Context and [PROMOTION.md](../decisions/PROMOTION.md). It is **drift from a fix already shipped** (ADR-018 D1's first row) — a conformance sweep, not a decision, and out of scope for this study. The run's own `run-telemetry.json` has been re-collected.

**Note what does *not* change: ADR-015's promotion gate.** It is expressed as a *relative* reduction (*"≥ 60 % fewer than the baseline"*), so only the baseline's printed value is wrong, not the threshold.

## Action-Level Ceiling

Each workflow action is modeled as:

```text
ITE = (T_cache × W_cache) + (T_input × W_input) + (T_output × W_output)
```

where:

- **Cached prefix** — system prompt, skill body, manifest slices; re-read by each model call.
- **Input** — user input, retrieved context, tool overhead.
- **Output** — fixed template plus bounded variable output.
- **Weights** are **input-token equivalents (ITE)**, making the model independent of any particular Claude model or pricing version — the price *ratios* are stable across model tiers even as absolute prices differ.

Retry and safety factors are applied after the base calculation.

### The weights, and a correction they force

| term | weight | note |
| --- | --- | --- |
| fresh input | **1.0** | the numeraire |
| cache read | **0.1** | cheap per token — and see below, this is where the model is most often misread |
| cache write | **1.25** | 5-minute TTL; **2.0** at 1-hour TTL |
| **output** | **5.0** | consistent across Claude tiers (input:output = 1:5) |

**Two defects in the framework's current instrumentation follow directly**, both found by applying these weights to the measured run:

1. **Output is weighted `1.0` where it must be `5.0`.** [`collect-run-telemetry.ts`](../../specorigin/scripts/collect-run-telemetry.ts) and [`measurement/tally-transcript.ts`](../../measurement/tally-transcript.ts) both compute `billable_steady_state = input + output + 0.1·cache_read + 1.25·cache_creation`. Cache weights are right; output is not. **The framework under-reports its own cost by 20 %** on the measured run — and output is **26 % of true cost from 1.0 % of token volume**.
2. **[`MEASUREMENT.md`](../design/MEASUREMENT.md)'s headline metric omits the dominant term.** It defines `billable = input_tokens + output_tokens`, justified by *"cache reads are not free but are materially cheaper."* True per token, false in aggregate: cache reads are **51 % of this run's real cost**. The metric captures **26 %** of it — and the omitted **74 %** is precisely the part that grows quadratically with workflow length, i.e. the part an effort axis is designed to reduce.

**Three incompatible definitions of "billable" are live in the repository, spanning 104×** on the same run (re-collected, de-duplicated, same window as the original): `131,346` (MEASUREMENT.md) · `2,018,160` (`billable_steady_state`) · `13,598,690` (`billable_raw`). Corrected ITE is **`2,536,424`**. Which figure the Phase-1 gate should read is an open decision, not this study's to take.

## Workflow-Level Ceiling

The workflow ceiling is the sum of all action ceilings plus the cost of re-reading previous results.

### Worst-Case Full-Retention Model

Assumption:

> Every subsequent action includes all previous action results in its context.

For **n** actions, each action's output is re-read by every later action, producing quadratic accumulation:

```text
Σ (n − i) for i = 1..n−1  =  n(n−1)/2
```

Total ceiling = sum of all action ceilings + the accumulated cache-read cost of prior outputs.

#### Measured 2026-07-30 — this is not a worst case, it is the operating point

The model was checked against the conductor transcript of run `20260725-200734`:

| | |
| --- | --- |
| Context growth | **2,580 tokens/call, R² = 0.9715** |
| Initial context `C₀` | 31.1 k tokens |
| Final context `C_f` | 275.7 k tokens |
| Total context read | 14.04 M |
| — fixed prefix × 90 calls | 2.80 M (**20 %**) |
| — **accumulated history** | **11.24 M (80 %)** |

A context growing linearly and re-read once per call makes total cost quadratic in call count. **R² = 0.97 says the framework already behaves as the full-retention model predicts.**

**So the model's chief claimed virtue — conservatism — is absent.** A bound that coincides with observed behaviour carries no safety margin: there is nothing between the budget and the reality. This does not invalidate using it as the ceiling (see §Recommendation); it removes the reason to feel comfortable about it.

**Cost is quadratic in *model calls*, not in actions.** The run spent **90 calls on 23 actions** — 3.9 per action — while issuing **118 tool calls**: more tool calls than model calls, because one call can carry several. Call count, not action count, is what the exponent applies to. Any model expressed per *action* inherits an unstated calls-per-action factor, and that factor is where the variance lives.

#### What accumulates — and what does not

The mechanism is **not** artifact content being pulled into the conductor's context. `orchestrator.md` line 118 declares the dispatch contract as *"receive output path + structured summary"*, and line 20 already prescribes isolated dispatch *"when planning is state-rich (its reads would otherwise land in your context and be re-paid every turn)."* Measured:

- all `tool_result` content across the whole run: **~58 k tokens** of the 244.6 k accumulated;
- so **~76 % of the growth is the conductor's own messages**, not returned data;
- growth of 2.6 k tokens per model call spans several tool results and the reasoning around them — ordinary conversation, not an artifact.

**The declared contract is holding.** The accumulation is the unavoidable cost of a 90-call agentic conversation, not a conformance defect. Any remedy therefore has to reduce **model calls** or **what is admitted per call** — not what the conductor reads.

#### A scope limit that changes the number

The transcript contains **zero sidechain records**, so the 25 subagent dispatches' own consumption is **absent from the 29.6 M figure**. Whatever `re/reverse-engineering` spent reading the target across 55.5 minutes is not counted anywhere. **Total run cost is understated by an unquantified amount.** Concurrent sessions existed in the same window (one with 634 M cache-read), so this cannot be repaired by summing transcripts — it needs session-scoped attribution, which [ADR-019](../decisions/ADR-019-route-attribution.md)'s routing ledger now provides.

## Alternative Models

### Bounded Window

Only the most recent *k* outputs are retained. Growth becomes approximately linear rather than quadratic.

### Per-Action Reuse Map

Each action declares which previous outputs it consumes, modelling the actual dependency graph. Generally yields the most realistic budget — and SpecOrigin already has the declaration it needs: `consumes:` ([ADR-014](../decisions/ADR-014-dependency-modes-and-coverage.md)).

## Retention Economics

The three models are usually compared as a straight trade — *retention burns context, eviction burns re-reads.* **Measured against the run, that framing is wrong in two ways.**

### 1. Retention is not "saving input tokens" — it costs 4.6× more than re-reading

| | |
| --- | --- |
| unique tokens accumulated | 244.6 k |
| cache-read spent carrying them | 11.24 M = **1.12 M ITE** |
| ⇒ each accumulated token was re-read | **46 times** |
| ⇒ retention cost per token | **4.6× ITE** |
| a single fresh re-read | **1.0× ITE** |

Retaining content is cheap *per event* and expensive *in aggregate*, because the aggregate multiplies by every remaining call. Same error as MEASUREMENT.md's *"cache reads are materially cheaper"* — correct per token, wrong by 4.6× once multiplied by 46.

### 2. But a re-read's dominant cost is the extra *turn*, not the tokens

A re-read requires a tool call, which requires a turn, and **every turn re-bills the entire context**:

| context at re-read | extra-turn cost | vs. re-reading a 2 k artifact |
| --- | --- | --- |
| 60 k | 6.0 k ITE | **3.0×** |
| 150 k | 15.0 k ITE | **7.5×** |
| 275 k | 27.5 k ITE | **13.8×** |

So the naive comparison inverts: eviction's real price is turn overhead, and under full retention that overhead is crushing. **This is why the Per-Action Reuse Map appears expensive — and the appearance is an artefact of measuring it inside a full-retention context.**

### 3. The decisive result: eviction lowers the cost of eviction

Because the re-read penalty scales with context size, capping the context **makes re-reads cheap**. The two effects compound favourably:

| cap | cache-read ITE | saving | turns capped | re-read turns the saving buys |
| --- | --- | --- | --- | --- |
| none | 1.40 M | — | 0/90 | — |
| 200 k | 1.28 M | 9 % | 25/90 | 6 |
| 150 k | 1.12 M | 20 % | 41/90 | **18** |
| 100 k | 0.84 M | 40 % | 73/90 | **56** |
| 60 k | 0.53 M | **62 %** | 83/90 | **146** |

At a 60 k cap the saving funds **146 extra re-read calls** — in a run that made **90 calls in total**. The cap cannot plausibly lose. The models are therefore **not independent alternatives**: a reuse map is expensive under full retention and cheap under a bound, so the bound must be chosen first.

### 4. The break-even is size × remaining turns — not recency

Retain an item of size `S` for `R` turns, versus evict and re-read it once at context `C`:

```text
retain iff   0.1·S·R  <  S + 0.1·C        ⟺   S < 0.1C / (0.1R − 1)
```

Largest item worth **retaining**:

| turns carried `R` | `C` = 60 k | `C` = 150 k | `C` = 275 k |
| --- | --- | --- | --- |
| 20 | 6.0 k | 15.0 k | 27.5 k |
| 50 | 1.5 k | 3.8 k | 6.9 k |
| 100 | 0.7 k | 1.7 k | 3.1 k |
| 200 | 0.3 k | 0.8 k | 1.4 k |

**Retain small items and late items; evict large items early.** A bounded window keyed on **recency** therefore uses the wrong key: it evicts a small early item that was nearly free to carry, and retains a large recent one. The correct key is `size × remaining turns`.

## The constraint that decides what is actionable

**SpecOrigin cannot evict anything.** It is promptware — the harness owns the request and the context. This is already on the record as a correction to [ADR-005](../decisions/ADR-005-prompt-cache-strategy.md), which once described `cache_control` breakpoints the framework structurally cannot place.

So none of the three models is an implementation choice. What SpecOrigin *does* control is **admission** — and admission control is eviction-at-birth, entirely within promptware's reach:

| lever | mechanism | already declared? |
| --- | --- | --- |
| **Bound what a dispatch returns** | `orchestrator.md:118` — *"output path + structured summary"* | Yes — needs a **size bound** on the summary, which it lacks |
| **Reference, never inline** | artifacts by path; the reader re-reads if it needs the body | Yes, by convention; unenforced |
| **Isolate state-rich work** | `orchestrator.md:20` — subagent dispatch | Yes |
| **Reduce model calls** | batch gates and audits instead of one stdout per action per check | **No** — 90 calls / 118 tool calls / 23 actions is the largest unexploited lever found here |
| **Declare reuse** | `consumes:` already names what each action needs | Yes — unused for cost purposes |

The turn count is where the exponent lives, and it is the one lever with no mechanism at all today.

## Recommendation

**For the ceiling: keep the Worst-Case Full-Retention Model.** A budget that can be exceeded is not a budget, and the measurement shows this model *describes* current behaviour, so a tighter ceiling would under-budget real runs. Its original justifications hold — deterministic, implementation-independent, robust to future pruning changes — with one correction: **it is not conservative.** Record that, so nobody reads the bound as carrying slack it does not have.

**For policy, the opposite: bound the window, and choose the bound before modelling reuse.** Full retention costs 4.6× a read-once policy; a 60 k cap saves 62 % of cache-read cost and funds more re-read calls than the entire run made. A Per-Action Reuse Map is the right *second* step — it needs no new declaration, since `consumes:` already exists — but it is mis-costed until a bound exists.

**Express the ceiling in tokens — ITE works on every harness.** Corrected 2026-07-30: an earlier draft of this section claimed turns are the billing unit on non-API harnesses because *"Copilot Business bills premium requests, not tokens."* **That is out of date.** Since **1 June 2026** GitHub Copilot bills **usage-based, in GitHub AI Credits**, and *"usage is calculated based on token consumption, including input, output, and cached tokens, using the listed API rates for each model."* Premium request units and their per-model multipliers are **legacy**. Copilot Business is $19/user/month including $19 of monthly credits; code completions and Next Edit suggestions consume none.

Two consequences, one in each direction:

- **ITE gets stronger, not weaker.** Both harnesses now bill the same four token categories at model-published rates, so one denomination converts to money on both. The portability objection to a token ceiling is gone.
- **Turns keep their role, but on different grounds.** They are no longer a *billing unit* — they are the **exponent's base**: cost = Σ(context per turn), and context grows linearly in turns, so turns are what the quadratic applies to. That is a causal claim about this framework, not a claim about any vendor's price list, and §Retention-Economics is where it is evidenced.

**One genuine harness asymmetry survives, and it is an envelope rather than a unit.** Copilot's credits are a **monthly allowance per seat**; API billing is pay-as-you-go. So the operator-facing figure differs in kind — *"this run consumes N % of your monthly seat allowance"* versus *"this run costs $X"* — even though the underlying quantity is identical. Converting this run's **2.54 M ITE** into either requires the model's published per-token rate, which is deliberately not asserted here.

**Standing method note.** This correction is the second time in this work that a confidently stated external fact was wrong and a measured internal fact was right. Vendor pricing and harness behaviour are **dated facts** and belong behind a citation with a date, never in an unqualified sentence. The framework's own measurements are reproducible; a pricing model from memory is not.

## Limits of this study

1. **One run, one target, one model.** `n = 1` for the trajectory fit; R² = 0.988 measures linearity within that run, not reproducibility across runs.
2. **Subagent cost is absent** (§Scope-limit). Every figure here is conductor-only, so all absolute numbers are floors.
3. **The retention economics are analytic, not measured.** The 4.6× and the break-even table are derived from measured parameters (`C₀`, `C_f`, slope, call count, weights) — no run has been executed under a cap, so the savings column is a projection.
4. **`W_cache_write` depends on TTL** (1.25 at 5 min, 2.0 at 1 h) and the run's TTL is not recorded. Cache writes are 19 % of ITE here, so the choice moves the total by ~3 %.
5. **The break-even model charges one turn per re-read.** A conductor that batches several re-reads into one turn shifts the threshold in retention's disfavour.

## Glossary

Pinned because two errors in producing this study were **definitional, not arithmetic**: *"there are more turns than actions, which is suspicious"* (both true, different units) and *"every result persists in the conductor's context"* (results do not; the conductor's own messages do). Counts below are from run `20260725-200734`.

| Term | Definition | This run |
| --- | --- | --- |
| **Turn** / model call | **One API response.** NOT one transcript record: streaming emits several records per response, each repeating the same `usage`, so a raw record count over-counts — de-duplicate on `requestId ?? message.id`. This distinction cost this study a full revision. | **90** (from 224 records) |
| **Conductor turn** / orchestrator turn | A turn belonging to the orchestrator's own conversation, as distinct from a subagent's. Every turn here is one. | 90 |
| **Action** | **One entry in `PlannerOutput.actions[]`** — a planned skill invocation with an id (`a9`, `s5`). Far coarser than a turn: an action costs several turns to dispatch, validate, gate and record. | **23** |
| **Tool call** | One `tool_use` block inside an assistant message. Several may share one turn; **a turn may contain none** — about half here did not. | **118** |
| **Dispatch** | The act of invoking a skill: **inline** (in the conductor's own context) or as an **isolated subagent**. Retries produce extra dispatches for one action. | 25 `Agent` calls covering 20 actions (`a16`, `a17` retried 3× each) + 1 consultation; 3 actions inline |
| **Sidechain** | A subagent's own turns, marked `isSidechain: true`. **Zero here — so subagent token cost is absent from every figure in this study.** | **0** |
| **Context** | Tokens the model reads on one turn: `input + cache_read + cache_creation`. The quantity that grows. | `C₀` 31.1 k → `C_f` 275.7 k |
| **Accumulated history** | Context minus the initial prefix — what the conversation has added. Charged at `cache_read` on **every later turn**, which is the quadratic term. | 244.6 k unique, read 113× each |
| **Run** | One PLAN & APPROVE → FIRE → JUDGE cycle, identified by a run id (`20260725-200734-…`) and rooted at a `<run-dir>`. | 1 |
| **Session** | One harness conversation, identified by `session_id`. **Orthogonal to a run:** a session may contain several runs, part of one, or none — which is why cost attribution needs session scoping ([ADR-019](../decisions/ADR-019-route-attribution.md)). | ≥ 2 concurrent in the window |
| **Hook event** | A harness-emitted event SpecOrigin observes — `UserPromptSubmit`, `PreToolUse`. Observational; only `PreToolUse` can decide. Not a turn and not billed. | — |
| **Record** | One appended line in a ledger (`routing.jsonl`, `integration-ledger.jsonl`). Several records may describe one turn; reconciliation picks the most specific. | — |
| **ITE** (input-token-equivalent) | Cost normalised to one fresh input token: `input×1 + cache_read×0.1 + cache_write×1.25 + output×5`. Model-independent in ratio; money is one multiplication. Emitted as `tokens.billable_ite` with its `weights`. | **2.54 M** (windowed) |
| **`billable_raw`** | `input + output + cache_creation + cache_read`, unweighted. Overstates cost ~5× by pricing cache reads as fresh input. | 13.60 M |
| **`billable_steady_state`** | The framework's cost-weighted figure — **under-weights output 5×**, so it runs 20 % low. Retained unchanged: it is a declared ADR-005 gate figure (see §The-weights). | 2.02 M |
| **AI Credit** | Copilot's billing unit since 1 June 2026. Consumed by token usage (input, output, cached) at each model's published API rates. Business: $19/seat/month including $19 of credits. | — |
| **Premium request unit (PRU)** | **Legacy.** Copilot's pre-June-2026 unit — one per model interaction, times a per-model multiplier. Superseded; retained here only so older analyses can be read correctly. | — |
