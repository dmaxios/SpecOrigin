# ADR-015: Planning effort — S/M/L/custom, enforced caps, and hierarchical resolution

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

**Not one instruction anywhere in the framework rewards a shorter plan.** The observed result: a two-artifact goal produced 23 actions and 29.6 M billable tokens, and the planner was right to do so under the contracts it was given.

Effort is the missing input. It is not, on its own, sufficient — [ADR-014](ADR-014-dependency-modes-and-coverage.md) is what makes a short plan *legal* — but without it there is nothing for the operator to say.

## Decision

**A single `effort` axis with values `S` / `M` / `L` / `custom`, defaulting per run and overridable per scope, enforced by per-tier action caps rather than expressed as prompt guidance.**

### D1 — The axis is named `effort`, and its values are sizes

Not *operation mode*: [ADR-010](ADR-010-operation-modes.md) owns that term for the three-roots model, and colliding would make every future search ambiguous.

`S` / `M` / `L` in preference to `basic` / `intermediate` / `advanced`. The latter reads as a claim about the **user's** expertise, which reliably invites the wrong selection ("I am not a beginner"); `S/M/L` reads as a claim about **this task**, which is the choice actually being made.

### D2 — Effort is a **budget**, enforced; action count is a backstop, not the definition

*(Revised 2026-07-27. The first draft defined effort as `max_actions`. That bounds a proxy, not the cost — see below.)*

A tier that exists only as a prompt adjective will be ignored within two turns, because the incentive gradient described in Context is unchanged by an adjective. So effort must be enforced. The question is *what* it caps.

**It caps a budget, in the plan's own currency.** Effort is a ceiling on estimated cost — the same `budget` figure D3.1 defines and the approval surface renders. The planner fits as many actions as the budget allows; **action count is an outcome, not an input.**

```yaml
effort:
  S:      { budget_fraction: 0.15, max_actions: 5,  soft_deps: degrade, consultation: skip, verify: batched }
  M:      { budget_fraction: 0.45, max_actions: 12, soft_deps: degrade, consultation: 1,    verify: batched }
  L:      { budget_fraction: 1.00, max_actions: 30, soft_deps: require, consultation: 2,    verify: per-phase }
  custom: { source: frozen-workflow }
```

**`budget_fraction` is a share of the full-coverage estimate** — what the planner would emit for this goal with every edge treated as hard. Two consequences make this the right shape:

- **It is size-relative by construction.** A small target's `L` and a large target's `L` are different absolute costs, both meaning *"everything this goal requires here."* No effort × size-band matrix to maintain, and nothing to re-author when a target grows.
- **It avoids a name collision that a `budget: xs | m | l` field would create.** `XS/S/M/L/XL` are already [WP-E8](../design/2026-07-26-planning-effort-execution-plan.md)'s *target size bands*. With effort tiers also `S/M/L`, a third letter-named axis would make *"band M at effort M with budget m"* a sentence someone has to parse — reintroducing at the config level the exact ambiguity this D2 revision removed from the prose.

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

This also removes a **terminology collision** the first draft carried. With effort defined as action count, "effort" meant plan breadth in D2 and per-skill work in D3.1's `cost_class × size × effort` — one word, two levels, silently. Denominated as a budget, effort and the per-action estimate share a currency, and the ambiguity does not arise.

#### `max_actions` survives as a backstop, and as the transitional enforcement

Two reasons it stays in the table:

1. **A guard against pathological shapes.** Fifty trivially cheap actions can fit any budget while making the approval surface unreadable — the same concern `integration.max_actions_per_round: 12` already encodes.
2. **It is enforceable today; the budget is not.** Budget enforcement needs `cost_class` calibrated against telemetry from materially different targets (WP-E8), and three recorded runs is not that. Until then `max_actions` carries the load. **This is a transitional position, not the design** — when the estimate is trustworthy, the budget is the gate and the count is the guard.

`soft_deps: require` at `L` means a `prefer` edge is treated as hard — which is why `L`, and only `L`, can reach `coverage: complete`.

**A plan exceeding its tier is a planner bug**, rejected exactly as an over-broad integration plan is today, and counted against the existing `circuit_breaker.max_invalid_outputs`.

### D3 — Contract changes

- `effort` joins the planner input contract alongside `user_goal`, `phase_context`, `available_skills`, `scope_config`.
- `PlannerOutput` gains a `budget` block: the declared cost of the emitted plan **and what was dropped and why**. The second half is load-bearing — a tier that silently omits work reproduces the silent-omission failure `arch/plan` already warns against.
- Each skill gains an optional `cost_class: cheap | medium | heavy`, calibrated from [`collect-run-telemetry.ts`](../../specorigin/scripts/collect-run-telemetry.ts) durations rather than guessed. **It lives in the sidecar [`configs/skill-cost-classes.yaml`](../../specorigin/configs/skill-cost-classes.yaml), not in `SKILL.md` frontmatter** — the same separation `skill-statuses.yaml` already makes, and for a stronger reason: a cost class is *measured*, so it changes when telemetry says so while the skill body does not change at all. In frontmatter, a recalibration across the catalog would edit N `SKILL.md` files, bust `bootstrap.lock.json`, and invalidate every touched skill's Tier-3 cache prefix — for data about observed behaviour rather than contract. Tuning constants belong in `configs/`, never in a skill.

#### D3.1 — What `budget` contains, and why none of it is a stored duration

*(Added 2026-07-27.)* The approval surface today shows actions, dependencies, clarifications, confidence, and expected artifacts — **and no cost of any kind.** The observed run asked its operator to approve a 23-action plan that ran 13.8 hours; nothing in the plan said so. A tier that bounds plan *length* without surfacing plan *price* leaves the operator approving a number they cannot see.

`budget` therefore carries a **per-action estimate** plus the plan-level roll-up:

```jsonc
"budget": {
  "basis":        { "target_tokens": 973000, "effort": "L", "samples": 3 },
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
effort            =  the CEILING plan cost must fit under          # D2
```

##### D3.2 — The estimator is structural, corrected in-run *(decided 2026-07-30)*

The first draft of this section wrote `cost_class(skill) × measured target size # calibrated by telemetry`, and that was wrong in a way size-relativity does not fix. **Measured cost varies with the target project, its complexity, the model in use, and how much of the prefix was cached.** A per-skill class calibrated from past runs imports all four as unstated assumptions, and size-relativity only removes the first. Nothing shows the remaining ratio is stable across targets or models — and this ADR has no business asserting it.

Two mechanisms replace it, and they are chosen for what each removes:

**1. A structural proxy, as the day-one estimate.** Derived from what the skill *declares*, not from what past runs did. It is **causal rather than correlational** — a skill that reads more costs more — and it needs **zero calibration data**, which is what makes the budget startable before any telemetry exists.

The proxy has **two input terms, and the second was missing from this section's first draft**:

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

##### D3.3 — Measured 2026-07-30: the proxy ranks, it does not budget

**A four-action calibration run against a real brownfield target refuted the estimator's load-bearing claim.** The result is recorded here rather than in a plan, because it changes what D3.1 and D3.2 may be relied on for.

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

**So D3.2's named blind spot is the dominant term, not a residual.** It reads: *"in-run calibration corrects the systematic part of that error and not the per-action part."* The per-action part is a **5× spread in seconds-per-token**, and a scalar fit cannot absorb it. `architecture-recovery` reads less and thinks longer — 16 tool calls over 30 minutes — and interpretive depth is a property of the task, not of any declaration a skill author could make.

**What this changes:**

1. **The estimate is for RANKING, not for enforcement.** *"Which action is likely the most expensive"* survives a weak predictor. *"Stop this action at its budget"* does not.
2. **A cap needs no estimate.** *"Stop at N tokens, return what you have, hotspot-ordered, state the gap"* requires no prediction at all — which is [WP-E8](../design/2026-07-26-planning-effort-execution-plan.md) items 3 and 4, its original content. Prediction was an addition on top.
3. **Tokens are a defensible budget currency and a poor predictor.** They are billable, measurable and already collected; that they do not forecast duration does not stop them bounding it.
4. **`WEIGHTS` stays uncalibrated.** Fitting four points that scatter 13.7× would produce a curve with the authority of a measurement and the content of a coincidence — and this run already watched a *"suspiciously good"* 5.0× exec-class ratio appear at n=2 and dissolve at n=3.

**Correction, same day, raised by the author: `max_actions` is not the fallback this section first claimed.** The sentence written here — *"D2's ordering is not merely transitional; it is the only enforcement this evidence supports"* — conflated two different caps.

`max_actions` bounds **plan breadth**: how many actions an effort tier may emit, so the approval surface stays readable. It says nothing whatever about one action running 30 minutes. The problem this work package exists for is `a9 re/reverse-engineering` at **30 % of a 3.10 h critical path — a single action**, which `max_actions: 30` would not have touched at any tier.

So the honest position is worse than the one first written: **there is currently no per-action enforcement at all**, and `max_actions` is not a partial substitute for it. It is a guard against a different failure.

##### D3.5 — The budget is an absolute per-tier ceiling in tokens, and the planner has two constraints *(decided 2026-07-30)*

**D2's `budget_fraction` is circular, and D3.3 is what exposed it.** A fraction *of the full-coverage estimate* can only be computed if the full-coverage estimate can be computed — and D3.3 measured that it cannot: the proxy assigns four actions differing 13.7× in cost the same value. `budget_fraction: 0.15` is therefore 15 % of a number the framework does not have.

**An absolute ceiling needs no estimate — only metering.** Tokens are already billable, already measured, and already collected by [`collect-run-telemetry.ts`](../../specorigin/scripts/collect-run-telemetry.ts). So each tier declares a **maximum token budget**, and the question at dispatch time is *"how much has this run spent"* — a counter, not a projection. That is the whole reason this survives D3.3 while `budget_fraction` does not.

The trade is stated plainly: an absolute ceiling is **not** size-relative, which is exactly the property D2 chose `budget_fraction` for. A small target's `L` and a large target's `L` now share one ceiling. That is a real loss, and it is accepted because the alternative is a fraction of an unknown. Target-adaptive ceilings become possible again if a breadth term ever makes the estimate work (D3.3); until then a fixed ceiling that is honestly enforced beats a relative one that cannot be computed.

**And the planner has two constraints, not one.** It must produce a plan that:

- **(a) fits the tier's token budget**, and
- **(b) delivers the artifacts the operator asked for.**

**(b) is the constraint this ADR has been treating as an outcome rather than a requirement**, and that is the defect. A planner that silently emits fewer artifacts because the budget was tight has done the thing this whole ADR exists to prevent — reported success while quietly delivering less. So when (a) and (b) cannot both hold, the planner **must say so at PLAN time**: `dropped[]` names what the budget excluded and why (D3), and `clarifications_needed[]` carries the choice back to the operator — raise the tier, narrow the goal, or accept the named gaps.

*"Cannot do both"* is a legitimate planner output. *"Did less without saying"* is not.

##### D3.4 — Budget exhaustion is a declared checkpoint, not a truncation *(decided 2026-07-30)*

What a per-action budget should do on exhaustion is **warn and ask** — surface that the budget is spent, and let the operator choose *continue* or *stop*. Not a hard process cut, and not a silent autonomous degradation either.

That is a third option next to the two WP-E8 already had, and it is the right one for a different reason than either:

| On exhaustion | Problem |
| --- | --- |
| **hard cut** | truncates mid-work; an arbitrary prefix, and a result that looks complete |
| **autonomous partial return** (WP-E8 items 3–4) | correct where the skill can order its work by risk and state the gap — but it decides alone whether the remainder mattered |
| **warn and ask** *(this decision)* | the operator decides, because only they know whether the remaining coverage is worth the cost on this run |

**FIRE & JUDGE is unaffected while the run stays within budget.** That is the governing point, and it is stronger than the framing this subsection first used. The ask is **conditional, not scheduled**: if the plan runs inside its budget — the normal case, and what the planner is required to aim for under D3.5(a) — nothing pauses, nothing prompts, and the non-interactive contract holds exactly as written. Only an *overrun* raises the question.

That distinction matters for how it is declared. ADR-016's checkpoints are **positions** in a plan; this is a **condition** on one. What PLAN & APPROVE must surface is therefore *"you will be asked if budget X is exceeded"* — not *"you will be asked here"*. Both satisfy ADR-016 D3's actual requirement, which is that the operator knows before approving where they may be interrupted; a conditional checkpoint simply may never fire.

**The constraint this must respect, or it reproduces a measured failure.** [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §FIRE & JUDGE makes execution non-interactive, and for good reason: the observed run's one unscheduled mid-run block consumed **9.68 hours — 70 % of a 13.76-hour span**. An **un**announced "budget spent, continue?" prompt is exactly that failure with a new trigger — which is why the condition is declared at approval rather than sprung at runtime.

[ADR-016](ADR-016-scheduled-verification-checkpoints.md) D3 already resolves this shape: FIRE stays non-interactive *between* checkpoints, while checkpoints are **scheduled, announced at PLAN time, and part of the approved plan** — *"the operator knows before approving where they will be asked."* A budget-exhaustion prompt is therefore legal only as a **declared checkpoint**:

- the per-action budget and its exhaustion behaviour are **surfaced at PLAN & APPROVE**, alongside the estimate — so approving the plan is approving where you may be interrupted;
- exhaustion registers as an ADR-008 `hitl_pause_points[]` entry, reusing the envelope's existing pause mechanism rather than adding a second one;
- an operator who chose *unattended* gets ADR-016 D4's substitution path — the action degrades to a partial return per items 3–4 and that choice is recorded as `coverage: partial`, not silently taken.

**Ordering still matters more than the cap**, exactly as WP-E8 item 3 argues: a skill approaching its budget must have spent it top-down by risk, so *continue* and *stop* are both decisions about real coverage rather than about an arbitrary prefix. The checkpoint does not replace the ordering requirement; it is what the ordering makes answerable.

**The honest weakness, stated rather than discovered later:** the estimate is at its worst for the first *k* actions of a run, because nothing has been fitted yet. That is tolerable precisely where it lands — the plan has just been approved, and the budget's job at that moment is bounding what gets *emitted*, which `max_actions` already does (D2). It would not be tolerable if the budget were the sole gate from action one, which is another reason D2's ordering is transitional rather than a compromise.

Also unresolved by design: the proxy is blind to interpretive difficulty. A small input can be hard. In-run calibration corrects the *systematic* part of that error and not the per-action part, so `confidence` and `samples` (property 2 below) keep carrying the uncertainty rather than the number pretending to.

**And a caution the measurement above earns:** `consumes: []` is not evidence that a skill is cheap. It is evidence that the skill reads something the framework never declared. Any future estimator term should be checked against the 92 zero-`consumes` skills before it is trusted, because that is where a plausible formula silently returns nothing.

Note what effort is *not* in that formula: it does not scale an individual estimate. `re/reverse-engineering` on a band-M target costs what it costs; effort decides whether it is **in the plan**, and — via the plan budget's per-action share — how much of it runs before the partial-results contract applies (WP-E8). Keeping effort out of the per-action estimate is what stops the D2 collision reappearing here. The same skill yields different numbers on different targets, which is the entire point: storing `55 min` against `re/reverse-engineering` would be the absolute-budget mistake [WP-E8](../design/2026-07-26-planning-effort-execution-plan.md) rejects.

Four properties are load-bearing:

1. **The headline is the critical path, not the sum.** In the observed run these were 3.10 h and 4.42 h — a 30 % overstatement — because independent actions overlap. `dependencies[]` is already in `plan.json`, so the critical path is derivable at plan time and is the figure that answers *"when will this finish?"*
2. **Ranges, never point values, and the width is information.** A deterministic wrapper (`secret-scan`, `change-hotspots`) estimates tightly; an interpretive skill on an unseen codebase does not. Rendering both as `~15 min` misleads. `confidence` and `samples` travel with each estimate so a one-sample guess cannot pass as a measurement.
3. **Per-action beats a total, because the value is spotting the outlier.** `a9` was 30 % of the critical path on its own. Seen at approval, that is a decision; seen afterwards, it is an autopsy. `critical_path_share` exists to be rendered as a flag.
4. **It feeds D6's select-up UI.** *"+3 more that L would add"* becomes *"+3 more, +1 h"* with no additional machinery — same data, one more field.

**Deliberately not precise.** With three recorded runs, a rendered `4 h 20 m` would be a guess wearing a number, and a wrong one erodes trust in the whole approval surface. Estimates render as bands with their sample count until the in-run fit (D3.2) supports narrowing them — which it does within a run rather than across the population.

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

### D5 — `custom` is the frozen-workflow mechanism

`custom` does not introduce a fifth concept; it references the existing frozen workflow ([`WorkflowDescriptor.schema.yaml`](../../specorigin/schemas/WorkflowDescriptor.schema.yaml)), under two conditions:

- A frozen workflow MUST pin the `effort` it was frozen at, plus its expected degradations. Otherwise a replay silently inherits whatever defaults exist at replay time, and the replay is not the artifact that was approved.
- Replay MUST re-run ADR-014 D3's absence resolution rather than reuse the frozen answers. **The plan is frozen; the disk is not.** An artifact present at freeze time may be absent, stale, or foreign-run at replay.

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

**The relationship is nonetheless positive, and worth recording.** ADR-004 and ADR-005 are both Draft awaiting Phase 1 measurement. The observed run spent 28.4 M of 29.6 M raw tokens on cache reads — 174 conductor turns at ~163 k each — because every completed action's result joins the conductor's context and is re-billed on every subsequent turn. Fewer actions means fewer turns means less context growth, so a working effort axis **reduces the quantity ADR-005's own gate measures** and makes the Phase 1 measurement cheaper to run. This ADR does not claim that reduction as its own; it notes the direction so the two gates are not read as competing.

## Implementation notes

- Cap enforcement belongs in the conductor's plan-validation step, next to the existing schema check, so an over-cap plan takes the same path as a schema-invalid one.
- The `budget` block's "what was dropped" list is the input to D6's *"+N more that L would add"* rendering; both read the same data.
- `cost_class` is advisory at first. It becomes load-bearing only once telemetry across several runs supports a calibration; until then the caps are action counts, which are exact.

## Alternatives considered

**A. Per-run effort only.** Simpler, but a run that legitimately wants a deep architecture pass with a quick security screen has no way to say so, and the operator's workaround is to lower the whole run.

**B. Per-scope effort only, no run default.** Forces the operator to name every scope on every run for the common case where one word suffices.

**C. Two independent dials (run *and* scope, both authoritative).** Rejected: contradiction is representable and requires a precedence rule anyway — which is D4 with extra steps.

**D. `basic` / `intermediate` / `advanced` / `customized`.** Rejected per D1: the vocabulary describes the operator rather than the task.

**E. Token or wall-clock budget instead of tiers.** Attractive, and D3's `budget` block is the hook for it, but it cannot be the primary interface yet: the framework has one run's worth of per-skill cost data. Tiers are the coarse proxy that can ship now; a budget-first interface is a plausible successor once `cost_class` is calibrated.

**F. Forbid a consulted scope from running below the primary's effort.** Rejected per D4: it is routable-around, and visibility is the stronger guarantee.

## Consequences

### Positive

- The operator gains the input the framework has never had, and the default becomes the cheap plan rather than the exhaustive one.
- Plan length becomes a bounded quantity with an explicit, per-tier ceiling rather than an emergent property of the dependency graph.
- The approval anchor moves from "23 items, all checked" to "3 items, with the rest offered" — a change in what gets approved by default, not merely in what is displayed.
- `custom` gives the frozen-workflow mechanism its first user-facing entry point.

### Negative / risks

- **Effort is a quality dial an operator will under-set.** `S` is the default precisely because it should be, but a project that only ever runs `S` will discover less than the framework can find — the 23-action run is what produced HF-001, HF-C001, and the vacuous-gate thesis. Mitigations: `L` stays one word away; the plan surfaces what the cheaper tier declines to examine; and D8 makes the shortfall visible in every verdict rather than silent.
- **`pass` becomes rare** (D8), re-basing what a clean verdict means for every downstream reader.
- **Cap values are guesses.** `S: 5` / `M: 12` / `L: 30` are anchored on one observed run. They are config, not schema, and are expected to move.
- **Tier-shopping.** An operator who dislikes a `fail` can re-run at a lower effort and obtain `pass-with-gaps`. The verdict records `effective_effort`, so the downgrade is visible — but it is visible only to a reader who looks.

## Adoption plan

1. `effort` config block + resolution function (WP-E5).
2. Planner input contract + `PlannerOutput.budget` (WP-E5).
3. Cap enforcement in the conductor's plan validation (WP-E5).
4. Approval-surface changes: select-up, cascade, staged approval (WP-E6).
5. `custom` → frozen-workflow binding, with the two D5 conditions (WP-E6).

**○ Promote ADR-015 to Accepted** when the same goal that produced run `20260725-200734` is re-run at effort `S` against the demo fixture and yields **≤ 5 actions and ≥ 60 % fewer billable tokens** than the 23-action / 29.6 M baseline, while still terminating in a well-formed `pass-with-gaps` with a non-empty `gaps[]` naming what `L` would have added.

*(This is an S-vs-L comparison inside SpecOrigin. It is **not** the `token_gates` metric, which compares SpecOrigin against a non-SpecOrigin baseline — see §Interaction above.)*

*(Gate type: empirical measurement, per [PROMOTION.md](PROMOTION.md). The ADR's entire claim is quantitative — that a tier materially shortens a plan — so a design-completeness gate would accept the contract without ever testing the claim.)*

## References

- [Plan-size and runtime study, 2026-07-26](../studies/2026-07-26-plan-size-and-runtime-analysis.md) §4.1, §4.4, §4.8, §9 Q1/Q3
- [`specorigin.yaml`](../../specorigin/configs/specorigin.yaml) — `integration.max_actions_per_round`, `circuit_breaker`
- [`PlannerOutput.schema.yaml`](../../specorigin/schemas/PlannerOutput.schema.yaml), [`WorkflowDescriptor.schema.yaml`](../../specorigin/schemas/WorkflowDescriptor.schema.yaml)

## Amendment history

| Date | Change |
| --- | --- |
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
