# Theoretical Token Ceiling Model for AI Workflows

- **Date:** 2026-07-30
- **Type:** study (design-time cost model + measured validation)
- **Status:** the model is validated against one run; the retention analysis is analytic with measured parameters
- **Feeds:** [ADR-015](../decisions/ADR-015-planning-effort.md) D3.5 (what the ceiling is denominated in) · ADR-021 (draft — cost metering and the units of a cost claim)
- **Measured against:** run `20260725-200734`, transcript `3f1ca9dc…jsonl`, 224 conductor turns

## Purpose

This model defines a **theoretical upper bound** for workflow token consumption that is independent of measured runtime data. It is intended for design-time budgeting, implementation guidance, and cost governance.

**Two questions are separated throughout, because they have opposite answers.** Conflating them is the main way a cost model misleads:

| | Question | Right answer |
| --- | --- | --- |
| **Ceiling** | What must the workflow not exceed? | The **most pessimistic** model — a bound that can be exceeded is not a bound |
| **Policy** | What should the workflow actually do? | The **cheapest** model that preserves correctness |

§Alternative-Models answers the first. §Retention-Economics answers the second, and the two recommendations differ by **11.3×**.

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

1. **Output is weighted `1.0` where it must be `5.0`.** [`collect-run-telemetry.ts`](../../specorigin/scripts/collect-run-telemetry.ts) and [`measurement/tally-transcript.ts`](../../measurement/tally-transcript.ts) both compute `billable_steady_state = input + output + 0.1·cache_read + 1.25·cache_creation`. Cache weights are right; output is not. **The framework under-reports its own cost by 33 %** on the measured run — and output is **31 % of true cost from 1.2 % of token volume**.
2. **[`MEASUREMENT.md`](../design/MEASUREMENT.md)'s headline metric omits the dominant term.** It defines `billable = input_tokens + output_tokens`, justified by *"cache reads are not free but are materially cheaper."* True per token, false in aggregate: cache reads are **50 % of this run's real cost**. The metric captures **31 %** of it — and the omitted 69 % is precisely the part that grows quadratically with workflow length, i.e. the part an effort axis is designed to reduce.

**Three incompatible definitions of "billable" are live in the repository, spanning 84×** on the same run: `353,072` (MEASUREMENT.md) · `4,243,058` (`billable_steady_state`) · `29,613,925` (`billable_raw`). Corrected ITE is `5,634,486`. Resolving this is ADR-021's subject, not this study's.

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
| Context growth | **1,081 tokens/turn, R² = 0.9879** |
| Initial context `C₀` | 31.1 k tokens |
| Final context `C_f` | 275.7 k tokens |
| Total context read | 34.63 M raw |
| — fixed prefix × 224 turns | 6.97 M (**20 %**) |
| — **accumulated history** | **27.66 M (80 %)** |

A context growing linearly and re-read once per turn makes total cost quadratic in turn count. **R² = 0.988 says the framework already behaves exactly as the full-retention model predicts.**

**So the model's chief claimed virtue — conservatism — is absent.** A bound that coincides with observed behaviour carries no safety margin: there is nothing between the budget and the reality. This does not invalidate using it as the ceiling (see §Recommendation); it removes the reason to feel comfortable about it.

**Cost is quadratic in *turns*, not in actions.** The run spent **224 turns on 23 actions** — 9.7 turns per action — with only **118 tool calls**, meaning roughly half the turns performed no tool work. Turn count, not action count, is the quantity the exponent applies to. Any model expressed per *action* inherits an unstated turns-per-action factor, and that factor is where the variance lives.

#### What accumulates — and what does not

The mechanism is **not** artifact content being pulled into the conductor's context. `orchestrator.md` line 118 declares the dispatch contract as *"receive output path + structured summary"*, and line 20 already prescribes isolated dispatch *"when planning is state-rich (its reads would otherwise land in your context and be re-paid every turn)."* Measured:

- all `tool_result` content across the whole run: **~58 k tokens** of the 244.6 k accumulated;
- so **~76 % of the growth is the conductor's own messages**, not returned data;
- growth of 1.08 k tokens/turn is an ordinary tool result, not an artifact.

**The declared contract is holding.** The accumulation is the unavoidable cost of a 224-turn agentic conversation, not a conformance defect. Any remedy therefore has to reduce **turns** or **what is admitted per turn** — not what the conductor reads.

#### A scope limit that changes the number

The transcript contains **zero sidechain records**, so the 25 subagent dispatches' own consumption is **absent from the 29.6 M figure**. Whatever `re/reverse-engineering` spent reading the target across 55.5 minutes is not counted anywhere. **Total run cost is understated by an unquantified amount.** Concurrent sessions existed in the same window (one with 634 M cache-read), so this cannot be repaired by summing transcripts — it needs session-scoped attribution, which [ADR-019](../decisions/ADR-019-route-attribution.md)'s routing ledger now provides.

## Alternative Models

### Bounded Window

Only the most recent *k* outputs are retained. Growth becomes approximately linear rather than quadratic.

### Per-Action Reuse Map

Each action declares which previous outputs it consumes, modelling the actual dependency graph. Generally yields the most realistic budget — and SpecOrigin already has the declaration it needs: `consumes:` ([ADR-014](../decisions/ADR-014-dependency-modes-and-coverage.md)).

## Retention Economics

The three models are usually compared as a straight trade — *retention burns context, eviction burns re-reads.* **Measured against the run, that framing is wrong in two ways.**

### 1. Retention is not "saving input tokens" — it costs 11.3× more than re-reading

| | |
| --- | --- |
| unique tokens accumulated | 244.6 k |
| cache-read spent carrying them | 27.66 M raw = **2.77 M ITE** |
| ⇒ each accumulated token was re-read | **113 times** |
| ⇒ retention cost per token | **11.3× ITE** |
| a single fresh re-read | **1.0× ITE** |

Retaining content is cheap *per event* and expensive *in aggregate*, because the aggregate multiplies by every remaining turn. This is the same error as MEASUREMENT.md's *"cache reads are materially cheaper"* — correct per token, off by an order of magnitude once multiplied by 113.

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
| none | 3.46 M | — | 0/224 | — |
| 200 k | 3.17 M | 8 % | 63/224 | 15 |
| 150 k | 2.75 M | 20 % | 106/224 | **47** |
| 100 k | 2.04 M | 41 % | 173/224 | **142** |
| 60 k | 1.30 M | **62 %** | 198/224 | **360** |

At a 60 k cap the saving funds **360 extra re-read turns** — in a run that had **224 turns in total**. The cap cannot plausibly lose. The models are therefore **not independent alternatives**: a reuse map is expensive under full retention and cheap under a bound, so the bound must be chosen first.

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
| **Reduce turns** | batch gates and audits instead of one stdout per action per check | **No** — 224 turns / 118 tool calls / 23 actions is the largest unexploited lever found here |
| **Declare reuse** | `consumes:` already names what each action needs | Yes — unused for cost purposes |

The turn count is where the exponent lives, and it is the one lever with no mechanism at all today.

## Recommendation

**For the ceiling: keep the Worst-Case Full-Retention Model.** A budget that can be exceeded is not a budget, and the measurement shows this model *describes* current behaviour, so a tighter ceiling would under-budget real runs. Its original justifications hold — deterministic, implementation-independent, robust to future pruning changes — with one correction: **it is not conservative.** Record that, so nobody reads the bound as carrying slack it does not have.

**For policy, the opposite: bound the window, and choose the bound before modelling reuse.** Full retention costs 11.3× a read-once policy; a 60 k cap saves 62 % of cache-read cost and funds more re-read turns than the entire run contained. A Per-Action Reuse Map is the right *second* step — it needs no new declaration, since `consumes:` already exists — but it is mis-costed until a bound exists.

**Express the ceiling in tokens — ITE works on every harness.** Corrected 2026-07-30: an earlier draft of this section claimed turns are the billing unit on non-API harnesses because *"Copilot Business bills premium requests, not tokens."* **That is out of date.** Since **1 June 2026** GitHub Copilot bills **usage-based, in GitHub AI Credits**, and *"usage is calculated based on token consumption, including input, output, and cached tokens, using the listed API rates for each model."* Premium request units and their per-model multipliers are **legacy**. Copilot Business is $19/user/month including $19 of monthly credits; code completions and Next Edit suggestions consume none.

Two consequences, one in each direction:

- **ITE gets stronger, not weaker.** Both harnesses now bill the same four token categories at model-published rates, so one denomination converts to money on both. The portability objection to a token ceiling is gone.
- **Turns keep their role, but on different grounds.** They are no longer a *billing unit* — they are the **exponent's base**: cost = Σ(context per turn), and context grows linearly in turns, so turns are what the quadratic applies to. That is a causal claim about this framework, not a claim about any vendor's price list, and §Retention-Economics is where it is evidenced.

**One genuine harness asymmetry survives, and it is an envelope rather than a unit.** Copilot's credits are a **monthly allowance per seat**; API billing is pay-as-you-go. So the operator-facing figure differs in kind — *"this run consumes N % of your monthly seat allowance"* versus *"this run costs $X"* — even though the underlying quantity is identical. Converting this run's **5.63 M ITE** into either requires the model's published per-token rate, which is deliberately not asserted here.

**Standing method note.** This correction is the second time in this work that a confidently stated external fact was wrong and a measured internal fact was right. Vendor pricing and harness behaviour are **dated facts** and belong behind a citation with a date, never in an unqualified sentence. The framework's own measurements are reproducible; a pricing model from memory is not.

## Limits of this study

1. **One run, one target, one model.** `n = 1` for the trajectory fit; R² = 0.988 measures linearity within that run, not reproducibility across runs.
2. **Subagent cost is absent** (§Scope-limit). Every figure here is conductor-only, so all absolute numbers are floors.
3. **The retention economics are analytic, not measured.** The 11.3× and the break-even table are derived from measured parameters (`C₀`, `C_f`, slope, turn count, weights) — no run has been executed under a cap, so the savings column is a projection.
4. **`W_cache_write` depends on TTL** (1.25 at 5 min, 2.0 at 1 h) and the run's TTL is not recorded. Cache writes are 19 % of ITE here, so the choice moves the total by ~3 %.
5. **The break-even model charges one turn per re-read.** A conductor that batches several re-reads into one turn shifts the threshold in retention's disfavour.

## Glossary

Pinned because two errors in producing this study were **definitional, not arithmetic**: *"there are more turns than actions, which is suspicious"* (both true, different units) and *"every result persists in the conductor's context"* (results do not; the conductor's own messages do). Counts below are from run `20260725-200734`.

| Term | Definition | This run |
| --- | --- | --- |
| **Turn** | **One model call.** In a transcript, one assistant record carrying a `usage` block. Not a user↔assistant exchange, and not a tool call. | **224** |
| **Conductor turn** / orchestrator turn | A turn belonging to the orchestrator's own conversation, as distinct from a subagent's. Every turn here is one. | 224 |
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
| **ITE** (input-token-equivalent) | Cost normalised to one fresh input token: `input×1 + cache_read×0.1 + cache_write×1.25 + output×5`. Model-independent in ratio; money is one multiplication. | **5.63 M** |
| **`billable_raw`** | `input + output + cache_creation + cache_read`, unweighted. Overstates cost ~5× by pricing cache reads as fresh input. | 29.6 M |
| **`billable_steady_state`** | The framework's cost-weighted figure — **currently under-weights output 5×** (see §The-weights). | 4.24 M |
| **AI Credit** | Copilot's billing unit since 1 June 2026. Consumed by token usage (input, output, cached) at each model's published API rates. Business: $19/seat/month including $19 of credits. | — |
| **Premium request unit (PRU)** | **Legacy.** Copilot's pre-June-2026 unit — one per model interaction, times a per-model multiplier. Superseded; retained here only so older analyses can be read correctly. | — |
