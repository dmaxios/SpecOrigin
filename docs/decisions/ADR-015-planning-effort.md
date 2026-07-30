# ADR-015: Planning effort — S/M/L/custom, an enforced token budget, and hierarchical resolution

- **Status:** Draft
- **Date:** 2026-07-26
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-014](ADR-014-dependency-modes-and-coverage.md) (soft edges — without them tiers are cosmetic) · [ADR-004](ADR-004-profiles.md) (the include/override resolution pattern this copies) · [ADR-010](ADR-010-operation-modes.md) (owns the term *operation mode*; this axis is deliberately named differently) · [ADR-011](ADR-011-planning-as-skills.md) (planners as skills — the unit effort attaches to) · [plan-size study](../studies/2026-07-26-plan-size-and-runtime-analysis.md) §4.1, §4.4, §4.8

## Context

The framework has never given a planner an input meaning *"cheap"*. [`PlannerOutput.schema.yaml`](../../specorigin/schemas/PlannerOutput.schema.yaml) requires `planner`, `actions`, `confidence`, `metadata` — no budget, no effort, no per-action cost. No skill declares a cost class.

Meanwhile every incentive in the prompt surface points the other way:

- *"Do not emit aspect-gated skills whose aspects are unmet… silent omission reads as 'nothing to do here'"* — `arch/plan`
- *"Append bridge actions when the user goal … asks for 'the full set'"* — same file
- A **Definition of Done** section in all 170 `SKILL.md` files
- Governance skills whose entire purpose is coverage completeness

**Not one instruction anywhere in the framework rewards a shorter plan.** The observed result: a two-artifact goal produced 23 actions and 13.6 M billable tokens, and the planner was right to do so under the contracts it was given.

Effort is the missing input. It is not, on its own, sufficient — [ADR-014](ADR-014-dependency-modes-and-coverage.md) is what makes a short plan *legal* — but without it there is nothing for the operator to say.

## Decision

**A single `effort` axis with values `S` / `M` / `L` / `custom`, defaulting per run and overridable per scope, enforced as an absolute token ceiling rather than expressed as prompt guidance.** The three named tiers carry preset ceilings; `custom` is the same mechanism with the ceiling supplied by the operator (D5).

The planner's problem under that ceiling has **two** constraints, not one: fit the budget **and** deliver the artifacts the operator asked for. Where both cannot hold it says so at PLAN time (D3.5). Action count survives as a breadth guard for the approval surface — **not** as the definition of effort, and not as enforcement of the budget (D2, D3.3).

### D1 — The axis is named `effort`, and its values are sizes

Not *operation mode*: [ADR-010](ADR-010-operation-modes.md) owns that term for the three-roots model, and colliding would make every future search ambiguous.

`S` / `M` / `L` in preference to `basic` / `intermediate` / `advanced`. The latter reads as a claim about the **user's** expertise, which reliably invites the wrong selection ("I am not a beginner"); `S/M/L` reads as a claim about **this task**, which is the choice actually being made.

**`custom` is the fourth value and it is not a fourth size.** It is the same axis with the number named directly instead of chosen from three presets — *"this run gets 8 M tokens"* rather than *"this run gets M's ceiling, whatever that currently is"*. Everything downstream reads one field either way, which is what keeps it one axis rather than two (D5).

### D2 — Effort is a **budget**, enforced; action count is a backstop, not the definition

A tier that exists only as a prompt adjective will be ignored within two turns, because the incentive gradient described in Context is unchanged by an adjective. So effort must be enforced. The question is *what* it caps.

**It caps a budget, denominated in tokens.** The planner fits as many actions as the budget allows; **action count is an outcome, not an input.**

**Two figures, two currencies, and the distinction is deliberate.** The ceiling is **tokens**, because tokens are metered and enforcement must not depend on a prediction (D3.5). The `budget` block D3.1 defines and the approval surface renders is in **minutes**, because *"when will this finish?"* is the operator's question and no operator budgets in tokens. So the estimate informs and ranks; the counter enforces. Conflating them is what produced the circular fraction D3.5 removed.

```yaml
effort:
  # max_tokens is an ABSOLUTE ceiling (D3.5). The values are an open decision —
  # see the note below; they are not derivable from the one run on record.
  S: { max_tokens: <TBD>, max_actions: 5,  soft_deps: degrade, consultation: skip, verify: batched }
  M: { max_tokens: <TBD>, max_actions: 12, soft_deps: degrade, consultation: 1,    verify: batched }
  L: { max_tokens: <TBD>, max_actions: 30, soft_deps: require, consultation: 2,    verify: per-phase }

# `custom` is not a preset — it is supplied per run (D5). It sets the ceiling and
# nothing else; the remaining dials come from a named tier, because they are
# behavioural switches and there is no operator-meaningful way to interpolate
# `soft_deps` or `verify` from a token count.
#   effort: custom
#   effort_custom: { max_tokens: 8_000_000, inherits: M }   # inherits defaults to M
#   effort_custom: { max_tokens: null,      inherits: L }   # no ceiling — see D5
```

**There is deliberately no `unlimited` tier.** Not because uncapped runs are illegitimate — the calibration case is real — but because a fourth *preset* would put the pre-ADR failure mode on the same menu as the fix. Uncapped is reachable only as `custom: { max_tokens: null }`, which requires having already left the preset path (D5).

**The three ceiling values are an open decision and deliberately left `<TBD>`.** The only anchor on record is the observed run: **13.6 M billable tokens for 23 actions** at what was effectively `L`. Deriving `S` and `M` from that single point is the *"invent a curve from one run"* error this ADR has already made twice under different names — so the numbers are the author's call against a second measured run, not this ADR's to guess.

**The ceiling is a token count and not a letter**, deliberately: `XS/S/M/L/XL` are already [WP-E8](../design/2026-07-26-planning-effort-execution-plan.md)'s *target size bands*, so a `budget: xs | m | l` field alongside effort tiers `S/M/L` would make *"band M at effort M with budget m"* a sentence someone has to parse — the same ambiguity at config level that this decision removed from the prose.

#### Why not `max_actions` as the definition

Because it does not bound what the operator cares about. Take the five heaviest actions from run `20260725-200734`:

| | minutes |
| --- | --- |
| `a9 re/reverse-engineering` | 55.5 |
| `s5 sec/agentic-threat-model` | 35.3 |
| `a16 arch/decision-record` | 21.2 |
| `s3 sec/threat-model` | 15.7 |
| `a17 arch/governance-check` | 14.1 |
| **total** | **141.8 — a 2.4 h run, inside `max_actions: 5`** |

`S` promises a small, cheap plan and would deliver a 2.4-hour one. The [plan-size study](../studies/2026-07-26-plan-size-and-runtime-analysis.md) framed the problem as *"23 actions"*, but the pain was *13.8 hours*: action count was a stand-in for cost, and a poor one. Five heavy actions cost more than twenty cheap ones, and only a budget can say so.

Denominating effort as a budget also keeps one word from meaning two things: as an action count it meant plan breadth here and per-skill work in D3.1's formula. Sharing a currency with the per-action estimate, the ambiguity cannot arise.

**`max_actions` stays for exactly one reason: a guard against pathological shapes.** Fifty trivially cheap actions can fit any budget while making the approval surface unreadable — the same concern `integration.max_actions_per_round: 12` already encodes. It is **not** a fallback for the budget and never was: it bounds breadth, not the cost of a single action (D3.3).

`soft_deps: require` at `L` means a `prefer` edge is treated as hard — which is why `L`, and only `L`, can reach `coverage: complete`.

**An over-`max_actions` plan is a planner bug**, rejected exactly as an over-broad integration plan is today and counted against the existing `circuit_breaker.max_invalid_outputs`. The count is exact, so rejection is safe.

**An over-*budget* plan is not rejected the same way**, and the reason is D3.3: the estimate that would judge it is unreliable, so a hard plan-time rejection would refuse legitimate work on a bad number. What the planner owes instead is D3.5's constraint (b) — say at PLAN time that the ceiling and the requested artifacts cannot both hold. The ceiling itself is enforced during the run, by the meter.

### D3 — Contract changes

- `effort` joins the planner input contract alongside `user_goal`, `phase_context`, `available_skills`, `scope_config`.
- `PlannerOutput` gains a `budget` block: the declared cost of the emitted plan **and what was dropped and why**. The second half is load-bearing — a tier that silently omits work reproduces the silent-omission failure `arch/plan` already warns against.
- Each skill gains an optional `cost_class: cheap | medium | heavy` — an **ordinal for ranking**, informed by [`collect-run-telemetry.ts`](../../specorigin/scripts/collect-run-telemetry.ts) durations rather than guessed, and never multiplied against a duration (D3.2, D3.3). **It lives in the sidecar [`configs/skill-cost-classes.yaml`](../../specorigin/configs/skill-cost-classes.yaml), not in `SKILL.md` frontmatter** — the same separation `skill-statuses.yaml` already makes, and for a stronger reason: a cost class is *measured*, so it changes when telemetry says so while the skill body does not change at all. In frontmatter, a recalibration across the catalog would edit N `SKILL.md` files, bust `bootstrap.lock.json`, and invalidate every touched skill's Tier-3 cache prefix — for data about observed behaviour rather than contract. Tuning constants belong in `configs/`, never in a skill.

#### D3.1 — What `budget` contains, and why none of it is a stored duration

The approval surface today shows actions, dependencies, clarifications, confidence, and expected artifacts — **and no cost of any kind.** The observed run asked its operator to approve a 23-action plan that ran 13.8 hours; nothing in the plan said so. A tier that bounds plan *length* without surfacing plan *price* leaves the operator approving a number they cannot see.

`budget` therefore carries a **per-action estimate** plus the plan-level roll-up:

```jsonc
"budget": {
  "basis":        { "target_tokens": 973000, "effort": "L", "max_tokens": 12000000,
                    "samples": 3 },
  "critical_path_minutes": { "low": 150, "high": 260 },
  "serial_sum_minutes":    { "low": 210, "high": 380 },
  "dropped": [ /* what a lower tier omitted, and why — D3 above */ ],
  "actions": {
    "a9": { "minutes": { "low": 30, "high": 90 }, "confidence": "low",
            "critical_path_share": 0.30, "samples": 1 },
    "a3": { "minutes": { "low": 1,  "high": 2  }, "confidence": "high",
            "critical_path_share": 0.01, "samples": 3 }
  }
}
```

**Nothing here is authored against a skill.** The only stored per-skill value is `cost_class` — a shape, not a duration. Every figure above is resolved at plan time:

```text
estimate(action)  =  structural_proxy(skill, inputs)               # deterministic, no telemetry
                     × run_factor                                 # fitted in-run, after k actions
plan cost         =  critical path over estimate(action) + dependencies[]
effort            =  the token CEILING the run is metered against  # D2, D3.5
                     (NOT a factor on any estimate above)
```

Note what effort is *not* in that formula: it does not scale an individual estimate. `re/reverse-engineering` on a band-M target costs what it costs; effort decides whether it is **in the plan**, and how much of it runs before the partial-results contract applies (WP-E8). Keeping effort out of the per-action estimate is what stops D2's one-word-two-levels collision reappearing here. The same skill yields different numbers on different targets, which is the point: storing `55 min` against `re/reverse-engineering` would be the absolute-per-skill-cost mistake [WP-E8](../design/2026-07-26-planning-effort-execution-plan.md) rejects — and note that this is a different claim from D3.5's absolute *ceiling*, which is a property of the run rather than of a skill.

Four properties are load-bearing:

1. **The headline is the critical path, not the sum.** In the observed run these were 3.10 h and 4.42 h — a 30 % overstatement — because independent actions overlap. `dependencies[]` is already in `plan.json`, so the critical path is derivable at plan time and is the figure that answers *"when will this finish?"*
2. **Ranges, never point values, and the width is information.** A deterministic wrapper (`secret-scan`, `change-hotspots`) estimates tightly; an interpretive skill on an unseen codebase does not. Rendering both as `~15 min` misleads. `confidence` and `samples` travel with each estimate so a one-sample guess cannot pass as a measurement.
3. **Per-action beats a total, because the value is spotting the outlier.** `a9` was 30 % of the critical path on its own. Seen at approval, that is a decision; seen afterwards, it is an autopsy. `critical_path_share` exists to be rendered as a flag.
4. **It feeds D6's select-up UI.** *"+3 more that L would add"* becomes *"+3 more, +1 h"* with no additional machinery — same data, one more field.

**Deliberately not precise.** With three recorded runs, a rendered `4 h 20 m` would be a guess wearing a number, and a wrong one erodes trust in the whole approval surface. Estimates render as bands with their sample count until the in-run fit (D3.2) supports narrowing them — which it does within a run rather than across the population.

##### D3.2 — The estimator is structural, corrected in-run *(decided 2026-07-30)*

**A per-skill cost class calibrated from past runs cannot carry the estimate.** Measured cost varies with the target project, its complexity, the model in use, and how much of the prefix was cached; size-relativity removes only the first of the four, and nothing shows the remaining ratio is stable across targets or models. Two mechanisms are used instead, chosen for what each removes:

**1. A structural proxy, as the day-one estimate.** Derived from what the skill *declares*, not from what past runs did. It is **causal rather than correlational** — a skill that reads more costs more — and it needs **zero calibration data**, which is what makes the budget startable before any telemetry exists.

The proxy has **two input terms**, and the second is not optional:

```text
proxy_units(skill) =  consumes_count × resolved_input_bytes        # framework artifacts
                   +  workspace_term(reads_workspace, target_size) # the TARGET
                   ×  delegation / max_iterations multipliers
```

**Why the second term is not optional.** Measured against the catalog on 2026-07-30: **92 of 171 skills (54 %) declare `consumes: []`**, and `consumes:` names *framework artifacts only* — never the target repository. The decisive case is the skill this whole work package exists to bound:

| `re/reverse-engineering` | value |
| --- | --- |
| observed cost | **55.5 min — 30 % of the run's 3.10 h critical path** |
| `consumes:` | **0** |
| `delegation` / `max_iterations` | none |
| reads the target repo | **yes — stated in prose only** |

A proxy computed from those three fields returns **zero** for the most expensive skill in the framework. The cost driver is reading the target, and nothing declared it.

Hence `reads_workspace:` in skill frontmatter — a declaration, so the proxy has a term for target magnitude and the estimator stops being blind precisely where it matters. It pairs with [WP-E8](../design/2026-07-26-planning-effort-execution-plan.md) item 1, which makes `arch/project-map` emit the size band that fills it. **20 skills read the target today and all 20 declared it only in prose**, which is why a conformance test ships with the field rather than after it.

**2. In-run calibration, as the correction.** After the first *k* completed actions, fit this run's own ratio of proxy units to actual cost and re-project the remainder. This is the load-bearing half: **the baseline comes from the same run, on the same target, under the same model, with the same cache state**, so all four confounds vanish rather than being modelled. No cross-run assumption is imported at all.

`cost_class: cheap | medium | heavy` is retained as the **ordinal it already is** — useful for ranking and for the select-up UI, never multiplied against a duration.

**Telemetry becomes a check on the estimator, not its source.** [`collect-run-telemetry.ts`](../../specorigin/scripts/collect-run-telemetry.ts) answers *"was the projection right?"*, which is a falsifiable question a single run can begin to answer, instead of *"what does this skill cost?"*, which needs a population it does not have.

#### D3.3 — Measured 2026-07-30: the proxy ranks, it does not budget

**A four-action calibration run against a real brownfield target refuted the estimator's load-bearing claim.** Recorded here rather than in a plan, because it changes what D3.1 and D3.2 may be relied on for.

| Action | exec | duration | tokens | tool uses |
| --- | --- | --- | --- | --- |
| `arch/change-hotspots` | deterministic | 130 s | 35,881 | 11 |
| `arch/tech-inventory` | llm | 248 s | 77,900 | 26 |
| `arch/project-map` | llm | 646 s | 125,838 | 34 |
| `arch/architecture-recovery` | llm | **1,785 s** | 111,907 | 16 |

**No available predictor explains a 13.7× duration spread.**

- **The structural proxy assigns all four the same estimate.** Identical target, all four `reads_workspace: true`, so the workspace term (170,685 of 170,686 units) flattens them. `reads_workspace:` states *whether* a skill reads the target, not *how much of it* — and the four range from "classify the whole tree" to "one `git log`".
- **Tokens held at r = +0.965 across the first three samples and fell to +0.641** when the fourth landed. `architecture-recovery` used **fewer tokens and fewer tool calls** than `project-map` and took 2.8× as long.
- **Tool uses correlate at −0.116** — no signal, wrong sign.

**So interpretive difficulty — the blind spot D3.2 expected the in-run fit to leave as a residual — is the dominant term.** It is a **5× spread in seconds-per-token**, which no scalar fit absorbs. `architecture-recovery` reads less and thinks longer (16 tool calls over 30 minutes), and interpretive depth is a property of the task, not of any declaration a skill author could make.

**What this changes:**

1. **The estimate is for RANKING, not for enforcement.** *"Which action is likely the most expensive"* survives a weak predictor. *"Stop this action at its budget"* does not.
2. **A cap needs no estimate.** *"Stop at N tokens, return what you have, hotspot-ordered, state the gap"* requires no prediction at all — which is [WP-E8](../design/2026-07-26-planning-effort-execution-plan.md) items 3 and 4, its original content. Prediction was an addition on top.
3. **Tokens are a defensible budget currency and a poor predictor.** They are billable, measurable and already collected; that they do not forecast duration does not stop them bounding it.
4. **`WEIGHTS` stays uncalibrated.** Fitting four points that scatter 13.7× would produce a curve with the authority of a measurement and the content of a coincidence — and this run already watched a *"suspiciously good"* 5.0× exec-class ratio appear at n=2 and dissolve at n=3.
5. **There is no per-action enforcement today.** `max_actions` is not a partial substitute: it bounds plan **breadth** so the approval surface stays readable, and would not have touched `a9 re/reverse-engineering` at 30 % of a 3.10 h critical path at any tier. It guards a different failure.

**A standing caution this measurement earns:** `consumes: []` is not evidence that a skill is cheap — it is evidence the skill reads something the framework never declared. Check any future estimator term against the 92 zero-`consumes` skills before trusting it, because that is where a plausible formula silently returns nothing.

##### D3.4 — Budget exhaustion is a declared checkpoint, not a truncation *(decided 2026-07-30)*

On exhaustion the run **warns and asks** — surface that the budget is spent, let the operator choose *continue* or *stop*. A third option next to the two WP-E8 had:

| On exhaustion | |
| --- | --- |
| **hard cut** | truncates mid-work; an arbitrary prefix, and a result that looks complete |
| **autonomous partial return** (WP-E8 items 3–4) | correct where the skill can order by risk and state the gap — but it decides alone whether the remainder mattered |
| **warn and ask** *(this decision)* | the operator decides, because only they know whether the remaining coverage is worth the cost on this run |

**FIRE & JUDGE is unaffected while the run stays within budget.** The ask is **conditional, not scheduled**: inside budget — the normal case, and what D3.5(a) requires the planner to aim for — nothing pauses and the non-interactive contract holds as written. Only an overrun raises the question.

That shapes how it is declared. [ADR-016](ADR-016-scheduled-verification-checkpoints.md) D3's checkpoints are **positions** in a plan; this is a **condition** on one, so PLAN & APPROVE surfaces *"you will be asked if budget X is exceeded"* rather than *"you will be asked here"*. Both satisfy D3's actual requirement — the operator knows before approving where they may be interrupted — and a conditional checkpoint may simply never fire. Declaring it is not optional: the observed run's one **un**announced mid-run block cost **9.68 hours, 70 % of a 13.76-hour span**, and an unannounced "budget spent, continue?" is that failure with a new trigger.

- the budget and its exhaustion behaviour are **surfaced at PLAN & APPROVE**, alongside the estimate;
- exhaustion registers as an ADR-008 `hitl_pause_points[]` entry — the envelope's existing pause mechanism, not a second one;
- an operator who chose *unattended* gets ADR-016 D4's substitution path: the action degrades to a partial return per items 3–4, recorded as `coverage: partial` rather than silently taken;
- **the prompt carries what is known, not just the fact of exhaustion** — remaining actions, the ordering already spent, and for a replayed frozen workflow the budget recorded at freeze time (D5). *"Continue?"* alone is a question the operator must guess at; *"this ran inside 12 M when frozen, you are at 8 M with three actions left"* is one they can decide.

**Ordering matters more than the cap** (WP-E8 item 3): a skill approaching its budget must have spent it top-down by risk, so *continue* and *stop* are decisions about real coverage rather than about an arbitrary prefix. The checkpoint does not replace that requirement — it is what the ordering makes answerable.

**And the checkpoint is not justified by the quality of the number that triggers it.** The estimate is worst for a run's first *k* actions, and D3.3 measured interpretive difficulty as the dominant term rather than the residual D3.2 expected. The justification is the inverse: because the projection is unreliable, exhaustion must reach the **operator** instead of being resolved by the estimator that mispredicted it. What does not depend on the estimate is the ceiling itself — **metered, not projected** (D3.5) — so a bad early estimate mis-*orders* the plan and may surface the checkpoint at the wrong action, but cannot let the run overspend.

#### D3.5 — The budget is an absolute per-tier ceiling in tokens, and the planner has two constraints *(decided 2026-07-30)*

**An absolute ceiling needs no estimate — only metering.** Tokens are already billable, already measured, and already collected by [`collect-run-telemetry.ts`](../../specorigin/scripts/collect-run-telemetry.ts). So each tier declares a **maximum token budget**, and the question at dispatch time is *"how much has this run spent"* — a counter, not a projection. That is why it survives D3.3, where any estimate-derived ceiling does not: a *share of the full-coverage estimate* can only be computed if that estimate can be, and D3.3 measured that it cannot.

The trade is real and accepted: an absolute ceiling is **not size-relative**, so a small target's `L` and a large target's `L` share one number. `custom` (D5) is the per-run escape hatch, and target-adaptive ceilings become possible again if a breadth term ever makes the estimate work.

**And the planner has two constraints, not one.** It must produce a plan that:

- **(a) fits the tier's token budget**, and
- **(b) delivers the artifacts the operator asked for.**

**(b) is a requirement, not an outcome.** A planner that silently emits fewer artifacts because the budget was tight has done the thing this ADR exists to prevent — reported success while quietly delivering less. So when (a) and (b) cannot both hold, the planner **must say so at PLAN time**: `dropped[]` names what the budget excluded and why (D3), and `clarifications_needed[]` carries the choice back to the operator — raise the tier, narrow the goal, or accept the named gaps.

*"Cannot do both"* is a legitimate planner output. *"Did less without saying"* is not.

**This is also what makes `custom` safe.** An operator-supplied ceiling can be set too low, and the framework cannot know in advance that it is — D3.3 measured that cost is unpredictable. What it *can* guarantee is that too low fails **loudly**: constraint (b) turns an unreachable ceiling into a PLAN-time `clarifications_needed[]` entry naming what does not fit, rather than a quietly shorter plan. So a `custom` ceiling needs no validation rule beyond the two constraints every tier already has.

### D4 — Resolution is hierarchical: per-run default, per-scope override

One axis resolved hierarchically, **not** two independent dials — two dials can contradict and would need a precedence rule regardless. This is the resolution shape ADR-004 already uses for profiles:

```yaml
effort: M                 # run default
effort_overrides:
  sec: L                  # this scope pinned higher
```

`effective_effort(scope) = effort_overrides[scope] ?? effort`. The common case is one word; contradiction is unrepresentable.

Per-scope is the correct **unit** because the planner is per-scope (ADR-011) and the integration cap this copies is already a per-planner-output cap.

**A lower effort on a consulted scope than on the primary (`arch: L`, `sec: S`) is permitted, not forbidden.** The fix for a shallow security pass is visibility, not prohibition: `effective_effort` is recorded per scope in the verdict, and any scope below `L` forces `coverage: partial` via ADR-014 D6 reason 3. A shallow pass is therefore *visibly* shallow — which is a stronger guarantee than a prohibition the operator can route around by lowering the run default instead.

### D5 — `custom` is an operator-supplied ceiling; a frozen workflow **records** its effort rather than pinning it

**`custom` supplies the ceiling directly.** D2 defines effort as a token budget, so `custom` must supply a budget: the operator names `max_tokens`, and every downstream consumer reads the same field it reads for `S`, `M` and `L`. It is also the operator's answer to D3.5's accepted loss of size-relativity — where a fixed tier ceiling is wrong for this target, `custom` says so per run, with no effort × size-band matrix existing anywhere.

**`max_tokens: null` means no ceiling.** The need is specific: on a **first run against an unknown target** every ceiling is a guess, and one set low produces a spurious *"cannot do both"* at PLAN time — the framework refusing work on the strength of an estimate it has already declared unreliable (D3.3). A calibration run must be allowed to cost what it costs, because that run is what produces the numbers later ceilings are set from.

It is safe because **the mechanism stays live rather than being removed**: metering continues, the spend is recorded, telemetry still lands — the run that could not be bounded is the run that makes the next one bounded. Three properties hold here that would not hold for an `unlimited` *tier* (alternative G):

- **It is not on the preset menu.** D6's select-up surface offers `S` with `L` expandable; reaching uncapped takes a deliberate second step.
- **The verdict records the number, or explicitly its absence.** `effective_effort: 50000000` says what a run was allowed; `unlimited` says only that someone declined to say.
- **`inherits` is still required**, so an uncapped run still declares `soft_deps` / `consultation` / `verify` — and cannot reach `coverage: complete` unless it inherits `L`. Removing the ceiling does not silently upgrade the coverage claim.

#### A frozen workflow's identity is its step sequence

**A workflow is frozen because of *what it does*, not because of *what it cost*.** Pinning the budget into the descriptor would bind a run condition into an artifact identity, and the reductio is immediate: one action sequence approved under three ceilings would become **three workflows** — `brownfield-opening@S`, `@M`, `@L` — when it is plainly one. Replay means *these actions, in this order, again*; the budget a past run happened to hold is provenance about that run.

So the budget is **recorded, not pinned**:

- The descriptor records the effort and ceiling in force at freeze time, in `metadata` — provenance, alongside `frozen_at` and `frozen_from_run_id`.
- **Replay runs under the current run's budget.** If it differs from the recorded one, that is **reported, not refused.** Replaying a brownfield chain cheaply against a small target is a legitimate use, not an abuse, and this is the same posture ADR-014 takes throughout: **record the degradation, do not forbid the run.** A pin would make a frozen workflow unusable at any other effort.
- **Notify on Cap.** The recorded ceiling is what makes D3.4's exhaustion checkpoint *informative* instead of a bare prompt: *"this workflow ran inside 12 M when it was frozen; you are at your 8 M ceiling with three actions left"* is a question the operator can answer. Without it, D3.4 can only ask *"budget spent, continue?"* and leave them guessing.

The worry a pin was meant to answer — *"a replay silently inherits whatever defaults exist at replay time"* — is real, but the defect in it is the **silence**, not the inheritance. Recording makes the difference visible; pinning prohibits the difference, which is a heavier instrument aimed at the wrong target.

#### What stays mandatory

Replay MUST re-run ADR-014 D3's absence resolution rather than reuse the frozen answers. **The plan is frozen; the disk is not.** An artifact present at freeze time may be absent, stale, or foreign-run at replay.

This is about **correctness** — the frozen plan asserts facts about a filesystem that has since moved — where the withdrawn effort pin was about identity. Recording field and replay report: WP-E6 item 4.

### D6 — Approval presents the cheap plan and offers the expensive one

A 23-item checklist with every box pre-checked is approved as-is nearly every time; the anchor does the deciding. PLAN & APPROVE presents the **S plan checked**, with an expandable *"+N more that L would add"*. Same information, opposite default.

Deselection is dependency-aware: `dependencies[]` is already in `plan.json`, so unchecking an action reports its cascade — *"also drops a9, a10, a14, a15 — you lose your target artifact."* Without the cascade an operator deselects scaffolding and receives a plan that cannot run.

### D7 — Approval may be staged at phase boundaries

Approve *prepare + execute*, inspect what returns, then decide whether *validate + verify* is warranted. This composes with [ADR-016](ADR-016-scheduled-verification-checkpoints.md)'s phase model and makes even an `L` plan feel short without shortening it.

### D8 — Accepted consequence: `S` runs end in `pass-with-gaps` by construction

ADR-014 D6's reasons 1 and 3 together mean an `S`-tier run can never reach `coverage: complete`. **This is intended.** Under `S` only the cheap subset was scheduled, so a clean `pass` would be false.

The consequence — `pass` becomes a genuinely rare outcome reserved for full-effort runs — is accepted deliberately. The rejected alternative was to scope coverage to *"whatever this tier defines as complete"*, which would make `pass` mean four different things depending on a dial invisible from the verdict, reintroducing precisely the vacuity ADR-014 exists to remove.

## Interaction with the existing token-reduction decisions

Two prior decisions are about token consumption, and this ADR touches both.

**[ADR-005](ADR-005-prompt-cache-strategy.md) — prompt-cache strategy.** The `effort:` config block lands in `configs/specorigin.yaml`, which is **Tier 1** (run-stable, re-read by every model call). Tier 1 measured 122,820 / 131,072 bytes on 2026-07-26 — 93.7 %, 8,252 bytes of headroom. The block is small (~600 bytes) but it is not free, and D3's `cost_class` frontmatter must **not** widen the cross-scope `MANIFEST.md`, which is already 45.5 % of Tier 1.

`effort` as a *runtime value* is unaffected: it is a per-invocation planner input and therefore sits in ADR-005's uncached DYNAMIC tier alongside the user goal and per-action parameters. Only the *config* is cached.

**`token_gates` in [`specorigin.yaml`](../../specorigin/configs/specorigin.yaml)** — `phase_1_floor: 0.30`, `phase_3_floor: 0.50`. **These are a different measurement from this ADR's gate and must not be conflated.** The token gates measure *SpecOrigin versus a non-SpecOrigin baseline*, net of planner envelope cost. This ADR's gate measures *effort `S` versus the observed `L`-equivalent run of the same goal, inside SpecOrigin*. A future reader comparing "60 %" against "phase_3_stretch: 0.65" would be comparing unrelated quantities.

**The relationship is nonetheless positive, and worth recording.** ADR-004 and ADR-005 are both Draft awaiting Phase 1 measurement. The observed run spent 13.0 M of 13.6 M raw tokens on cache reads — 79 conductor turns at ~165 k each — because every completed action's result joins the conductor's context and is re-billed on every subsequent turn. Fewer actions means fewer turns means less context growth, so a working effort axis **reduces the quantity ADR-005's own gate measures** and makes the Phase 1 measurement cheaper to run. This ADR does not claim that reduction as its own; it notes the direction so the two gates are not read as competing.

## Implementation notes

- **Two enforcement points, not one, and they are different mechanisms.** `max_actions` and D3.5's two constraints are checked in the conductor's plan-validation step, next to the existing schema check, so an over-cap plan takes the same path as a schema-invalid one. The token ceiling is enforced *during* the run by a **counter** — D3.4's checkpoint fires off the meter, not off the plan-time estimate, which is what makes it independent of the estimator D3.3 discredited.
- The `budget` block's "what was dropped" list is the input to D6's *"+N more that L would add"* rendering; both read the same data.
- `cost_class` stays advisory — an **ordinal for ranking**, per D3.2, never multiplied against a duration. D3.3 measured that no calibration in prospect makes it load-bearing, so it does not become the gate "once telemetry supports it". The gate is the metered token ceiling (D3.5); `cost_class` orders the plan under it.

## Alternatives considered

**A. Per-run effort only.** Simpler, but a run that legitimately wants a deep architecture pass with a quick security screen has no way to say so, and the operator's workaround is to lower the whole run.

**B. Per-scope effort only, no run default.** Forces the operator to name every scope on every run for the common case where one word suffices.

**C. Two independent dials (run *and* scope, both authoritative).** Rejected: contradiction is representable and requires a precedence rule anyway — which is D4 with extra steps.

**D. `basic` / `intermediate` / `advanced` / `customized`.** Rejected per D1: the vocabulary describes the operator rather than the task.

**E. Token or wall-clock budget instead of tiers.** Rejected as the *primary* interface, and **partially adopted since**: D2 now denominates the tiers themselves in tokens, and D5's `custom` is exactly this alternative available on demand. What remains rejected is making the operator name a number on every run — three presets are the right default surface, because an operator who has not measured this target has no basis for choosing 8 M over 12 M. Wall-clock stays rejected outright: D3.3 measured a 13.7× duration spread no predictor explains, so a wall-clock ceiling could be enforced but never planned against.

**F. Forbid a consulted scope from running below the primary's effort.** Rejected per D4: it is routable-around, and visibility is the stronger guarantee.

**G. A fifth tier `unlimited`, alongside `S` / `M` / `L` / `custom`.** Rejected as a **preset**; the capability is kept as `custom: { max_tokens: null }` (D5).

`unlimited` is not a new capability — it is **the behaviour that produced this ADR**, with a name: the observed 13.6 M / 23-action run was uncapped. A fifth preset would sit one keystroke from the default and be selected for exactly the reason it should not be — it never says *"cannot do both."* And as a preset it switches mechanisms **off** rather than setting them: D3.5(a) goes vacuous, D3.4's checkpoint becomes unreachable, the verdict stops carrying a figure, and it would need its own `soft_deps` row — a second dial in a tier's clothing, which is the shape D4 rejected and `custom`'s `inherits` already handles. Routed through `custom` the legitimate case survives without preset status.

## Consequences

### Positive

- The operator gains the input the framework has never had, and the default becomes the cheap plan rather than the exhaustive one.
- Plan **cost** becomes a bounded quantity with an explicit ceiling rather than an emergent property of the dependency graph — and one that is metered rather than predicted, which is why it survived D3.3. Plan **length** is bounded separately and for a different reason (`max_actions`, D2).
- The approval anchor moves from "23 items, all checked" to "3 items, with the rest offered" — a change in what gets approved by default, not merely in what is displayed.
- `custom` recovers per-run size-relativity, which D3.5 gave up when it replaced `budget_fraction` with a fixed ceiling — the operator can restore it for a target where the presets are wrong, without any effort × size-band matrix existing to maintain.
- A frozen workflow stays replayable at any effort (D5), and its freeze-time budget makes D3.4's exhaustion prompt answerable rather than a bare *"continue?"*.

### Negative / risks

- **Effort is a quality dial an operator will under-set.** `S` is the default precisely because it should be, but a project that only ever runs `S` will discover less than the framework can find — the 23-action run is what produced HF-001, HF-C001, and the vacuous-gate thesis. Mitigations: `L` stays one word away; the plan surfaces what the cheaper tier declines to examine; and D8 makes the shortfall visible in every verdict rather than silent.
- **`pass` becomes rare** (D8), re-basing what a clean verdict means for every downstream reader.
- **The ceiling values do not exist yet.** All three `max_tokens` are `<TBD>` (D2): the only anchor on record is 13.6 M billable tokens for 23 actions at effectively `L`, and deriving `S` and `M` from one point is the invent-a-curve error this ADR has now made twice. Until they are set, the axis is specified and unenforceable — which is a stated gap, not a hidden one. `max_actions` (`5` / `12` / `30`) is likewise anchored on that single run; all of it is config, not schema, and expected to move.
- **Tier-shopping.** An operator who dislikes a `fail` can re-run at a lower effort and obtain `pass-with-gaps`. The verdict records `effective_effort`, so the downgrade is visible — but it is visible only to a reader who looks. `custom` widens this: an arbitrary ceiling is a finer-grained dial than three presets. D3.5's constraint (b) is the containment — an unreachable ceiling produces a named gap at PLAN time rather than a quiet reduction — but it makes the recorded `effective_effort` a number rather than a letter, and a number needs context to read.
- **`custom: { max_tokens: null }` is a routine-use hazard, not a design hole.** It is correct for a first calibration run against an unknown target (D5) and wrong as a habit — it is the pre-ADR behaviour, and nothing in the framework stops an operator making it their default. The mitigations are deliberately soft: it is off the preset menu, it still requires `inherits`, and the spend is still metered and recorded. If uncapped runs turn out to be common in practice, that is evidence the tier ceilings are set wrong, and the fix is the ceilings — not a prohibition.

## Adoption plan

1. `effort` config block + resolution function (WP-E5).
2. Planner input contract + `PlannerOutput.budget` (WP-E5).
3. Cap enforcement in the conductor's plan validation (WP-E5).
4. Approval-surface changes: select-up, cascade, staged approval (WP-E6).
5. `custom` ceiling input (`effort_custom: { max_tokens, inherits }`) on the planning surface (WP-E5, with the rest of the config).
6. Frozen-workflow effort **recording** in `WorkflowDescriptor.metadata`, D5's replay-time divergence report, and the freeze-time figure threaded into D3.4's exhaustion prompt (WP-E6). The mandatory half — replay re-runs ADR-014 D3 absence resolution — is unchanged.

**○ Promote ADR-015 to Accepted** when the same goal that produced run `20260725-200734` is re-run at effort `S` against the demo fixture and yields **≤ 5 actions and ≥ 60 % fewer billable tokens** than the 23-action / 13.6 M baseline, while still terminating in a well-formed `pass-with-gaps` with a non-empty `gaps[]` naming what `L` would have added.

*(This is an S-vs-L comparison inside SpecOrigin. It is **not** the `token_gates` metric, which compares SpecOrigin against a non-SpecOrigin baseline — see §Interaction above.)*

*(Gate type: empirical measurement, per [PROMOTION.md](PROMOTION.md). The ADR's entire claim is quantitative — that a tier materially shortens a plan — so a design-completeness gate would accept the contract without ever testing the claim.)*

## References

- [Plan-size and runtime study, 2026-07-26](../studies/2026-07-26-plan-size-and-runtime-analysis.md) §4.1, §4.4, §4.8, §9 Q1/Q3
- [`specorigin.yaml`](../../specorigin/configs/specorigin.yaml) — `integration.max_actions_per_round`, `circuit_breaker`
- [`PlannerOutput.schema.yaml`](../../specorigin/schemas/PlannerOutput.schema.yaml), [`WorkflowDescriptor.schema.yaml`](../../specorigin/schemas/WorkflowDescriptor.schema.yaml)

## Amendment history

| Date | Change |
| --- | --- |
| 2026-07-30 | **Factual correction: the baseline was 2.18x inflated. `29.6 M` to `13.6 M`, `174 turns` to `79`.** This ADR's Context, D2's `<TBD>` note, Consequences and the promotion gate all cited the run's recorded telemetry, collected **09:39 UTC on 2026-07-26** - ten hours before the streamed-record de-duplication fix landed (WP-R5, `d24e59e`, 19:38 UTC). Claude Code emits several assistant records per API response, each repeating the same `usage` block; **108 of 187 records in the window are duplicates**, and this run was never re-collected, so the figure sat inside WP-R5's own measured 104-162 % inflation band. Conformance to a fix already shipped (ADR-018 D1 row 1), not a decision - swept across eight documents in one pass. **Nothing this ADR decides changes:** the promotion gate is a *relative* reduction, so only the printed baseline was wrong and not the threshold; the wall-clock figures (13.8 h span, 9.68 h block) come from timestamps and are untouched; and the *"one point does not give three"* argument against deriving `S` and `M` is unaffected by which single point it is. Found while building `billable_ite`: the corrected collector disagreed with the recorded file. |
| 2026-07-30 | **D5 rewritten, plus a whole-ADR coherence pass.** Two defects with one root. (1) `custom: { source: frozen-workflow }` supplied a *plan* where D2 defines effort as a *budget*, so `effort: custom` left D3.5's enforcement with **no number to enforce** — the one value the axis exists to carry. `custom` now names `max_tokens` directly, which also recovers the per-run size-relativity D3.5 knowingly gave up. (2) Requiring a frozen workflow to **pin** its effort bound a run condition into an artifact identity; the reductio is that one action sequence under three ceilings becomes three workflows. **A frozen workflow's identity is its step sequence**, so the budget is recorded in `metadata` as provenance and replay runs under the current budget with divergence **reported, not refused** — ADR-014's record-the-degradation posture. The original worry (*silent inheritance at replay*) is answered by recording, since the defect there was the silence. The recorded figure then earns its keep in D3.4: **Notify on Cap** rather than a bare *"continue?"*. D5's second condition (replay re-runs ADR-014 D3 absence resolution) is **unchanged and binding** — correctness, not identity. Nothing to migrate: `WorkflowDescriptor.schema.yaml` had no effort field. Same pass, second author question — **an `unlimited` tier?** Rejected as a preset, kept as `custom: { max_tokens: null }` (alternative **G**): it is the behaviour that produced this ADR, and as a preset it switches D3.5(a) and D3.4 *off* rather than setting them. The legitimate case is a first calibration run against an unknown target, and routed through `custom` it stays off the preset menu, still requires `inherits`, and stays metered. **Coherence findings fixed in the same pass, three of them pre-existing:** D2's subsection still called `max_actions` *"the transitional enforcement… the budget is not enforceable today"* — false in both directions after D3.5 (a metered ceiling needs no calibration) and D3.3 (the count never bounded per-action cost); D3.4 repeated the same retracted claim; D3.1's four load-bearing properties had drifted below D3.4, three subsections away from the formula they qualify, and were moved back; §Implementation notes still promised `cost_class` would *"become load-bearing once telemetry supports a calibration"*, which D3.3 refuted. Also **condensed ~1,200 words** of inline narration about superseded wordings — that is this table's job, and duplicating it in the decision sections is what let the spine drift unnoticed four amendments running. |
| 2026-07-30 | **D3.5 added: the budget is an absolute per-tier token ceiling, and the planner has two constraints.** D3.3 exposed a circularity this ADR had not named: `budget_fraction` is *"a share of the full-coverage estimate"*, and D3.3 measured that the full-coverage estimate cannot be computed — so `0.15` was 15 % of a number the framework does not have. An **absolute token ceiling** replaces it, because tokens are billable, already metered and already collected: the dispatch-time question becomes *"how much has this run spent"*, a counter rather than a projection, which is precisely why it survives D3.3. The trade is accepted and stated: an absolute ceiling is **not** size-relative, which is the property D2 chose the fraction for — a fixed ceiling honestly enforced beats a relative one that cannot be computed, and target-adaptive ceilings return if a breadth term ever makes the estimate work. Second half, and the more important one: the planner has **two** constraints — fit the budget **and** deliver the artifacts the operator asked for. (b) had been treated as an outcome rather than a requirement, which is the defect: a planner that silently emits fewer artifacts under a tight budget has reported success while delivering less. When both cannot hold it must say so at PLAN time via `dropped[]` and `clarifications_needed[]`. *"Cannot do both"* is a legitimate output; *"did less without saying"* is not. Raised by the author. |
| 2026-07-30 | **D3.4 refined: the ask is conditional, not scheduled.** FIRE & JUDGE is unaffected while a run stays within budget — the normal case, and what D3.5(a) requires the planner to aim for. Only an overrun raises the question, so what PLAN & APPROVE surfaces is *"you will be asked if budget X is exceeded"* rather than *"you will be asked here"*. ADR-016's checkpoints are positions; this is a condition on one, and it may never fire. Both satisfy D3's actual requirement — that the operator knows before approving where they may be interrupted. Raised by the author. |
| 2026-07-30 | **D3.4 added, and D3.3's fallback claim corrected.** D3.3 closed by asserting that D2's `max_actions` ordering *"is the only enforcement this evidence supports"* — which conflated two caps. `max_actions` bounds **plan breadth** so the approval surface stays readable; it says nothing about a single action running 30 minutes, and would not have touched the run's `a9 re/reverse-engineering` at 30 % of the critical path. The honest position is worse than first written: **there is no per-action enforcement today at all.** D3.4 then settles what exhaustion should do — **warn and ask, not truncate** — as a *declared* checkpoint, because an unannounced mid-run prompt is precisely the failure that cost the observed run 9.68 hours, 70 % of its span. Reuses ADR-016 D3's scheduling rule and ADR-008's `hitl_pause_points[]` rather than adding a second pause mechanism; an unattended operator gets ADR-016 D4's substitution path with `coverage: partial` recorded rather than silently taken. WP-E8 item 3's risk-ordering requirement is unchanged and load-bearing: it is what makes *continue* and *stop* decisions about real coverage. Raised by the author. |
| 2026-07-30 | **D3.3 added — the estimator was measured and it does not support a budget.** A four-action calibration run against a real brownfield target (~11.2k text files, 163 MB) produced a **13.7× duration spread that no available predictor explains**: the structural proxy assigns all four actions the *same* estimate, token correlation collapsed from +0.965 at n=3 to **+0.641** at n=4, and tool-use correlation is −0.116. `arch/architecture-recovery` consumed fewer tokens and fewer tool calls than `arch/project-map` while taking 2.8× as long. So D3.2's named blind spot — interpretive difficulty — is the **dominant** term, a 5× spread in seconds-per-token that no scalar in-run fit can absorb. Consequences: the estimate is demoted to **ranking**, enforcement moves to a **cap that needs no prediction** (WP-E8 items 3–4, the work package's original content), tokens are kept as a budget *currency* while being rejected as a *predictor*, and `WEIGHTS` stays uncalibrated rather than fitted to four points that scatter 13.7×. This run also watched an apparent 5.0× exec-class ratio appear at n=2 and dissolve at n=3, which is why n=4 is treated as too few to fit anything. |
| 2026-07-30 | **D3.2's proxy corrected before implementation: it was blind to the target.** The first draft derived the estimate from `consumes:` count × bytes, `delegation` and `max_iterations`. Measured against the catalog, **92 of 171 skills (54 %) declare `consumes: []`** — because `consumes:` names framework artifacts and never the target repository. The decisive case: `re/reverse-engineering`, **55.5 min and 30 % of the observed critical path**, declares zero consumes, no delegation, no iterations, and reads the whole target — stated in prose only. The proxy would have returned **zero for the most expensive skill in the framework.** Added a second proxy term fed by a new `reads_workspace:` frontmatter declaration, paired with WP-E8 item 1's size band, plus a conformance test — 20 skills read the target today and all 20 declared it only in prose, so prose and frontmatter would drift immediately. Also recorded as a standing caution: `consumes: []` is not evidence a skill is cheap, it is evidence the framework never declared what it reads. |
| 2026-07-30 | **D3.2 added: the estimator is structural, corrected in-run.** D3.1's original formula — `cost_class(skill) × measured target size`, *"calibrated by telemetry"* — assumed a per-skill cost ratio stable across targets and models. It is not, and size-relativity removes only one of four confounds: target, complexity, model, and cache state. Replaced by a **structural proxy** derived from declared inputs (`consumes:` count × bytes, `delegation`, `max_iterations`) — causal, and requiring no calibration data, so the budget is startable before telemetry exists — **corrected by in-run calibration** after *k* completed actions, which removes all four confounds at once because the baseline comes from the same run on the same target under the same model. `cost_class` is retained as the ordinal it already was, never multiplied against a duration. Telemetry is demoted from the estimator's source to a check on it: *"was the projection right?"* is falsifiable from one run, *"what does this skill cost?"* needs a population the framework does not have. Two weaknesses are stated rather than left to be found: the estimate is weakest for a run's first *k* actions — tolerable only because D2's `max_actions` still gates emission there — and the proxy is blind to interpretive difficulty, which `confidence` / `samples` continue to carry. Raised by the author against the plan's open item 2. |
| 2026-07-27 | **D2 `budget_fraction` replaces a letter-named budget field.** The first pass at budget-denominated effort wrote `S: {budget: xs}`, `M: {budget: m}`, `L: {budget: l}` — the `S → xs` offset was arbitrary, and worse, `XS/S/M/L/XL` are already WP-E8's *target size bands*. A third letter-named axis alongside effort tiers `S/M/L` would have made *"band M at effort M with budget m"* a sentence someone must parse, reintroducing at config level the ambiguity the same-day D2 revision removed from the prose. `budget_fraction` is a share of the full-coverage estimate instead: size-relative by construction (a small target's `L` and a large one's `L` are different absolute costs, both meaning *everything this goal requires here*), so no effort × band matrix exists to maintain. Spotted by the author reading the D2 yaml. |
| 2026-07-27 | **D2 revised — effort is a *budget*, not an action count.** The first draft defined `effort` as `max_actions`, which bounds a proxy rather than the cost: the five heaviest actions of run `20260725-200734` total **141.8 min**, so `S` with `max_actions: 5` permits a **2.4 h** run while promising a small cheap plan. The [plan-size study](../studies/2026-07-26-plan-size-and-runtime-analysis.md) framed the problem as *"23 actions"* when the pain was *13.8 hours*. Effort is now a ceiling on estimated plan cost, and action count survives as a backstop against pathological shapes plus the *transitional* enforcement until `cost_class` is calibrated (three runs is not enough). This also removed a terminology collision the draft carried silently: with effort defined as action count it meant plan breadth in D2 and per-skill work in D3.1's formula — one word, two levels. Denominated as a budget, effort and the per-action estimate share a currency and the ambiguity cannot arise. Raised by the author on reading D3.1 against D2. |
| 2026-07-27 | **D3.1 added — what the `budget` block contains.** No new ADR: D3 already declares the block, so this specifies a field the decision created rather than making a new decision (the ADR-018 D1 test — check conformance to what is already declared before writing an ADR). Prompted by the observation that PLAN & APPROVE surfaces actions, dependencies, clarifications, confidence and artifacts but **no cost of any kind**: the observed run asked its operator to approve a 23-action plan that ran 13.8 h. Records that per-skill `cost_class` is the only stored value and every duration is resolved at plan time from `cost_class × measured target size × effort tier`; that the headline is the **critical path**, not the sum (3.10 h vs 4.42 h in the observed run); and that estimates render as bands with a sample count, never point values. A *binding* estimate — aborting a run that exceeds it — would be a new control with a new failure mode, and would need its own decision. |
| 2026-07-26 | Authored. |
