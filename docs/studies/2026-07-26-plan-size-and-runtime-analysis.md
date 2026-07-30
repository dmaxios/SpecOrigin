# Long plans and long runs — measured causes and a planning-effort proposal

- **Date:** 2026-07-26
- **Type:** diagnostic study (measured against run `20260725-200734-specorigin-agent-context-views`)
- **Question:** Why does SpecOrigin always emit a long plan, why does executing it take hours at high token cost, and what interaction model would fix both?
- **Verdict:** **Two independent problems with four causes each, none of them planner misbehaviour.** Plan length is structural: every `consumes:` edge is a hard requirement and no cost dimension exists anywhere in the planning contract, so the planner's only objective is completeness. Runtime is dominated by an *unscheduled* mid-run HITL block (70% of wall clock); the remaining compute is **critical-path-bound, not scheduling-bound** — the conductor already parallelises opportunistically, and one unbounded skill is 30% of the critical path. The proposed fix is an `effort` axis enforced by action caps, soft dependencies paired with schema-enforced coverage-carrying governance verdicts, a four-phase capability template with a **scheduled** verify checkpoint, and per-skill execution budgets. All five design questions are resolved; the study is ADR-ready.

## 1. Evidence

Source: [`run-telemetry.json`](../../.specorigin/state/runs/20260725-200734-specorigin-agent-context-views/run-telemetry.json) plus tool-call timing recovered from the run transcript.

> **⚠ Token and turn figures corrected 2026-07-30.** This study's originals were collected at 09:39 UTC on 2026-07-26; the streamed-record de-duplication fix (WP-R5, `d24e59e`) landed at **19:38 UTC the same day** and this run was never re-collected. **108 of 187 usage records in the window are streaming duplicates of the same API response**, so the originals were **2.18× inflated** — inside WP-R5's own measured 104–162 % band. Re-collected with the current collector: `29.6 M → 13.6 M`, `174 turns → 79`, `4.24 M → 2.02 M`, hit rate `97.1 % → 96.5 %`.
>
> **Every wall-clock and duration figure below is unaffected** — those come from timestamps, not usage records. So are the action count, the dispatch shape, and the critical-path analysis. **No conclusion in this study changes.** See the [token-ceiling study](2026-07-30-Theoretical_Token_Ceiling_Model.md) §Correction.

| Measure | Value |
| --- | --- |
| Actions planned | 23 |
| Dispatch shape | 20 actions as subagents via 24 `Agent` calls (a16 and a17 each needed 3 attempts); 3 actions inline (a3, s1, s2); plus 1 PLAN-time `sec/plan` consultation — 25 `Agent` calls in total |
| Planner confidence | 0.79, with two NEGATIVE signals naming the chain length |
| Wall clock (span) | 13.76 h |
| — blocked on **one** mid-run `AskUserQuestion` | **9.68 h (70%)** |
| — subagent execution (union of overlapping dispatches) | 3.45 h (25%) |
| — orchestrator turns, inline actions, model time | ~0.6 h (5%) |
| Serial sum of dispatch durations | 4.42 h |
| DAG critical path at measured durations | 3.10 h |
| Billable raw / steady-state tokens | 13.6 M / 2.02 M (ITE: 2.54 M) |
| Output tokens | 130 k (~5.6 k per action) |
| Orchestrator turns | 79, at ~165 k cache-read per turn |
| Cache hit rate | 96.5% |
| Median dispatch | 7.2 min |
| Worst dispatches | `re/reverse-engineering` 55.5 min; `sec/agentic-threat-model` 35.3 min; `sec/threat-model` 15.7 min |

Four readings follow directly:

1. **The "hours" are mostly not compute.** A single blocking question consumed 9.68 h — 70% of the span. Real compute is ~4.1 h.
2. **Cache tuning is exhausted.** At 96.5% hit rate the lever is *turn count and context growth*, not caching. 13.0 M of the 13.6 M raw total is cache read: 79 turns × ~165 k, because the conductor's context grows with every turn and is re-paid on every subsequent one. (Note the per-turn figure barely moved under de-duplication — both numerator and denominator scale with it, which is why the *structural* readings here are robust.)
3. **Fifteen of 23 actions were dependency scaffolding** for the two artifacts actually requested (a14 `arch/agent-topology`, a15 `arch/context-architecture`).
4. **Execution time is critical-path-bound, not parallelism-bound.** Serial 4.42 h → as-executed 3.45 h → perfect level-parallel 3.10 h. Scheduling headroom is ~10%; one action (`a9 re/reverse-engineering`, 55.5 min) is **30% of the critical path** on its own.

## 2. Why the plan is always long

Ranked by contribution. All four are structural; none is a planner defect.

### 2.1 Hard dependencies make the full chain the only legal path

`arch/context-architecture` consumes `quality.json`, which consumes the component set, dependency graph, fitness specs, interfaces and data model, which consume the requirements set and the recovered architecture, which consume the project map and tech inventory. Fifteen actions, no branch points.

The planner recorded the problem itself, in its own confidence signals:

> *"`arch/context-architecture` is not standalone-eligible and hard-requires `quality.json`, which requires the full arch spine — no short path exists."*

Every `consumes:` entry in [`SkillFrontmatter.schema.yaml`](../../specorigin/schemas/SkillFrontmatter.schema.yaml) is a hard requirement. There is no soft edge, no degraded mode, no "proceed at reduced confidence with the input absent". The `standalone: true` flag exists on some skills ([`arch/architecture-recovery`](../../specorigin/skills/arch/architecture-recovery/SKILL.md)) but not on others, and it is a per-skill property rather than a policy the planner can apply per run.

### 2.2 No cost dimension exists anywhere in the planning contract

[`PlannerOutput.schema.yaml`](../../specorigin/schemas/PlannerOutput.schema.yaml) requires `planner`, `actions`, `confidence`, `metadata`. There is no budget, no effort, no per-action cost estimate. No skill declares a cost class. The planner has never received an input meaning "cheap".

Meanwhile every incentive in the prompt surface points the other way:

- *"Do not emit aspect-gated skills whose aspects are unmet… silent omission reads as 'nothing to do here'"* — [`arch/plan`](../../specorigin/skills/arch/plan/SKILL.md)
- *"Append bridge actions when the user goal … asks for 'the full set'"* — same file
- A **Definition of Done** section in all 170 `SKILL.md` files (15,346 lines total)
- Governance skills whose entire purpose is coverage completeness

**Not one instruction anywhere in the framework rewards a shorter plan.** §2.1 is the mechanism; this is the cause.

### 2.3 Consultation is append-only

`sec/plan` returned verdict `warning` and appended s1–s6 — 26% of the plan — plus two dependency amendments. A consulted planner can add actions and tighten dependencies; it has no channel for "and drop a12, it is not load-bearing for this goal".

Note that [`specorigin.yaml`](../../specorigin/configs/specorigin.yaml) already caps *integration* plans at `max_actions_per_round: 12` and `max_targets_per_round: 3`, with a well-argued rationale about bounding the approval surface. The mechanism exists and is validated. It was simply never applied to scope chains.

### 2.4 Context is re-derived every run

[`arch/plan`](../../specorigin/skills/arch/plan/SKILL.md) fires the brownfield opening chain when "no promoted map/inventory/recovery" exists. [`docs/specorigin/`](../specorigin/) currently holds only `arch/agent-topology`, `arch/context`, `arch/decisions`, and `re/requirements` — no map, no inventory, no recovery. So the full opening chain — a1 `project-map`, a2 `tech-inventory`, a3 `change-hotspots`, a4 `architecture-recovery`, a5 `interface-recovery`, a6 `data-model-recovery` — re-derived structural facts about a repository whose structure had not changed. Six actions. 38 skills declare `promotes_to`; the context chain's outputs are among those least likely to go stale and among those never promoted.

## 3. Why the run takes long

### 3.1 An unscheduled HITL block consumed 70% of the wall clock

[`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §FIRE & JUDGE states that execution is non-interactive, that deferred clarifications are recorded as blocked actions rather than surfaced, and that failures trigger replanning rather than questions. The run nonetheless needed a mid-run dependency amendment — `plan.json` carries `revision: 3`, annotated *"Rev 3 (mid-run, user-approved)"* — and the only available move was to block on a question for 9.7 h.

The doctrine did not prevent the interruption. It guaranteed that when one became necessary, it would arrive at an unpredictable moment, alone, unbatched, with the whole run halted behind it. **This is the single strongest argument for a scheduled verification checkpoint.**

### 3.2 Dispatch parallelism is ad-hoc, and its remaining headroom is small

Every `Agent` call carried `run_in_background: false` and no assistant message issued more than one — yet nine dispatch pairs overlap in the transcript. The conductor did fire clusters of two to four concurrent subagents: a1∥a7, a2∥a5∥a6, a4∥a8, a14∥a11∥a12∥s3, a13∥s4, s6∥a16. The DAG's parallel structure is therefore **already partly exploited — opportunistically, not by construction**.

Measured against the plan's own `dependencies[]` with per-action durations:

| Schedule | Duration |
| --- | --- |
| strictly serial | 4.42 h |
| **as executed** (ad-hoc clusters) | **3.45 h** |
| perfect level-parallel dispatch | 3.10 h |

Level-parallel dispatch (§4.5) is worth roughly **10% further**, not the large win it appears to be before measurement. It remains worth doing — it converts an accident into a guarantee, and [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Dispatch rules still describes parallelism only for *replicas of one skill over N independent input units*, so nothing prevents a future run from scheduling itself fully serially. But it is **not** the runtime lever.

### 3.3 The critical path is one skill, and retries sit on it

The 3.10 h critical path is `a1 → a2 → a4 → a9 → a10 → a12 → a13 → a15 → s5 → a16 → a17`. Four actions account for 68% of it:

| Action | Duration | Share of critical path |
| --- | --- | --- |
| `a9 re/reverse-engineering` | 55.5 min | 30% |
| `s5 sec/agentic-threat-model` | 35.3 min | 19% |
| `a16 arch/decision-record` | 21.2 min (3 attempts) | 11% |
| `a17 arch/governance-check` | 14.1 min (3 attempts) | 8% |

`re/reverse-engineering` ran against an unbounded `workspace_root`. No skill declares a file cap, a token budget, or a time budget, and every skill's Definition of Done is stated in exhaustive terms — so a heavy skill's only terminating condition is exhaustion of its input. **This, not scheduling, is where the run's compute time actually goes.**

The retry counts are a second signal: a16 and a17 each consumed three dispatches, one short of the `circuit_breaker.max_invalid_outputs: 2` cap in [`specorigin.yaml`](../../specorigin/configs/specorigin.yaml). Backward-signal replans are not free, and here they landed directly on the critical path.

### 3.4 Orchestrator context grows monotonically

The conductor's context is re-paid on every subsequent turn: 79 turns × ~165 k. Subagent dispatch already isolates the *skill's* reads. A 23-action plan therefore costs quadratically in conductor context, not linearly — since confirmed directly: context grows linearly at R² = 0.97 from 31.1 k to 275.7 k, and **80 % of the token cost is accumulated history rather than the fixed prefix** ([token-ceiling study](2026-07-30-Theoretical_Token_Ceiling_Model.md)). What accumulates is **not** returned artifacts — all `tool_result` content is ~58 k of the 244.6 k — but the conductor's own messages.

## 4. Proposal

### 4.1 Effort axis — `S` / `M` / `L` / `custom`

**Naming.** Not "operation mode": ADR-010 owns that term for the three-roots model. The axis is named **`effort`** (decided 2026-07-26). Prefer `S/M/L` over `basic/intermediate/advanced` — the latter reads as a claim about the *user's* expertise, which invites the wrong selection; `S/M/L` reads as a claim about *this task*, which is the intended choice.

**Enforcement, not suggestion.** A tier expressed only as a prompt adjective will be ignored within two turns, because §2.1 still makes the long chain the only legal path. Copy the integration-cap pattern:

```yaml
effort:
  S:      { max_actions: 5,  soft_deps: degrade, consultation: skip, verify: batched }
  M:      { max_actions: 12, soft_deps: degrade, consultation: 1,    verify: batched }
  L:      { max_actions: 30, soft_deps: require, consultation: 2,    verify: per-phase }
  custom: { source: frozen-workflow }
```

Add `effort` to the planner input contract and a `budget` block to `PlannerOutput` carrying declared cost plus **what was dropped and why**. A plan exceeding its tier cap is a planner bug, rejected exactly as an over-broad integration plan is today. Keep `L` genuinely reachable — see §6.

### 4.2 Soft dependencies — recorded degradation, not optional edges

The highest-leverage change in this document for **plan length**, and a schema change rather than a prompt change. Each `consumes:` entry gains a mode — hard (`require`, the default) or soft (`prefer`); the declaration form is settled in §4.2.5. Under this rule the S-plan for yesterday's goal is roughly 3 actions instead of 23, and **nothing else in this proposal produces a genuinely short plan while every edge remains hard.**

The framing matters more than the mechanism. Stated as *"make edges optional"*, this proposal makes §6's vacuous-gate finding materially worse. Stated correctly — **make the absence of an input a first-class, recorded, gate-visible fact** — it makes a currently invisible problem visible for the first time. Same schema change, opposite effect on gate integrity. The rules in §4.2.1–§4.2.5 are what carry that difference; §4.2.2 in particular is not optional.

#### 4.2.0 The baseline is not "run the full chain"

The comparison that justifies this is not *soft edge vs. 23-action chain*. It is *soft edge vs. what actually happens when a plan is too long*: the run is cancelled and the skill is invoked standalone, outside the envelope. [`arch/architecture-recovery`](../../specorigin/skills/arch/architecture-recovery/SKILL.md) already carries `standalone: true` and states in its own Standalone section that *"findings are advisory outside the envelope."*

A degradation path therefore already exists. It simply has **zero provenance**: no record of which inputs were missing, nothing in `run.lock.json`, no gate that ever sees it. Soft dependencies do not introduce degraded chains — they introduce degraded chains the framework can observe.

#### 4.2.1 Do not propagate confidence numerically

Min-ing or multiplying confidence across the DAG produces a figure with no calibration basis that no consumer can act on — and a number that is computed but never gates anything is exactly the vacuity pattern §6 documents. Keep confidence **local and per-claim**, where skills already use it well (`arch/architecture-recovery` flags low-confidence interpretations per finding rather than aggregating).

Propagate a **fact** instead. Every artifact records `degraded_inputs[]`: the unsatisfied soft edge, the missing artifact path, and the skill that would have produced it. Checkable rather than estimated, and it hash-chains into `run.lock.json` at no additional cost.

#### 4.2.2 Governance verdicts carry coverage — enforced mechanically

**Two orthogonal axes, not one enum.** *Severity* is what was found in what was examined; *coverage* is how much was examined at all. Collapsing them is what produces the vacuous pass: "looked at half, found nothing" is not a severity statement, and calling it `pass` is a lie of omission.

```yaml
verdict:  pass | fail          # severity of findings
coverage: complete | partial   # what was examined
```

Three combinations are reachable, and they are what a reader sees:

| `verdict` | `coverage` | Rendered | Meaning |
| --- | --- | --- | --- |
| `pass` | `complete` | **`pass`** | everything in scope examined; nothing above threshold |
| `pass` | `partial` | **`pass-with-gaps`** | nothing above threshold *in what was examined*; gaps enumerated |
| `fail` | any | **`fail`** | a finding above the blocking threshold |

The governing rule:

> A governance check MUST NOT emit `coverage: complete` when `gaps[]` is non-empty for its transitive input closure.

`gaps[]` is the union of the five sources enumerated below — an unsatisfied soft edge is the first of them, not the only one. Every source is a recorded fact, so the predicate is computable from `dependencies[]` ∪ `degraded_inputs[]` ∪ the run's `effective_effort` ∪ `verification_mode` ∪ each skill's declared budget outcome, and is **not a judgment the model makes**. §6's finding is that exactly one authorization rule in this framework is mechanically enforced — the schema `allOf` making `standalone: true` imply `emits_external: false`. Schema-level enforcement is the only kind that has survived contact with the framework; this rule belongs in the same place, so the vacuous pass becomes *inexpressible* rather than *discouraged by prompt*.

**The severity threshold is not defined here.** What separates `pass` from `fail` is per-scope policy and [ADR-008](../decisions/ADR-008-pm-governance-envelope.md)'s governance envelope already owns it via `acceptance_gates[]`; `sec/policy-check` already emits `{block, warn, info}` counts. A rule such as *"no critical or major findings"* is a threshold statement and belongs there — not in the verdict vocabulary, which would duplicate ADR-008 and drift from it.

**What makes coverage partial** — the enumeration is where this design pays for itself:

1. an unsatisfied soft edge in the transitive input closure (§4.2)
2. an AI-substituted verify checkpoint (§4.3, §9 resolved Q2)
3. `effective_effort` below `L` — the scope never scheduled the full check set (§4.1)
4. a skill returning partial results under a budget cap (§4.6)
5. **a fitness function with no measurement method**

Item 5 is the payoff. The run summary records that *31 of 93 fitness functions have no measurement method at all, 11 of them `severity: block`*. Today those render as silent passes. Under this model they are coverage gaps that mechanically force `pass-with-gaps` — the study's central finding becomes a runtime consequence rather than an observation.

**Alarm fatigue is a real risk, and its mitigation is required rather than optional.** `gaps[]` MUST enumerate each gap **and name the action that would close it**. `pass-with-gaps (3 gaps — schedule a12, a13, human-verify a15)` is actionable; a bare `pass-with-gaps` is noise that will be ignored within a week. This also feeds §4.4's select-up approval UI directly: *"L would close 3 of these."*

**Soft dependencies must not ship without this rule.** Landing §4.2 alone would widen the gap §6 identifies.

#### 4.2.3 Not every edge is softenable

The classification that prevents "soft" from degenerating into "skip everything":

| Edge kind | Meaning | Softenable |
| --- | --- | --- |
| **evidence** | the consumer reads it to ground its claims | **yes** — emit fewer or weaker claims, each named in `degraded_inputs[]` |
| **structural** | it defines the consumer's unit of work | **no** — without it the output is not degraded, it is invented |

Applied to the observed run: a15 `arch/context-architecture` takes its *surfaces* from a14's topology (structural — stays hard) and its *budget targets* from `quality.json` (evidence — softenable). So a15 can legitimately run without a13, emitting surfaces with declared-but-unvalidated budgets. By contrast a11 `arch/dependency-graph` without a10's component set is structural: there is no graph to draw.

The classification is auditable, not a matter of taste: a `prefers:` edge whose absence changes the output's **shape** rather than its **coverage** is a mis-classification, and that predicate is testable in CI.

#### 4.2.4 Two degradation modes, not one

A soft edge declares how it degrades:

- **skip** — the consumer proceeds without the input and names it in `degraded_inputs[]`.
- **substitute** — a cheap producer fills the slot. For `quality.json` specifically, a lite variant scoring only the profile-mandatory attributes is likely better than nothing: it keeps a17 honest at a fraction of a13's measured 9.5 minutes.

`standalone: true` is the seed of this whole concept — generalise its *degradation* semantics from a per-skill boolean into a per-edge property.

**But do not delete the flag.** §4.2.2 rests on the observation that the schema `allOf` making `standalone: true` imply `emits_external: false` is the framework's single mechanically-enforced authorization rule. Removing the flag would remove that invariant while citing it as precedent. The resolution: the flag survives as an **eligibility** declaration (may this skill be invoked with no plan at all?) and keeps its `allOf`; what the per-edge modes supersede is only its *implicit* "and here is how it degrades" meaning, which today lives in each skill's prose Standalone section. Eligibility stays declarative and enforced; degradation moves to the edges.

#### 4.2.5 Declaration form, and how a missing input is resolved

**Declaration — keep `consumes:`, do not introduce `requires:`.** (Decided 2026-07-26.) The field already means *required*, already carries exact-match producer resolution and cycle detection in [`validate-consumes-dag.ts`](../../specorigin/scripts/validate-consumes-dag.ts), and appears in all 170 `SKILL.md` files. Renaming buys nothing and touches the validator, the manifest generator, and `bootstrap.lock.json`.

Nor a parallel `prefers:` list. Promote `consumes:` entries from strings to **string-or-object**:

```yaml
consumes:
  - arch/project-map/project-map.json          # bare string = mode: require (unchanged)
  - artifact: arch/quality-attributes/quality.json
    mode: prefer
    degrade: skip                               # skip | substitute
```

- §4.2.4 effectively forces the object form: `degrade:` needs a home, and a `substitute` must name its cheap producer. A flat string list has nowhere to put either, and a parallel `prefers:` list would need a *second* parallel structure to carry the modes.
- One list keeps one read-set. The allowed-read-set is `consumes:` ∪ `consumes_extra:` ∪ the skill's output dir, consumed by [`audit-read-set.ts`](../../specorigin/scripts/audit-read-set.ts) and restated in [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Inline gates. A third top-level list must be added to that union in three places; missing one makes legitimate reads register as path-discipline violations.
- The DAG validator is barely touched: producer resolution and cycle detection keep operating on a single field, and only the *"must the producer be scheduled"* predicate becomes mode-aware.
- Backward compatible via `oneOf: [string, object]`. Bare strings continue to mean `require`, so the 170 files migrate lazily and the default stays safe.

`prefers` survives as the value — `mode: prefer` — which is where it reads best.

**Resolution — a missing input has four causes, and a skill cannot distinguish them.** Only the conductor can, because only it holds the plan:

1. **planned-absent** — soft edge, producer deliberately not scheduled at this effort tier
2. **planned-present, not yet produced** — the producer is in the plan but `dependencies[]` is mis-ordered
3. **producer ran, emitted nothing** — execution failure
4. **present but stale or from a foreign run** — promoted context past its freshness window (§4.7)

Today each skill decides this alone, in prose: `arch/architecture-recovery` states *"Missing map/inventory → structured error naming the prerequisites; never survey blind."* Correct for causes 2 and 3, **wrong for cause 1** once soft edges exist, and restated across 170 files where it will drift.

**Rule: absence is resolved at dispatch time, never discovered at execution time.** Before dispatching an action the conductor resolves every `consumes:` entry against *(disk ∪ plan)* and passes exactly one of two things — a concrete path, or an explicit degradation instruction. The skill never infers.

| On disk | Producer in plan | Mode | Conductor action |
| --- | --- | --- | --- |
| present | — | — | inject the path |
| absent | none scheduled | `prefer` | inject the degradation instruction (`skip` or `substitute`) |
| absent | none scheduled | `require` | **halt** — plan defect: a consumer without its producer |
| absent | scheduled, not yet run | any | **halt** — ordering defect in `dependencies[]` |
| absent | scheduled, ran, empty | any | **halt** — execution failure → backward signal |
| stale / foreign run | — | `require` | source-fingerprint comparison — see §9 Q4(a) |

Three properties follow:

- **`degraded_inputs[]` becomes authoritative** — authored by the conductor from the plan rather than self-reported by the skill. The run summary records a security gate printing `✓ SG-NO-INLINE-SECRETS (block) — 1 gate(s) applied, 1 pass, 0 block` without examining a single claim; self-reported degradation would be worth precisely as much as that self-reported pass.
- **Row 3 is the per-plan analogue of an existing build-time check.** `validate-consumes-dag.ts` already catches *"consumes X but no producer declares it"* across the catalog; nothing catches the same defect inside an approved plan at runtime. Same predicate, different scope, and it costs a file-existence test against `plan.json` — no model call.
- **Rows 4 and 5 currently cost minutes to discover.** A mis-ordered dependency surfaces today when a subagent errors out mid-dispatch; the observed median dispatch was 7.2 minutes.

**Consequence for skill authoring.** A skill's Error Handling section stops owning *"is this absence legitimate?"* and keeps owning *"what does my output look like when told to degrade?"* Additive, and only for skills declaring soft edges.

**Consequence for `standalone:`.** Standalone invocation has no plan, so conductor resolution cannot run — therefore all soft edges degrade and all hard edges prompt or fail. That is nearly verbatim what `arch/architecture-recovery`'s Standalone section already prescribes, and its *"findings are advisory outside the envelope"* caveat is exactly the `coverage: partial` of §4.2.2. So standalone becomes the **degenerate case of one model** rather than a parallel mechanism — while the flag itself is retained for eligibility and its `allOf` invariant, per §4.2.4.

#### 4.2.6 Alternatives considered as the primary lever for plan length

| Alternative | Why not primary |
| --- | --- |
| **Goal-directed pruning alone** — keep every edge hard, drop actions outside the requested artifacts' transitive closure | Gains nothing on the observed run. All 15 scaffolding actions *were* inside the closure |
| **Coarser skills** — one `brownfield-context` macro-skill replacing a1–a6 | Helps runtime (fewer dispatches, less conductor-context growth), but breaks the artifact granularity that promotion, per-artifact security gates, and the run-lock chain all depend on. Too high a price, and §3.3 shows scheduling was never the bottleneck |
| **Cross-run reuse alone** (§4.7) | Partial *as a plan-length lever*: 6 of 23 actions, and only from the second run onward. It ranks higher as a **runtime** lever (§7), since three of those six sit on the critical path |

### 4.3 Four-phase capability template (prepare / execute / validate / verify)

Adopt PEVV as a *bounded slot template*, not merely a comprehension aid: it converts plan length from a free variable into a structured one (~4 slots per capability), which is a direct structural answer to §2.2.

Example, `re/` requirements extraction at effort `S`:

| Phase | Action |
| --- | --- |
| prepare | `re/intake-triage` |
| execute | `re/extract-requirements` |
| validate | `re/validate-requirements` |
| verify | user resolves the open questions (HITL gate) |

Two refinements are load-bearing:

**It nests at two levels.** Per-capability PEVV as above, and per-scope PEVV where the scope's `governance-check` is the scope-level *validate* and user acceptance (the existing JUDGE act) is the scope-level *verify*. Without this distinction, `re/governance-check` and `arch/governance-check` have no natural home and will be duplicated per capability.

**Verify is a batching point.** All questions accumulated during execute and validate surface together at the phase boundary. This converts §3.1's 9.7 h unscheduled block into one predictable checkpoint answerable in minutes. The proposed toggle — switch verify to best-effort AI estimation for an unattended run — becomes the automation dial, and the substituted answers **must be recorded in `run.lock.json`** so an auditor can distinguish machine-assumed from human-confirmed verification.

### 4.4 Approval UX — select-up, not deselect-down

A 23-item checklist with every box pre-checked will be approved as-is nearly every time; the anchor does the deciding. Present the **S plan checked**, with an expandable *"+N more that L would add"* section. Same information, opposite default.

Deselection must be dependency-aware. `dependencies[]` is already present in `plan.json`, so unchecking a4 should report *"also drops a9, a10, a14, a15 — you lose your target artifact."* Without cascade the user will deselect scaffolding and receive a plan that cannot run.

### 4.5 Level-parallel dispatch

Compute topological levels from the approved `dependencies[]` and dispatch each level as concurrent `Agent` calls in a single message. Roughly ten lines in [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Dispatch rules; no new concepts; no design risk.

Measured value is modest — **~10%** over the observed run (§3.2), because the conductor already parallelises opportunistically. The case for it is determinism rather than speed: today's clustering is an accident of how the conductor happened to sequence its turns, and nothing in the framework prevents the next run from being fully serial at 4.42 h instead of 3.45 h.

### 4.6 Per-skill execution budgets

Add `max_files` / `time_budget` parameters to heavy skills and a contract clause permitting **partial results with the gap stated explicitly** (feeding `gaps[]` per §4.2.2 reason 4), replacing exhaustive-or-nothing. The telemetry collector now provides real per-skill durations to calibrate a `cost_class: cheap | medium | heavy` frontmatter field, which in turn feeds the `budget` block of §4.1.

**This is the runtime lever** (§3.3): `a9 re/reverse-engineering` is 30% of the critical path on its own, and the four heaviest actions are 68% of it. No scheduling change touches that; only bounding the work does.

### 4.7 Promotion + staleness check for context artifacts

Promote the map / inventory / recovery chain by default and skip re-derivation when the source content hash is unchanged. Removes ~6 actions from every brownfield run after the first.

### 4.8 Staged approval at phase boundaries

Approve *prepare + execute*, inspect what returns, then decide whether *validate + verify* is warranted. Makes even an L plan feel short, and composes directly with §4.3.

## 5. Vocabulary

Four distinct concepts, partly already claimed in the repository. Pinning them:

| Term | Meaning | Audience |
| --- | --- | --- |
| **phase** | one of the four PEVV stages | user-facing |
| **plan** | the approved action list (`plan.json`) | user-facing; already in use |
| **DAG** | the internal dependency graph | engineering only, never in the UI |
| **workflow** | a *frozen, replayable* plan | already means this in [`spor:list`](../../specorigin/commands/list.md) and [`specorigin/workflows/`](../../specorigin/workflows/) — do not overload |

Avoid "pipeline": it implies linear, and the structure is not.

## 6. Caveat — the long plan was correct

Given the current contracts, the 23-action plan was the right output. Everything above criticises the incentive structure, not the planner's judgment.

The long run is also what produced the findings: HF-001 (delegation-depth unit undefined), HF-C001 (no statable eviction policy for CS-11), and the through-line recorded in [`summary.md`](../../.specorigin/state/runs/20260725-200734-specorigin-agent-context-views/summary.md) — *SpecOrigin characterises far more than it enforces, and its gates pass vacuously*. An S-tier default that quietly becomes the only tier anyone selects would have surfaced none of it.

Whatever ships must keep `L` a first-class, easily reachable choice, and should surface at PLAN time what the cheaper tier is declining to look at.

## 7. Recommended minimal cut

Two separate problems, so two separate cuts.

**For plan length** — ordered by dependency, not by value:

1. **Soft dependencies + coverage-carrying verdicts** (§4.2) — without this, tiers are cosmetic. The two ship **together**: §4.2 alone widens the vacuous-gate gap §6 describes.
2. **`effort` in the planner contract + per-tier `max_actions`** (§4.1) — reuses the validated integration-cap pattern.

**For runtime** — ordered by measured effect (§3.2, §3.3):

1. **Per-skill execution budgets** (§4.6) — `a9` alone is 30% of the critical path; the four heaviest actions are 68% of it. This is the runtime lever.
2. **Promotion + freshness fingerprints** (§4.7) — removes six actions from the head of the chain, three of them on the critical path (a1, a2, a4).
3. **Level-parallel dispatch** (§4.5) — worth ~10% further, and its real value is converting today's accidental parallelism into a guarantee.

PEVV (§4.3) and the approval UX (§4.4) are the presentation layer above all of these. They are worth doing, but they will only *appear* to shorten anything once 1 and 2 have landed.

## 8. ADR candidates

| Candidate | Covers | Why it needs an ADR |
| --- | --- | --- |
| **Planning effort tiers** | §4.1, §4.4, §4.8 | Changes the planner input contract, `PlannerOutput`, and the approval flow; introduces a second enforcement cap alongside the integration cap |
| **Soft dependencies + recorded degradation** | §4.2 (all) | Changes `SkillFrontmatter` (`consumes:` entries become string-or-object), the DAG-validation rule, `RunLock`, and every skill's Error Handling semantics; moves absence-resolution from the skill to the conductor at dispatch time; makes `standalone:` the no-plan degenerate case of one model (retaining the flag and its `allOf`); introduces the `verdict` × `coverage` governance model as a schema-enforced invariant |
| **Scheduled verification checkpoints** | §4.3 | Directly amends [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §FIRE & JUDGE, whose non-interactive contract is already broken in practice; and touches ADR-008's HITL pause points |

§4.5, §4.6 and §4.7 are implementation work under existing decisions and need no ADR.

## 9. Questions

### Resolved

**Q0 — Does a soft-dependency degradation propagate confidence downstream, and can a governance check legitimately pass over a degraded chain?** *(resolved 2026-07-26, see §4.2)*

No confidence propagation: numeric aggregation across the DAG yields an uncalibrated figure that gates nothing, which is the vacuity pattern itself. Degradation propagates as a **fact** (`degraded_inputs[]`), and a governance check may never emit `coverage: complete` over a transitive closure containing an unsatisfied soft edge — enforced in schema, not prompt. A degraded chain therefore renders as `pass-with-gaps`, which is honest, auditable, and cannot be silently mistaken for a clean pass.

**Q1 — Does effort attach to the run or to the scope?** *(resolved 2026-07-26)*

**Per-run default with per-scope override — one axis, resolved hierarchically.** Two independent dials could contradict and would need a precedence rule regardless; this resolves the way profiles already resolve (ADR-004).

```yaml
effort: M                 # run default
effort_overrides:
  sec: L                  # this scope pinned higher
```

`effective_effort(scope) = effort_overrides[scope] ?? effort`. The common case is one word; the per-scope case exists when wanted; contradiction is unrepresentable. Per-scope is the right *unit* because the planner is per-scope, and the existing `integration.max_actions_per_round` cap is already a per-planner-output cap — this extends a shape the framework has rather than inventing one.

A lower effort on a consulted scope than on the primary (`arch: L`, `sec: S`) is **permitted, not forbidden**. Per §4.2.2's philosophy the fix is visibility, not prohibition: `effective_effort` is recorded per scope in the verdict, so a shallow `sec` pass is *visibly* shallow and forces `coverage: partial` via §4.2.2 reason 3.

**Q2 — Does AI-substituted verify need its own gate class?** *(resolved 2026-07-26)*

**No new gate class. Reuse two existing mechanisms.**

1. Record `verification_mode: human | ai-substituted` per checkpoint into `run.lock.json`, and let `ai-substituted` force `coverage: partial` — identical treatment to an unsatisfied soft edge. One rule, two sources of gaps.
2. Force **isolated dispatch** for the substituting agent. [ADR-011](../decisions/ADR-011-planning-as-skills.md) D3 already mandates this for consultations on the grounds that *"inline consultation is the plan judging itself."* A model answering its own deferred questions is the same failure; extend the doctrine rather than inventing a second one.

Not [`artifact-gates.yaml`](../../specorigin/configs/sec/artifact-gates.yaml): that table gates *artifacts* by path pattern, while verification mode is a property of a *checkpoint* — a category error. And §6 showed those gates are precisely what passes vacuously; the honesty mechanism must not live inside the known-vacuous one.

**Q3 — Is `custom` effort the frozen-workflow mechanism?** *(resolved 2026-07-26)*

**Yes**, with two conditions that belong in the ADR:

- A frozen workflow MUST pin the `effort` it was frozen at, plus its expected degradations. Otherwise a replay silently inherits whatever defaults exist at replay time, and the replay is not the artifact that was approved.
- Replay MUST re-run absence resolution (§4.2.5) rather than reuse the frozen answers. The plan is frozen; the disk is not. An artifact present at freeze time may be absent, stale, or foreign-run at replay time.

**Q4 — Freshness policy, and does `pass-with-gaps` block promotion?** *(resolved 2026-07-26)*

**(a) Content fingerprint, never an age window.** Age is arbitrary in both directions: a repository untouched for six months has fresh context; one refactored yesterday is stale within the hour. Promoted artifacts already carry `provenance.json` (see [`docs/specorigin/arch/context/`](../specorigin/arch/context/)); extend it with a **source fingerprint** — a hash of what the artifact was derived from.

| Artifact | Fingerprint | Cost |
| --- | --- | --- |
| `arch/project-map` (a1) | tracked-path set + HEAD tree hash | sub-second |
| `arch/tech-inventory` (a2) | manifest + lockfile hashes | sub-second |
| `arch/change-hotspots` (a3) | HEAD + the `window_days` parameter | sub-second |
| `arch/architecture-recovery` (a4) | its consumed artifacts' hashes | free — already recorded |
| `arch/interface-recovery` (a5), `arch/data-model-recovery` (a6) | as a4 — hashes of their consumed artifacts | free |

At plan time: **match** → reuse, emit no action; **mismatch** → schedule the producer; **fingerprint absent** (promoted before the mechanism existed) → treat as stale, never guess. Operator re-confirmation remains available as an override but is not the default path — a HITL prompt for a mechanically decidable question is exactly the interruption §3.1 exists to eliminate.

These are exactly §2.4's six re-derived actions, and every one has a fingerprint costing under a second: the two roots hash the working tree, the other four hash artifacts the run lock already records.

**(b) `pass-with-gaps` does not block promotion, but `gaps[]` and `degraded_inputs[]` MUST travel with the promoted artifact** into its `provenance.json`. Blocking would make the S-tier default unpromotable (see the consequence below) and push users back to un-tracked manual copying. Propagating the gaps instead means the next run's freshness check reads a degraded artifact *as* degraded rather than as clean context — which is the actual laundering risk.

### Accepted consequence — `S` runs end in `pass-with-gaps` by construction

§4.2.2 reasons 1 and 3 together mean an `S`-tier run can never reach `coverage: complete`. This is **intended, not a defect**: under `S` only the cheap subset was scheduled, so a clean `pass` would be false. The consequence is that `pass` becomes a genuinely rare outcome reserved for full-effort runs.

The rejected alternative was to scope coverage to *"whatever this effort tier defines as complete"*, which would make `pass` mean four different things depending on a dial invisible from the verdict — reintroducing the vacuity this design exists to remove.

### Open

None outstanding. Reopen this section as implementation surfaces new questions.

## 10. References

- Run: [`.specorigin/state/runs/20260725-200734-specorigin-agent-context-views/`](../../.specorigin/state/runs/20260725-200734-specorigin-agent-context-views/) — `plan.json`, `summary.md`, `run-telemetry.json`
- [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Dispatch rules, §FIRE & JUDGE, §Inline gates
- [`arch/plan`](../../specorigin/skills/arch/plan/SKILL.md) §Brownfield opening, §Promptware lens
- [`specorigin.yaml`](../../specorigin/configs/specorigin.yaml) — `integration.max_actions_per_round`, `circuit_breaker`, `consultation`
- ADR-010 (three-roots operation modes — the naming collision), ADR-008 (governance envelope, HITL pause points), ADR-011 (planning as skills)
