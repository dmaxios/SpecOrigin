# Planning effort and recorded degradation — execution plan

> **Status 2026-07-30 — not started; all nine packages unblocked.**
>
> §Open-items reviewed 2026-07-30 and closed out: **three were already answered or since measured** (caps → ADR-015 D2/D3.5: `max_actions` and the token ceiling bound different things and both apply, so there is no handover to tune toward; PEVV fit → the classification study; the ADR-005 citation question → the surfaces do not touch), **one answered factually** (a16/a17 — 19 % of the critical path spent on retries whose cause the transcript never recorded), and **one escalated and decided the same day**: the per-action estimator is now a structural proxy corrected in-run ([ADR-015 D3.2](../decisions/ADR-015-planning-effort.md)), not a telemetry-calibrated `cost_class`.
>
> **One interaction to respect before starting WP-E4** — five skills in its scope are scheduled to merge away under the [consolidation study](../studies/2026-07-27-skill-catalog-consolidation.md). See §Interaction. Verified: `SkillFrontmatter.schema.yaml` carries no `mode:` field, so WP-E1/E2 have not begun, and nothing downstream of them has either.
>
> **This is the largest unclaimed lever in the portfolio** — ADR-015's effort tiers are ~6× the token saving of everything in v0.11.0, measured against a 23-action / 13.6 M-token run. WP-E8 is independent of every ADR and startable today.

> **Status legend** — ✅ DONE · ◐ PARTIAL · ⏸ DEFERRED (blocker named) · ⛔ OBSOLETE · ⬜ OPEN

- **Date:** 2026-07-26
- **Type:** execution plan (dependency-ordered work packages)
- **Binds:** [ADR-014](../decisions/ADR-014-dependency-modes-and-coverage.md) (dependency modes + coverage, Draft) · [ADR-015](../decisions/ADR-015-planning-effort.md) (planning effort, Draft) · [ADR-016](../decisions/ADR-016-scheduled-verification-checkpoints.md) (scheduled verification, Draft)
- **Source analysis:** [plan-size and runtime study, 2026-07-26](../studies/2026-07-26-plan-size-and-runtime-analysis.md)
- **Sibling plans:** [findings remediation](2026-07-26-findings-remediation-plan.md) (WP-R1..R8) — same run, different axis · [tier-1 remediation](2026-07-27-tier-1-remediation-execution-plan.md) (WP-T1..T8) — **closed, shipped in v0.11.0**; it resolved this plan's open item 5 and relaxed its budget constraint
- **Status (2026-07-27):** **not started.** Nothing here is blocked. The tier-1 work that ran first was the smaller lever, taken because it was unblocking catalog growth; this plan holds the larger one — ADR-015's effort tiers are ~6× the token saving of everything in v0.11.0. WP-E8 is independent of every ADR and startable today.

Each work package is independently shippable, lands on `develop` via its own branch, full `npm run ci` green, bootstrap lock recomputed where canonical files change.

## Two independent tracks

The study's measurement separates two problems that were previously conflated, and they share no dependencies:

| Track | Problem | Work packages | Blocking? |
| --- | --- | --- | --- |
| **A — plan length** | 15 of 23 actions were dependency scaffolding | WP-E1 … WP-E7 | Sequential; E1+E2 gate everything |
| **B — runtime** | one unbounded skill is 30 % of the critical path | WP-E8, WP-E9 | **None — startable today** |

**Track B is not blocked by any ADR.** It is implementation work under existing decisions and delivers the larger measured win per hour. Start it first or in parallel; nothing in Track A depends on it.

## Sequencing constraint that is not negotiable

**WP-E1 and WP-E2 ship together, in one change.** ADR-014 D6 states it and it bears repeating here: soft dependencies without the coverage model make the vacuous-gate problem materially worse. A skill that runs on less input and reports the same verdict is the exact defect the run documented. If only one of the two can land in a given cycle, land neither.

## Budget constraint that binds every WP touching a cached surface

*(Updated 2026-07-27 after [tier-1 remediation](2026-07-27-tier-1-remediation-execution-plan.md) shipped in v0.11.0. The constraint is now comfortable rather than urgent — but it did not go away, and the reason it bites differently is worth knowing.)*

[ADR-005](../decisions/ADR-005-prompt-cache-strategy.md)'s **Tier 1** is run-stable — carried by every model call in a run — and contains `orchestrator.md`, the cross-scope `skills/MANIFEST.md`, `project.yaml`, `specorigin.yaml`, and the effective profiles.

**Measured 2026-07-27: 63,020 / 90,112 bytes — 69.9 %, 27,092 bytes of headroom.** (Was 93.7 % of a 131,072-byte budget when this plan was written; the budget was deliberately *tightened* to 88 KB as the content shrank, so the percentage understates the improvement.) Three WPs still write to Tier 1:

| WP | Tier-1 surface | Rough cost | Share of headroom |
| --- | --- | --- | --- |
| WP-E3 | `orchestrator.md` — absence-resolution rule | ~1,200 B | 4 % |
| WP-E5 | `specorigin.yaml` — `effort:` block | ~600 B | 2 % |
| WP-E7 | `orchestrator.md` — batching + amended §FIRE & JUDGE | ~800 B | 3 % |
| | **total** | **~2,600 B** | **~10 %** |

Down from ~32 % of headroom. Two rules survive, one is now automatic:

1. **Every WP touching a Tier-1 file runs `npm run validate:tier1-budget` as part of its gate** and records the percentage in its PR. The gate now **warns at 85 %** before failing at 100 % — that early signal is the thing the old budget lacked, so treat a warning as the stop, not the failure.
2. ~~Edge modes go into per-scope manifest slices, never the cross-scope `MANIFEST.md`~~ — **now structural rather than a rule to remember.** The cross-scope manifest no longer carries per-skill rows at all (56,186 B → 4,728 B), and a membership conformance test fails CI if any reappear. WP-E1 item 5 lands in the Tier-2 slices by construction.
3. **Prefer amending existing orchestrator sentences over adding new ones.** `orchestrator.md` is now **46 % of Tier 1** — the single largest contributor, since everything around it shrank. Its own line cap (192 of 250 target) is still the secondary constraint.

**Not affected:** `effort` as a runtime value, `verification_mode`, `gaps[]`, and `degraded_inputs[]` are per-run dynamic state in ADR-005's uncached tier. Only prompt-resident config and doctrine cost cache budget.

---

# Track A — plan length

## WP-E1 — `consumes:` modes: schema, normalizer, validator *(medium)*  ·  ⬜ **OPEN**

The declaration surface. Everything downstream reads it.

1. **`SkillFrontmatter.schema.yaml`** — `consumes` items become `oneOf: [string, object]`. Object shape: `artifact` (required), `mode: require | prefer` (default `require`), `degrade: skip | substitute`, `substitute_producer` (required iff `degrade: substitute`). `additionalProperties: false` stays.
2. **Shared normalizer** — one function returning `{artifact, mode, degrade}[]` from either form. Consumed by every reader below; there must not be two parsers.
3. **[`validate-consumes-dag.ts`](../../specorigin/scripts/validate-consumes-dag.ts)** — normalize before producer resolution. Cycle detection and exact-match are unchanged. New defect class: `degrade: substitute` naming a producer that does not exist.
4. **[`audit-read-set.ts`](../../specorigin/scripts/audit-read-set.ts)** — normalize; the read-set union is unchanged by construction (ADR-014 D1).
5. **[`build-manifest.ts`](../../specorigin/scripts/build-manifest.ts)** — carry edge modes into the per-scope manifest slices so planners can route on softness **without opening any `SKILL.md`** (the ADR-009 manifest-and-discovery pattern). Without this, planning against soft edges costs a read per skill and the cache-prefix argument of ADR-005 breaks.
6. **`bootstrap.lock.json`** recompute in the same commit — `additionalProperties: false` means the schema change and the lock move together or the framework refuses to dispatch.

- **Deliverables:** the above + schema round-trip tests (bare string ⇒ `require`; object forms; unknown `mode` rejected; `substitute` without producer rejected).
- **Gate:** `npm run ci` green with **zero** `SKILL.md` files changed — the migration is lazy and the default is safe.
- **Depends on:** nothing.
- **Risk:** two parsers drifting. Mitigated by the single-normalizer requirement and a test asserting `validate-consumes-dag` and `audit-read-set` agree on a fixture set.

## WP-E2 — Coverage model, `gaps[]`, and the schema-enforced rule *(medium; ships with WP-E1)*  ·  ⬜ **OPEN**

1. **Governance output schema** — `verdict: pass | fail` × `coverage: complete | partial`, plus `gaps[]` where each gap carries `source` (one of the five ADR-014 D6 reasons), `detail`, and **`closing_action`** — the action that would close it. `closing_action` is required, not optional.
2. **The invariant, in schema** — `coverage: complete` with non-empty `gaps[]` is rejected. This is the ADR-014 D6 rule, and it must be an `allOf`-style constraint rather than a prompt instruction, matching the one enforcement pattern that has survived in this codebase.
3. **`degraded_inputs[]`** on artifact outputs and in [`RunLock.schema.yaml`](../../specorigin/schemas/RunLock.schema.yaml); [`compute-run-lock.ts`](../../specorigin/scripts/compute-run-lock.ts) carries it into the chain.
4. **Rendering** — `pass` + `partial` renders as `pass-with-gaps` in `summary.md` and the command surface. One renderer, not per-scope strings.
5. **Existing governance skills** (`re/`, `arch/` `governance-check`, `sec/policy-check`) emit the new shape. Their severity logic is untouched — thresholds stay in ADR-008's `acceptance_gates[]`.

- **Deliverables:** the above + a doctrine test: an artifact with non-empty `degraded_inputs[]` in its transitive closure cannot produce `coverage: complete`.
- **Gate:** doctrine test green; a fixture run with a deliberately-omitted `prefer` producer terminates `pass-with-gaps` with a `gaps[]` entry naming the omitted action.
- **Depends on:** WP-E1 (same change).
- **Overlap:** [WP-R3](2026-07-26-findings-remediation-plan.md) remediates the 11 undetectable block-severity fitness functions case-by-case. WP-E2 reason 5 is the *mechanism* that stops the class recurring. **Do WP-R3 first or concurrently** — otherwise the first run under WP-E2 reports 31 gaps and the signal is unreadable.
- **Risk:** gap volume swamping the verdict on day one. Mitigated by the overlap sequencing above.

## WP-E3 — Dispatch-time absence resolution *(medium; conductor change)*  ·  ⬜ **OPEN**

ADR-014 D3. Moves the absence decision out of 170 prose blocks into one rule.

1. **Resolver** — before dispatching an action, resolve each `consumes:` entry against *(disk ∪ plan)* per D3's six-row table. Emits either a concrete path or an explicit degradation instruction.
2. **`degraded_inputs[]` authored by the conductor**, not self-reported by the skill.
3. **Three new halt conditions** — hard edge with no producer scheduled; producer scheduled but not run; producer ran and emitted nothing. Each routes to the existing backward-signal path and counts against `circuit_breaker.max_invalid_outputs`.
4. **`orchestrator.md` §Dispatch rules** gains the resolution rule. Watch the line cap: 250 target / 400 hard, currently 192.

- **Deliverables:** the above + tests for all six table rows.
- **Gate:** a plan with a consumer whose hard producer is absent halts **before** dispatch, not after a subagent errors out.
- **Depends on:** WP-E1.
- **Risk:** conductor line-cap pressure from WP-E3 + WP-E7 together. If breached, the fix per the file's own doctrine is to move responsibility into a skill, never to raise the cap.

## WP-E4 — Edge classification sweep *(large but bounded; `require`-by-default)*  ·  ⬜ **OPEN**

ADR-014 D2 applied to the catalog. **This is the only WP that touches many `SKILL.md` files, and it is deliberately incremental.**

Method — do **not** sweep all 170 skills:

1. Classify only the edges on the paths that matter first: the `arch/` spine (the 15 scaffolding actions), then `re/`, then `sec/`.
2. For each edge ask ADR-014 D2's question: does absence change the consumer's output **shape** (structural, stays hard) or its **coverage** (evidence, may soften)?
3. Anything not positively classified stays `require`. Silence is safe.
4. Each softened edge updates its skill's **Error Handling** section: it stops owning *"is this absence legitimate?"* and keeps owning *"what does my output look like when told to degrade?"*

- **Deliverables:** classified edges for `arch/` + `re/` + `sec/` + a shape test — for each `prefer` edge, the degraded output validates against the **same** output schema as the satisfied output. A shape change is a mis-classification and fails CI.
- **Gate:** `arch/context-architecture` runs with `quality.json` absent, emits surfaces with declared-but-unvalidated budgets, and records the gap. The study's worked example, executable.
- **Depends on:** WP-E1, WP-E3.
- **Risk:** over-eager softening producing invented output. Mitigated by the shape test and by `require`-by-default. **Do not batch this WP with a deadline** — a wrong classification is worse than an unclassified edge.

## WP-E5 — Effort axis: config, contract, caps *(medium)*  ·  ⬜ **OPEN**

ADR-015 D1–D4.

1. **`specorigin.yaml`** — the `effort:` block. Per-tier **absolute `max_tokens` ceiling** ([ADR-015 D3.5](../decisions/ADR-015-planning-effort.md)), plus `soft_deps`, `consultation`, `verify`, and `max_actions`.

   **`budget_fraction` is superseded and the reason is worth carrying:** it was *"a share of the full-coverage estimate"*, and the calibration run measured that the full-coverage estimate cannot be computed — so `0.15` was 15 % of a number the framework does not have. An absolute token ceiling needs **metering, not projection**, which is why it survives that result.

   **`max_actions` stays, but is no longer described as transitional enforcement of the budget** — it bounds plan *breadth* for approval-surface readability and never touched per-action cost. Say that in the config comment, because calling it a budget backstop is what made the gap look half-covered.
1b. **`effort: custom`** — an operator-supplied ceiling, `effort_custom: { max_tokens, inherits: S|M|L }` with `inherits` defaulting to `M` ([ADR-015 D5](../decisions/ADR-015-planning-effort.md)). It is **not** a fourth preset and **not** the frozen-workflow binding it was first written as: under that wording `effort: custom` gave the enforcement in item 5 no number to enforce. `custom` also restores the per-run size-relativity the absolute ceiling gave up, with no effort × size-band matrix to maintain.

   **No validation rule beyond the two D3.5 constraints.** A ceiling set too low cannot be detected in advance — the calibration run measured that cost is unpredictable — so the guarantee is that too low fails *loudly*: constraint (b) makes it a PLAN-time `clarifications_needed[]` entry, not a quietly shorter plan. Do not add a "reasonable ceiling" check; it would be a guess with the authority of a rule.

   **`max_tokens: null` is legal and means no ceiling** ([ADR-015 D5](../decisions/ADR-015-planning-effort.md), alternative **G**). It exists for a first calibration run against an unknown target. Three things must hold, and each is a test: it is **not** offered on the preset surface in WP-E6 item 5; `inherits` is still required, so an uncapped run cannot reach `coverage: complete` unless it inherits `L`; and **metering continues** — the spend is recorded and telemetry still lands, which is the whole reason the case is allowed rather than the ceiling being made mandatory. Do **not** add an `unlimited` enum value alongside `S`/`M`/`L`: it is the pre-ADR behaviour, and as a preset it switches D3.5(a) and D3.4 off rather than setting them.
2. **Resolution function** — `effective_effort(scope) = effort_overrides[scope] ?? effort`; one axis, hierarchical, mirroring the ADR-004 profile pattern. `custom` resolves to its `max_tokens` at the same point, so everything downstream reads one field regardless of which value was chosen.
3. **Planner input contract** — `effort` alongside `user_goal` / `phase_context` / `available_skills` / `scope_config`, in all 8 `<scope>/plan` bodies.
4. **`PlannerOutput.schema.yaml`** — `budget` block: declared cost **and what was dropped and why**.
5. **Cap enforcement** in the conductor's plan validation, adjacent to the existing schema check; over-cap counts against the circuit breaker.
6. **`effective_effort` recorded per scope** in the verdict, feeding ADR-014 D6 reason 3.
7. **`cost_class: cheap | medium | heavy`** frontmatter — an **ordinal only**, per [ADR-015 D3.2](../decisions/ADR-015-planning-effort.md). It ranks skills and feeds D6's select-up UI; it is **never multiplied against a duration**. The estimate itself comes from the structural proxy (`consumes:` count × resolved input bytes, `delegation`, `max_iterations`), corrected in-run after *k* completed actions. [`collect-run-telemetry.ts`](../../specorigin/scripts/collect-run-telemetry.ts) checks the projection rather than sourcing it.

- **Deliverables:** the above + tests (over-cap plan rejected; override resolution; a scope below `L` forces `coverage: partial`; **and a plan that cannot satisfy both the token ceiling and the requested artifacts emits `dropped[]` + `clarifications_needed[]` rather than silently emitting less** — ADR-015 D3.5(b), the constraint this plan had been treating as an outcome).
- **Gate:** the ADR-015 measurement gate — the study's goal re-run at `S` yields ≤ 5 actions and ≥ 60 % fewer billable tokens than the 23-action / 13.6 M baseline, terminating `pass-with-gaps` with a populated `gaps[]`.
- **Depends on:** WP-E1, WP-E2, WP-E4 (soft edges must exist, or `S` cannot produce a legal short plan).
- **Risk:** cap values are anchored on one run. They are config, not schema, and are expected to move.

## WP-E6 — Approval surface: select-up, cascade, staged approval *(medium)*  ·  ⬜ **OPEN**

ADR-015 D5–D7.

1. **Select-up rendering** — the `S` plan checked, with *"+N more that L would add"* expandable. Reads `PlannerOutput.budget`'s dropped list; same data, no second source.
1b. **Per-action time estimates in the rendered plan** *(added 2026-07-27; [ADR-015](../decisions/ADR-015-planning-effort.md) D3.1)*. The approval surface currently shows no cost of any kind — the observed run asked its operator to approve a 23-action plan that ran 13.8 h. Render from `budget.actions[]`:

   ```text
   a9  re/reverse-engineering   ~30–90 min  ⚠ 30 % of critical path
   a3  arch/change-hotspots     ~1 min
   —
   critical path ~3 h   ·   sum 4.4 h   ·   based on 3 prior runs
   ```

   Four rules, each carrying its own reason:
   - **Headline the critical path, not the sum** — 3.10 h vs 4.42 h in the observed run; independent actions overlap, so the sum overstates by ~30 %.
   - **Bands, never point values**, and the width is information: a deterministic wrapper estimates tightly, an interpretive skill on an unseen codebase does not. Carry `confidence` and `samples` so a one-sample guess cannot pass as a measurement.
   - **Flag the outlier** — `a9` was 30 % of the critical path alone. At approval that is a decision; afterwards it is an autopsy.
   - **Feed the select-up expander**: *"+3 more"* becomes *"+3 more, +1 h"* with no extra machinery.

   Nothing here is a stored duration — see ADR-015 D3.1. Depends on WP-E8's target-size measurement for the basis.
2. **Dependency-aware cascade** — unchecking an action reports its transitive drop set from `dependencies[]`, including whether a target artifact is lost.
3. **Staged approval** at phase boundaries (ADR-015 D7 + ADR-016 D1).
4. **Frozen-workflow effort recording** ([`WorkflowDescriptor.schema.yaml`](../../specorigin/schemas/WorkflowDescriptor.schema.yaml) `metadata.frozen_at_effort`, already in the schema). Three parts, per [ADR-015 D5](../decisions/ADR-015-planning-effort.md):

   a. `freeze` populates `effort` / `max_tokens` / `actual_tokens` from the originating run.

   b. **Replay runs under the current run's budget and *reports* divergence — it must not refuse.** A workflow's identity is its step sequence, so a pin would make it unusable at any effort but the one it was born at; replaying a chain cheaply against a smaller target is a legitimate use. Same posture as WP-E3's absence handling: record the degradation, do not forbid the run.

   c. **Thread the recorded figure into the exhaustion checkpoint** (ADR-015 D3.4) — *"this ran inside 12 M when frozen; you are at 8 M with three actions left"* instead of a bare *"continue?"*. This is the whole reason the field is worth storing.

   **This replaces the earlier item, which required the descriptor to *pin* its effort.** That bound a run condition into an artifact identity — the same sequence at three ceilings would have become three workflows. The pin was never implemented, so there is nothing to migrate.
4b. **Replay re-runs WP-E3's absence resolution** rather than reusing frozen answers — **unchanged and still mandatory**, and it is the ADR-014 D3 half of D5. *The plan is frozen; the disk is not.* Note why this survived the rewrite while the effort pin did not: it is about **correctness** — the frozen plan asserts facts about a filesystem that has since moved — where the pin was about identity.
5. **`/spor:plan`** presents effort selection before planning — three presets, with `custom` available as a named ceiling rather than a fourth size.

- **Deliverables:** the above + two replay tests. (i) A frozen workflow whose input is deleted between freeze and replay degrades or halts rather than silently proceeding. (ii) **A frozen workflow replayed at a different effort runs, and reports the divergence** — this asserts the absence of the pin, which is the kind of requirement that gets re-added by someone reading D5's first draft.
- **Gate:** deselecting a scaffolding action surfaces the cascade including target-artifact loss; a replayed frozen workflow with a missing input does not silently pass; a replay at a different budget is neither refused nor silent.
- **Depends on:** WP-E5.

## WP-E7 — Four phases and scheduled verification *(large; doctrine amendment)*  ·  ⬜ **OPEN**

ADR-016. The largest doctrinal surface in this plan.

1. **`phase` field** (optional) in `PlannerOutput.actions[]`; the 8 planner bodies emit it. **Empty phases are legal and expected** — this must be stated explicitly, or planners will manufacture actions to fill slots and invert the mechanism's purpose.
2. **Checkpoint batching** in the conductor: questions accumulate through `execute` and `validate`, surface together at `verify`, and nothing surfaces between boundaries.
3. **`orchestrator.md` §FIRE & JUDGE amended** — a narrowing, not a reversal. Mid-run prompts stay forbidden *between* checkpoints. **Audit every citation of this section** across ADRs and planner bodies; the amendment is cheap, the citation sweep is not.
4. **`verification_mode: human | ai-substituted`** per checkpoint in `RunLock`; `ai-substituted` forces `coverage: partial` (ADR-014 D6 reason 2).
5. **Substituting-agent isolation** — reuse the ADR-011 D3 mechanism; the substituting agent must not be the producing agent. Extend `audit-consultation-history.ts`'s existing shape rather than authoring a second isolation checker.
6. **Vocabulary pinned** (ADR-016 D5) in `docs/methodology/` and the command surface: phase / plan / DAG / workflow.
7. **ADR-008 interaction** — `hitl_pause_points[]` continues to overlay *additional* pause points on top of the default phase boundaries. The envelope must not be able to remove a boundary.

- **Deliverables:** the above + a test that no prompt is emitted outside a declared checkpoint during FIRE.
- **Gate:** the ADR-016 gate — a full run completes with zero mid-run prompts outside a declared checkpoint.
- **Depends on:** WP-E2 (coverage), WP-E5 (per-tier `verify` mode).
- **Risk:** §FIRE & JUDGE is cited widely; a partial amendment leaves contradictory doctrine in planner bodies. The citation sweep is the work, not the edit.

---

# Track B — runtime *(no ADR dependency; startable today)*

## WP-E8 — Per-skill execution budgets *(medium; the runtime lever)*  ·  ◐ **PARTIAL** — estimator landed and **measured insufficient for enforcement**; the cap (items 3–4) is now the critical path

Study §3.3: `a9 re/reverse-engineering` is **30 % of the 3.10 h critical path**; the four heaviest actions are 68 %. No scheduling change touches that.

### Calibration result, 2026-07-30 — the estimator cannot carry the budget

**A four-action run against a real brownfield target refuted the plan's own item 2.** Recorded as [ADR-015 D3.3](../decisions/ADR-015-planning-effort.md); the short form:

| Action | exec | duration | tokens | tool uses |
| --- | --- | --- | --- | --- |
| `arch/change-hotspots` | deterministic | 130 s | 35,881 | 11 |
| `arch/tech-inventory` | llm | 248 s | 77,900 | 26 |
| `arch/project-map` | llm | 646 s | 125,838 | 34 |
| `arch/architecture-recovery` | llm | **1,785 s** | 111,907 | 16 |

13.7× spread; the proxy assigns **all four the same estimate**; token correlation fell from +0.965 (n=3) to **+0.641** (n=4); tool uses correlate −0.116. The most expensive action used *fewer* tokens and *fewer* tool calls than the second most expensive.

**Three consequences, and they reorder this work package:**

1. **Items 3 and 4 — the cap and the partial-results contract — are the critical path.** A cap needs no estimate: *"stop at N tokens, return what you have, hotspot-ordered, state the gap"* requires no prediction. These were the work package's original content; the estimator (items 1–2, 7) was added on top and is now demoted to **ranking**.
2. **Tokens are the budget currency.** Billable, measurable, already collected by telemetry — and rejected as a *predictor* while being kept as a *unit*. The two roles are separable and the measurement separates them.
3. **`WEIGHTS` stays uncalibrated.** Four points scattering 13.7× would yield a curve with the authority of a measurement. This run watched a *"suspiciously good"* 5.0× exec-class ratio appear at n=2 and dissolve at n=3, which is the whole argument against fitting at n=4.
4. **`max_actions` is not a fallback for this, and saying so was an error.** It bounds **plan breadth** — how many actions a tier emits, so the approval surface stays readable. It says nothing about one action running 30 minutes, and would not have touched `a9 re/reverse-engineering` at 30 % of the critical path. **There is no per-action enforcement today at all**, which is a worse position than "the estimator is weak" and needs stating that way.
5. **Exhaustion warns and asks; it does not truncate** ([ADR-015 D3.4](../decisions/ADR-015-planning-effort.md)). And it may only do so as a **declared checkpoint** announced at PLAN & APPROVE — an unannounced mid-run prompt is the failure that cost the observed run 9.68 hours, 70 % of its span. Item 3's risk-ordering is what makes *continue* / *stop* a decision about real coverage rather than an arbitrary prefix, so it stays load-bearing rather than being superseded.

**What the measurement says is missing:** `reads_workspace:` states *whether* a skill reads the target, not *how much of it*. The four actions ranged from "classify the whole tree" to "one `git log`". A breadth term (`full-tree` / `sampled` / `metadata-only`) is the obvious candidate — **not added**, because one run is not evidence for a three-valued enum.

### The budget is relative, not absolute *(revised 2026-07-27)*

An earlier draft of this WP proposed `max_files` / `time_budget` as authored constants. **That is wrong, and the reason generalises:** a large project legitimately needs more processing than a small one, so a fixed cap either starves the large case or fails to bind the small one. A 55-minute `re/reverse-engineering` against a 170-skill framework is not obviously excessive; the same 55 minutes against a 20-file service is.

So the budget must be a **function of measured target size and complexity**, resolved per run — never a number in a `SKILL.md`.

**The framework already produces the measurement, and cheaply.** The brownfield opening chain runs before any heavy interpretive skill (PEVV study B1–B6), and two of its members are deterministic and fast:

| Input | Skill | Cost in the observed run | Gives |
| --- | --- | --- | --- |
| Size / structure | `arch/project-map` | 2.5 min | file and module counts, entry points, build surfaces. Already caps depth on oversized trees and records the cap — the precedent for size-adaptive behaviour |
| Risk ranking | `arch/change-hotspots` | ~1 min (deterministic) | churn and co-change concentration — *which* parts matter most |

**The design that follows:**

0. **The measurement has two consumers, not one.** It bounds heavy skills (this WP) *and* it is the basis for the per-action time estimates shown at approval (WP-E6 item 1b, [ADR-015](../decisions/ADR-015-planning-effort.md) D3.1). Estimation is the *read* side of the same number, and arguably the more valuable one: a budget stops a runaway skill, an estimate lets the operator decide before starting.
1. **✅ LANDED 2026-07-30 — `arch/project-map` emits the magnitude, and the estimator reads it.** [`ProjectMap.schema.yaml`](../../specorigin/schemas/ProjectMap.schema.yaml) (the skill had **no schema** before this) with a `magnitude` block: `files`, `bytes`, `directories`, `modules`, a derived `band`, `is_lower_bound`, `depth_capped_at`, `excluded[]`. `estimate-cost.ts` takes `--project-map`, so target size stops being a hand-passed flag.

   **Two things this had to get right, neither of which was in the original item.**

   **Vendored code and build output must not be counted.** `node_modules/` alone exceeds most repositories, so counting it measures the package manager rather than the interpretive surface a skill reads. Step 1 already classifies those directories; `excluded[]` records what was left out so the number is **reconcilable against the tree** rather than merely plausible.

   **A capped enumeration is a lower bound, and must say so.** The skill already caps depth on oversized trees — the original item said to "record the magnitude that triggered the cap", which understates it: a capped count *undercounts*, so every estimate derived from it is low. `is_lower_bound: true` propagates to the estimator as a caveat, and the test asserts the **number is unchanged** — the caveat is the signal, not a fudged value. Absorbing this silently is precisely how a large target would receive a small budget.

   `modules` is captured though nothing consumes it yet: WP-E8's open question is whether interpretive cost tracks module count and coupling rather than file count, and that cannot be settled without the number being recorded first.
2. **Estimates resolve per [ADR-015 D3.2](../decisions/ADR-015-planning-effort.md) — a structural proxy corrected in-run, not `cost_class × target size`.** *(Revised 2026-07-30; the original formula here and in D3.1 assumed a per-skill cost ratio stable across targets and models.)* Effort is the ceiling, not a factor. Target size is a *target property* (measured); [ADR-015](../decisions/ADR-015-planning-effort.md)'s `effort` is a *user dial* denominated in the same currency (D2 as revised). An action's estimate does not change with effort — `re/reverse-engineering` on a band-M target costs what it costs. Effort decides whether it is in the plan, and via the plan budget's per-action share, how much of it runs before the partial-results contract applies. Keeping effort out of the per-action estimate is what stops the plan-level/skill-level word collision reappearing.
3. **Ordering matters more than the cap.** A capped skill must spend its budget **top-down by `arch/change-hotspots` rank**, so a partial result is the *most important* part rather than an arbitrary prefix. "Covered the top 500 files by risk" is a usable result; "stopped after 500 files" is not. This is what makes a budget acceptable at all.
4. **Partial-results contract** — a capped skill returns what it has with the gap stated, feeding `gaps[]` reason 4 and forcing `coverage: partial` (ADR-014 D6). This replaces exhaustive-or-nothing, today the only terminating condition in every Definition of Done.
5. ~~**`cost_class` calibration** from telemetry~~ — **superseded by [ADR-015 D3.2](../decisions/ADR-015-planning-effort.md).** `cost_class` is an ordinal, never multiplied against a duration; telemetry checks the projection rather than sourcing it.

7. **✅ LANDED 2026-07-30 — the estimator itself** ([`estimate-cost.ts`](../../specorigin/scripts/estimate-cost.ts) + [tests](../../tests/estimate-cost.test.ts)). Structural proxy and in-run median fit, per [ADR-015 D3.2](../decisions/ADR-015-planning-effort.md).

   **The design decision worth knowing: with no in-run fit it reports units and no minutes at all.** Rendering a duration from an uncalibrated proxy is the *"guess wearing a number"* D3.1 rejects, and it is the most likely way this design would quietly degrade. Units alone still rank actions against each other, which is most of the value at approval time.

   Three more, each pinned by a test because an estimator's failures are invisible in its output — a wrong number looks exactly like a right one:

   - **The band is declared, not invented.** `high / low` is `max_iterations` for a delegating skill and 1 otherwise. **No curve is fitted anywhere in the file.** That also lets one proxy serve two consumers honestly: a budget bounds the runaway case, an estimate shows the band.
   - **The fit is a median, not a mean** — the run whose `a16`/`a17` retries cost 19 % of the critical path is exactly why one pathological action must not drag every projection after it.
   - **A missing term is announced, never absorbed.** Reads the target with no measured size, or declared inputs that could not be resolved → a caveat, not a small number. Measured effect of the term on the case that motivated it: **1 → 5,001 units.**

   The weighting is exported as named `WEIGHTS` constants rather than inline numbers, so calibrating the one open parameter is an edit to a declared assumption.

8. **✅ LANDED 2026-07-30 — `reads_workspace:` frontmatter, and the finding that forced it.** The proxy would have returned **zero for the most expensive skill in the framework.** `consumes:` names framework artifacts only, and **92 of 171 skills declare `consumes: []`** — including `re/reverse-engineering`, 55.5 min and 30 % of the observed critical path, with no `delegation` and no `max_iterations` either. It reads the whole target and said so in prose.

   Shipped: the field, a backfill across all **20** skills that read the target, and [`tests/reads-workspace-conformance.test.ts`](../../tests/reads-workspace-conformance.test.ts) asserting **both** directions — an undeclared read makes the estimator silently blind, an unbacked declaration inflates every estimate for that skill, and neither is visible in the resulting number.

   Two things the work surfaced. **Four parameter names are in use for one concept** (`workspace_root`, `target_path`, `sources`, `source_code_path`) — which is itself why a prose signal was the wrong contract, and which a first pass at the test's pattern got wrong, missing the six `re/` skills including the one case the term was added for. And a standing caution now recorded in D3.2: **`consumes: []` is not evidence a skill is cheap** — it is evidence the framework never declared what it reads, so any future proxy term should be checked against those 92 skills before it is trusted.

**Greenfield note:** there is no `project-map` and no codebase to size, so the heavy-skill profile differs — the expensive skills there are generative, bounded by the requirement set's size rather than a repo's. The same principle holds (derive from a measured input), but the input is different. Scope this WP to the brownfield path first, where the measurement already exists and the pain was observed.

Starting set: the measured four — `re/reverse-engineering` (55.5 min), `sec/agentic-threat-model` (35.3 min), `arch/decision-record` (21.2 min), `arch/governance-check` (14.1 min).

- **Deliverables:** the above + a test that a budget-capped skill emits a gap rather than truncating silently, and that its partial output is hotspot-ordered rather than filesystem-ordered.
- **Gate:** the four heaviest actions complete within derived budgets on the framework's own repo **and** on a target at least 5× larger, without the budget needing to be re-authored between them. That second half is the point — a budget that only works on one target size has not solved anything.
- **Depends on:** nothing for the mechanism. `gaps[]` integration (reason 4) waits on WP-E2; hotspot-ordering assumes `arch/change-hotspots` ran, which the brownfield opening chain already guarantees.
- **Open — and now bounded by evidence rather than by guesswork:** the measurement above says the proxy cannot distinguish four actions that differ 13.7× in cost, so *"what is the size→budget function"* is the wrong question until a breadth term exists. Original framing retained below for the record.
- **Open (original):** what the size→budget function actually is — **narrowed by D3.2 rather than still open in the original form.** The original note said *"needs two or three runs before fitting anything; do not invent a curve from the single observed run."* D3.2's answer is to **not fit a cross-run curve at all**: the structural proxy gives the shape and in-run calibration supplies the scale, from the same run. What remains genuinely open is the proxy's internal weighting — whether target magnitude enters linearly in file count, or tracks module count and coupling as `arch/change-hotspots` measures. That is now a question about one term in a formula, not about whether a formula can exist.
- **Note:** a16 and a17 each consumed **three** dispatches — one short of `circuit_breaker.max_invalid_outputs: 2` — and those retries landed on the critical path. Worth a look while in this code; not scoped here.

## WP-E9 — Freshness fingerprints, promotion propagation, level-parallel dispatch *(medium)*  ·  ⬜ **OPEN**

Two small independent items, grouped because both are conductor/plan-time and neither justifies its own branch.

**Freshness** (ADR-014 D7):

1. **Source fingerprint** in promoted artifacts' `provenance.json`: `project-map` → tracked-path set + HEAD tree hash; `tech-inventory` → manifest + lockfile hashes; `change-hotspots` → HEAD + `window_days`; the three recovery skills → hashes of their consumed artifacts (already recorded).
2. **Plan-time comparison** — match ⇒ reuse and emit no action; mismatch ⇒ schedule the producer; absent ⇒ treat as stale, never guess.
3. **Gap propagation into promotion** — `gaps[]` and `degraded_inputs[]` travel into the promoted `provenance.json` via [`promote-artifacts.ts`](../../specorigin/scripts/promote-artifacts.ts). `pass-with-gaps` does not block promotion; laundering the gap is what is blocked.
4. **Promote the six-action opening chain by default**, closing study §2.4.

**Level-parallel dispatch** (study §4.5):

5. Compute topological levels from approved `dependencies[]`; dispatch each level concurrently. Worth **~10 %** — the conductor already parallelises opportunistically (nine overlapping pairs observed). The case is determinism, not speed: nothing today prevents the next run from scheduling itself fully serially at 4.42 h instead of 3.45 h.

- **Deliverables:** the above + a test that an unchanged repository re-plans with the opening chain absent.
- **Gate:** a second run against an unchanged workspace emits zero opening-chain actions; a plan with independent actions dispatches them in one message.
- **Depends on:** WP-E2 for item 3 only; items 1–2 and 5 depend on nothing.
- **Overlap:** [WP-R8](2026-07-26-findings-remediation-plan.md) (`promotes_to:` backfill) covers which skills promote. WP-E9 covers what travels with a promoted artifact and when it is considered fresh. **Complementary — but do WP-R8 first**, since promoting the opening chain requires those skills to declare `promotes_to:` at all.

---

## Consequence inventory

Every surface these three ADRs touch, so nothing is discovered mid-implementation.

| Surface | Change | WP |
| --- | --- | --- |
| `SkillFrontmatter.schema.yaml` | `consumes` string-or-object; `cost_class`; `max_files`/`time_budget` | E1, E5, E8 |
| `PlannerOutput.schema.yaml` | `budget` block; `actions[].phase` | E5, E7 |
| `RunLock.schema.yaml` | `degraded_inputs[]`, `gaps[]`, `verification_mode` | E2, E7 |
| `WorkflowDescriptor.schema.yaml` | pinned `effort` + expected degradations | E6 |
| New governance-output schema | `verdict` × `coverage` + `gaps[]` | E2 |
| `specorigin.yaml` | `effort:` block | E5 |
| `validate-consumes-dag.ts` | normalizer; mode-aware producer predicate | E1 |
| `audit-read-set.ts` | normalizer | E1 |
| `build-manifest.ts` | carry edge modes into scope slices | E1 |
| `compute-run-lock.ts` | new fields into the chain | E2, E7 |
| `promote-artifacts.ts` | fingerprints; gap propagation | E9 |
| `collect-run-telemetry.ts` | checks the projection against actuals; also the token meter's source (D3.5) — **not** the estimator's source | E5, E8 |
| `arch/project-map` | emit an explicit size/complexity summary | **E8** |
| `audit-consultation-history.ts` | substituting-agent isolation | E7 |
| `orchestrator.md` | absence resolution; caps; batching; §FIRE & JUDGE; level-parallel | E3, E5, E7, E9 |
| 8 × `<scope>/plan` SKILL.md | `effort` input; `phase` emission; soft-edge awareness | E5, E7 |
| `arch/`+`re/`+`sec/` SKILL.md | edge classification; Error Handling sections | E4 |
| 4 heavy SKILL.md | derived budgets + partial-results contract + hotspot ordering | E8 |
| 3 × `governance-check` + `policy-check` | emit `verdict` × `coverage` | E2 |
| `/spor:plan`, `/spor:show`, `/spor:list` | effort selection; `pass-with-gaps` rendering | E5, E6 |
| `bootstrap.lock.json` | recompute wherever canonical files change | E1, and each WP touching frontmatter |
| `docs/methodology/` | pinned vocabulary | E7 |
| **ADR-005 Tier-1 cache budget** | ~2,600 B of 27,092 B headroom consumed (~10 %) | **E3, E5, E7** |
| [PROMOTION.md](../decisions/PROMOTION.md) | three new status rows | on merge |

### Doctrine surfaces requiring an audit, not just an edit

1. **`orchestrator.md` §FIRE & JUDGE** — cited by ADR-008 and by planner bodies. WP-E7's citation sweep is the real cost.
2. **Every `SKILL.md` Error Handling section** — currently owns the absence decision (WP-E3 removes that ownership). Only skills with softened edges need editing; the rest become silently correct.
3. **`standalone:` prose sections** — the flag is retained (ADR-014 D8) but its implicit degradation semantics move to the edges. `standalone-contract.test.ts` must keep asserting the `allOf`.
4. **The orchestrator line cap** — WP-E3 and WP-E7 both add conductor logic. Currently 192 of 250 target / 400 hard. If breached, move responsibility into a skill. Note the Tier-1 cache budget binds before this cap does.
5. **[ADR-005](../decisions/ADR-005-prompt-cache-strategy.md) invalidation semantics** — a cross-scope `MANIFEST.md` edit invalidates Tier 1 for *every* call in the run. WP-E4 is deliberately incremental, so **batch manifest regeneration** across sweep increments rather than regenerating per softened edge; otherwise the migration period pays repeated cold Tier-1 reads.

## Suggested order

| Order | WP | Rationale |
| --- | --- | --- |
| 1 | **WP-E8** | No dependency, largest measured runtime win |
| 2 | **WP-R3** (sibling plan) | Must precede WP-E2 or gap volume is unreadable |
| 3 | **WP-E1 + WP-E2** | One change; gates all of Track A |
| 4 | **WP-E3** | Conductor resolution |
| 5 | **WP-E4** | Incremental, unbounded by deadline |
| 6 | **WP-E9** | Freshness + parallel; WP-R8 first for promotion |
| 7 | **WP-E5** | Effort axis; fires the ADR-015 measurement gate |
| 8 | **WP-E6** | Approval surface |
| 9 | **WP-E7** | Doctrine amendment last — it benefits from everything above being real |

## Interaction with the catalog-consolidation study *(assessed 2026-07-30)*

The [skill-catalog consolidation study](../studies/2026-07-27-skill-catalog-consolidation.md) proposes **171 → 132 skills** by merging three families. It has **no execution plan of its own**, and it touches the same files as WP-E4. Three consequences for this plan:

**1. Five skills in WP-E4's own scope are scheduled to disappear.** WP-E4 deliberately limits itself to `arch/` + `re/` + `sec/` rather than sweeping all 170 — which contains `arch/governance-check`, `arch/clarification-handler`, `re/governance-check`, `re/clarification-handler` and `sec/clarification-handler`, five of the 13 clones the study merges into two parameterized parents. **Classifying their edges before the merge means doing it five times and then once more on the parent.** Not a blocker — WP-E4's incrementalism already bounds the waste — but it argues for taking the merge first if both are in play.

**2. The study makes WP-E4 cheaper than sized, and says why.** Finding 3: the `render-*` family is **DAG-terminal — exactly one `consumes:` edge across 22 skills, and it is internal to the family.** So 22 of 171 skills carry essentially no edge-classification work. WP-E4's *"large but bounded"* is more bounded than it reads.

**3. The merge has a clock that nothing in this plan has.** §3.3 is not a token optimisation: the 13 gate/handler clones are a **logged security liability** — the 2026-05-13 assessment §4 calls them *"14 backdoor surfaces for a governance bypass"*, and [`tests/governance-clarification-doctrine.test.ts`](../../tests/governance-clarification-doctrine.test.ts) exists as an explicit **stopgap naming this merge as its retirement condition.** The study's own amendment (§6.1) says the token argument for consolidation is void post-ADR-018, and that **step 3 now leads on its own merit** because it is *"the only argument in this study with a clock on it."*

**What this plan should not do:** absorb the consolidation work. It is a different axis with its own constraints — the `governance-check` / `clarification-handler` scope asymmetry is load-bearing, and `sec/clarification-handler` carries an invariant (a dismissed `block` finding becomes `accepted_risk`, severity preserved) that *"flattening away is precisely the governance bypass the assessment warned about."* That needs its own plan, not a work package here.

**Recorded in the [portfolio index](README.md)** as unplanned work, since a study with a security-clocked step and no plan is exactly what an index exists to surface.

## Open items

1. ~~**Cap values** are anchored on a single run~~ — **RESOLVED in ADR-015; this item was framed wrongly.**

   It read as *"tune three numbers after three runs"*. [ADR-015](../decisions/ADR-015-planning-effort.md) D2 settles the question underneath it: **effort caps a budget, and action count is an outcome, not an input.** `max_actions` exists as *"a guard against pathological shapes"* — fifty trivially cheap actions fit any budget while making the approval surface unreadable.

   **Superseded twice since, and the second time matters.** This item once framed the question as *"when does the budget take over from `max_actions` as the gate"*, with an exit condition tied to `budget_fraction` and to the estimate landing within ±25 % of actual. Both premises are gone: [D3.3](../decisions/ADR-015-planning-effort.md) measured that the estimate will not reach ±25 % (13.7× spread, no predictor), and [D3.5](../decisions/ADR-015-planning-effort.md) replaced the fraction with an **absolute token ceiling** that needs metering rather than projection. There is no handover to wait for — the two caps bound different things and both apply from day one.

   **What is genuinely still open** is the three `max_tokens` values, which are `<TBD>` in D2. The only anchor is 13.6 M tokens for 23 actions at effectively `L` (corrected 2026-07-30 from an inflated 29.6 M — see the [token-ceiling study](../studies/2026-07-30-Theoretical_Token_Ceiling_Model.md) §Correction), and one point does not give three. This is now the critical path for WP-E5: the axis is fully specified and cannot be enforced until the numbers exist.
2. **`cost_class` calibration — the objection is correct, and "more runs" does not answer it. Needs a decision.**

   The original framing was *"needs telemetry from two materially different target sizes"*. But measured cost varies with the target project, its complexity, the model in use, and how much of the context was cached — so a per-skill class calibrated from past runs imports every one of those as a hidden assumption. ADR-015 D3.1 already refuses stored durations for this reason (*"storing `55 min` against `re/reverse-engineering` would be the absolute-per-skill-cost mistake"*) and makes the figure size-relative — but **size-relative still assumes the ratio is stable across targets and models, and nothing shows that it is.**

   Three ways out, and they compose rather than compete:

   | Approach | What it removes | What it costs |
   | --- | --- | --- |
   | **(a) In-run calibration** — estimate in abstract units at PLAN time; after the first *k* actions complete, fit this run's unit→actual mapping and re-project the remainder | target, complexity **and** model, all three, because the baseline comes from the same run | the estimate is weakest for the first *k* actions — which is when the budget matters least, the plan having just been approved |
   | **(b) Structural proxy** — estimate from what the skill *declares*: `consumes:` count × input bytes, `delegation: subagent`, `max_iterations` | the need for any telemetry at all; it is **causal** rather than correlational — a skill that reads more costs more | blind to interpretive difficulty; a small input can be hard |
   | **(c) Ordinal only** — never estimate, rank `cheap \| medium \| heavy`, budget counts weighted units | the precision that cannot be justified | cannot answer *"will this fit"*, only *"is this heavier than that"* |

   **Recommendation: (b) as the day-one estimator, (a) as the correction, and (c) is what `cost_class` already is.** The structural proxy needs zero calibration data, which is what makes it startable now; in-run calibration then fixes its systematic error without importing a single cross-run assumption. Telemetry becomes a check on the estimator rather than its source.

   **DECIDED 2026-07-30 — recommendation adopted, recorded as [ADR-015 D3.2](../decisions/ADR-015-planning-effort.md).** Structural proxy as the day-one estimator, in-run calibration as the correction, `cost_class` retained as the ordinal it already was, telemetry demoted from the estimator's source to a check on it. **WP-E5 item 7 and WP-E8 are unblocked.**

   Two weaknesses were written into the ADR rather than left to be discovered: the estimate is weakest for a run's first *k* actions, and the proxy is blind to interpretive difficulty.

   **The second one then turned out to be the whole story** — D3.3 measured interpretive difficulty as the *dominant* term rather than the residual D3.2 expected, which is why the estimate is now for ranking and the ceiling is metered instead of projected (D3.5). The first weakness is correspondingly narrower than it looked: a bad early estimate mis-*orders* a plan, but cannot let a run overspend, because the meter does not depend on it.
3. **a16/a17's three-dispatch retries** — *what they are, since the shorthand was opaque:*

   In the observed run (`20260725-200734`), two actions on the critical path each needed **three dispatch attempts** instead of one:

   | Action | Time | Attempts | Share of the 3.10 h critical path |
   | --- | --- | --- | --- |
   | `a16 arch/decision-record` | 21.2 min | 3 | 11 % |
   | `a17 arch/governance-check` | 14.1 min | 3 | 8 % |

   Three dispatches is **one short of** `circuit_breaker.max_invalid_outputs: 2` in [`specorigin.yaml`](../../specorigin/configs/specorigin.yaml) — so the conductor re-dispatched each twice after unusable output and stopped just below the halt threshold. Together they are **19 % of the critical path spent on retries.**

   *"Unexplained"* means exactly that: the transcript records three attempts and **not why the first two were rejected.** That is itself the finding — a backward-signal replan is not free, and the run has no record of what triggered it. Worth a look during WP-E8, and cheap: it is one transcript read, not an investigation.
4. ~~**PEVV fit** across all 171 skills is unproven~~ — **RESOLVED 2026-07-27 by [the PEVV classification study](../studies/2026-07-27-pevv-capability-classification.md).** All 171 skills are mapped across 89 capabilities, and the requirement this item guessed at is now a measured fact rather than a precaution:

   | Finding | Consequence for WP-E7 |
   | --- | --- |
   | **41 of 89 capabilities have no `validate` skill** (46 %; 69 % in brownfield) | empty phases are not an edge case to *permit* — they are the **common case**, and a template that manufactures actions to fill slots would invert its own purpose |
   | **`verify` is a skill in exactly zero capabilities** | ADR-016's premise stated as a catalog fact: the phase exists in the methodology and has no mechanism in the framework |
   | **51 bridge skills (30 %) occupy no slot** | the study recommends **attachment** over a fifth `deliver` phase — a bridge skill inherits its parent capability's phase, so `PlannerOutput.actions[].phase` takes the parent's value and no template change is needed |
   | 8 planners sit outside PEVV — they *emit* the phases | no slot to assign |

   Two findings beyond this item's scope, carried for whoever writes WP-E7: **`ux/` is the least-validated scope** (9 of 13 spec capabilities have no validate step), and **the brownfield opening chain B1–B6 has zero validate coverage** — which matters because the freshness design proposes promoting exactly those artifacts, and *promotion without validation caches unvalidated context.* A fingerprint proves an artifact is current, not that it is correct.
5. ~~**Tier 1 at 93.7 % is already urgent**~~ — **RESOLVED 2026-07-27, shipped in v0.11.0.**

   Both fixes this item proposed were done, and the analysis went further than the item did. Fix **A** (collapse table padding) and fix **B** (restore ADR-005 conformance) landed together, plus a membership conformance gate, a budget re-tune, and a profile tier split. **Tier 1: 123,137 B (93.9 %) → 63,020 B (69.9 % of a budget tightened to 88 KB.)** Headroom ~25 skills → ~215.

   The correction worth carrying forward: this item framed the manifest as *"drift needing a decision"*. It was drift needing **conformance** — ADR-005 already declared the right content, so restoring it needed no ADR at all. See [tier-1 remediation plan](2026-07-27-tier-1-remediation-execution-plan.md) (closed) and [ADR-018](../decisions/ADR-018-tier-1-membership.md) D1, which generalises the distinction into a rule: *before writing an ADR to change Tier-1 membership, check whether the content conforms to the membership already declared.*

   **The growth model also changed, which matters for this plan:** a new skill now costs Tier 1 ~0 B (per-skill rows live in Tier-2 slices), so catalog growth no longer erodes the budget. Only deliberate edits to five files do — three of which are WP-E3/E5/E7.

6. ~~**Does WP-E7's §FIRE & JUDGE amendment still read correctly against ADR-005?**~~ — **CLOSED 2026-07-30; it was over-cautious.** *(Restated first, because the original wording did not say what it was asking.)*

   **The question was:** ADR-005 was rewritten on 2026-07-27 to say its tiers are a *stability-and-ordering discipline* rather than `cache_control` placement. WP-E7 will amend `orchestrator.md` §FIRE & JUDGE. Since that file is inside the Tier-1 cached prefix, would the edit be citing an ADR-005 that no longer says what it said?

   **The answer is no, on inspection.** §FIRE & JUDGE governs mid-run prompts and the JUDGE hand-off; it cites ADR-005 nowhere, and ADR-005's amendment changed a claim about *how* tier boundaries are realised, not *what belongs in Tier 1*. The two surfaces do not touch.

   **What survives is smaller and worth keeping:** any WP-E7 edit to `orchestrator.md` is re-billed on every model call of every run, so it is subject to the budget constraint in §Budget-constraint — which the tier-1 work *relaxed* rather than tightened (69.9 % of a re-tuned budget, from 93.9 %). That is a cost note, not a correctness risk, and it is already stated where it belongs.
