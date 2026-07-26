# Planning effort and recorded degradation — execution plan

- **Date:** 2026-07-26
- **Type:** execution plan (dependency-ordered work packages)
- **Binds:** [ADR-014](../decisions/ADR-014-dependency-modes-and-coverage.md) (dependency modes + coverage, Draft) · [ADR-015](../decisions/ADR-015-planning-effort.md) (planning effort, Draft) · [ADR-016](../decisions/ADR-016-scheduled-verification-checkpoints.md) (scheduled verification, Draft)
- **Source analysis:** [plan-size and runtime study, 2026-07-26](../studies/2026-07-26-plan-size-and-runtime-analysis.md)
- **Sibling plan:** [findings remediation](2026-07-26-findings-remediation-plan.md) (WP-R1..R8) — same run, different axis. Overlaps flagged per WP.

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

[ADR-005](../decisions/ADR-005-prompt-cache-strategy.md)'s **Tier 1** is run-stable — re-read by every model call in a run — and contains `orchestrator.md`, the cross-scope `skills/MANIFEST.md`, `configs/project.yaml`, `configs/specorigin.yaml`, and the effective profiles.

**Measured 2026-07-26: 122,820 / 131,072 bytes — 93.7 %, 8,252 bytes of headroom.** The run recorded 90.9 %; it has tightened since. Three WPs write to Tier 1:

| WP | Tier-1 surface | Rough cost | Share of headroom |
| --- | --- | --- | --- |
| WP-E3 | `orchestrator.md` — absence-resolution rule | ~1,200 B | 15 % |
| WP-E5 | `specorigin.yaml` — `effort:` block | ~600 B | 7 % |
| WP-E7 | `orchestrator.md` — batching + amended §FIRE & JUDGE | ~800 B | 10 % |
| | **total** | **~2,600 B** | **~32 %** |

Feasible, but not ignorable. Three rules:

1. **Every WP touching a Tier-1 file runs `npx tsx specorigin/scripts/validate-tier1-budget.ts` as part of its gate** and records the resulting percentage in its PR description. A WP that pushes Tier 1 past 97 % stops and re-scopes rather than merging.
2. **Edge modes go into per-scope manifest slices (Tier 2), never the cross-scope `MANIFEST.md`** — which is already 45.5 % of Tier 1 at 55,869 bytes. This is WP-E1 item 5 and it is a hard constraint, not a preference.
3. **Prefer amending existing orchestrator sentences over adding new ones.** The conductor's own line cap (192 of 250 target) is the *secondary* constraint; the cache budget bites first, and it bills on every call of every run.

**Not affected:** `effort` as a runtime value, `verification_mode`, `gaps[]`, and `degraded_inputs[]` are all per-run dynamic state in ADR-005's uncached tier. Only prompt-resident config and doctrine cost cache budget.

---

# Track A — plan length

## WP-E1 — `consumes:` modes: schema, normalizer, validator *(medium)*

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

## WP-E2 — Coverage model, `gaps[]`, and the schema-enforced rule *(medium; ships with WP-E1)*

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

## WP-E3 — Dispatch-time absence resolution *(medium; conductor change)*

ADR-014 D3. Moves the absence decision out of 170 prose blocks into one rule.

1. **Resolver** — before dispatching an action, resolve each `consumes:` entry against *(disk ∪ plan)* per D3's six-row table. Emits either a concrete path or an explicit degradation instruction.
2. **`degraded_inputs[]` authored by the conductor**, not self-reported by the skill.
3. **Three new halt conditions** — hard edge with no producer scheduled; producer scheduled but not run; producer ran and emitted nothing. Each routes to the existing backward-signal path and counts against `circuit_breaker.max_invalid_outputs`.
4. **`orchestrator.md` §Dispatch rules** gains the resolution rule. Watch the line cap: 250 target / 400 hard, currently 192.

- **Deliverables:** the above + tests for all six table rows.
- **Gate:** a plan with a consumer whose hard producer is absent halts **before** dispatch, not after a subagent errors out.
- **Depends on:** WP-E1.
- **Risk:** conductor line-cap pressure from WP-E3 + WP-E7 together. If breached, the fix per the file's own doctrine is to move responsibility into a skill, never to raise the cap.

## WP-E4 — Edge classification sweep *(large but bounded; `require`-by-default)*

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

## WP-E5 — Effort axis: config, contract, caps *(medium)*

ADR-015 D1–D4.

1. **`specorigin.yaml`** — the `effort:` block with per-tier `max_actions`, `soft_deps`, `consultation`, `verify`.
2. **Resolution function** — `effective_effort(scope) = effort_overrides[scope] ?? effort`; one axis, hierarchical, mirroring the ADR-004 profile pattern.
3. **Planner input contract** — `effort` alongside `user_goal` / `phase_context` / `available_skills` / `scope_config`, in all 8 `<scope>/plan` bodies.
4. **`PlannerOutput.schema.yaml`** — `budget` block: declared cost **and what was dropped and why**.
5. **Cap enforcement** in the conductor's plan validation, adjacent to the existing schema check; over-cap counts against the circuit breaker.
6. **`effective_effort` recorded per scope** in the verdict, feeding ADR-014 D6 reason 3.
7. **`cost_class: cheap | medium | heavy`** frontmatter, advisory initially, calibrated from [`collect-run-telemetry.ts`](../../specorigin/scripts/collect-run-telemetry.ts).

- **Deliverables:** the above + tests (over-cap plan rejected; override resolution; a scope below `L` forces `coverage: partial`).
- **Gate:** the ADR-015 measurement gate — the study's goal re-run at `S` yields ≤ 5 actions and ≥ 60 % fewer billable tokens than the 23-action / 29.6 M baseline, terminating `pass-with-gaps` with a populated `gaps[]`.
- **Depends on:** WP-E1, WP-E2, WP-E4 (soft edges must exist, or `S` cannot produce a legal short plan).
- **Risk:** cap values are anchored on one run. They are config, not schema, and are expected to move.

## WP-E6 — Approval surface: select-up, cascade, staged approval *(medium)*

ADR-015 D5–D7.

1. **Select-up rendering** — the `S` plan checked, with *"+N more that L would add"* expandable. Reads `PlannerOutput.budget`'s dropped list; same data, no second source.
2. **Dependency-aware cascade** — unchecking an action reports its transitive drop set from `dependencies[]`, including whether a target artifact is lost.
3. **Staged approval** at phase boundaries (ADR-015 D7 + ADR-016 D1).
4. **`custom` → frozen workflow** ([`WorkflowDescriptor.schema.yaml`](../../specorigin/schemas/WorkflowDescriptor.schema.yaml)) with both ADR-015 D5 conditions: the descriptor pins the `effort` it was frozen at plus expected degradations, and **replay re-runs WP-E3's absence resolution** rather than reusing frozen answers.
5. **`/spor:plan`** presents effort selection before planning.

- **Deliverables:** the above + a replay test proving a frozen workflow whose input is deleted between freeze and replay degrades or halts rather than silently proceeding.
- **Gate:** deselecting a scaffolding action surfaces the cascade including target-artifact loss; a replayed frozen workflow with a missing input does not silently pass.
- **Depends on:** WP-E5.

## WP-E7 — Four phases and scheduled verification *(large; doctrine amendment)*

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

## WP-E8 — Per-skill execution budgets *(medium; the runtime lever)*

Study §3.3: `a9 re/reverse-engineering` is **30 % of the 3.10 h critical path**; the four heaviest actions are 68 %. No scheduling change touches that.

1. **`max_files` / `time_budget`** parameters on heavy skills, starting with the measured four: `re/reverse-engineering` (55.5 min), `sec/agentic-threat-model` (35.3 min), `arch/decision-record` (21.2 min), `arch/governance-check` (14.1 min).
2. **Partial-results contract** — a budget-capped skill returns what it has with the gap stated, feeding `gaps[]` reason 4. This replaces exhaustive-or-nothing, which is today the only terminating condition in every Definition of Done.
3. **`cost_class` calibration** from telemetry (shared with WP-E5 item 7).

- **Deliverables:** the above + a test that a budget-capped skill emits a gap rather than truncating silently.
- **Gate:** the four heaviest actions complete within declared budgets; critical path drops measurably against the 3.10 h baseline.
- **Depends on:** nothing. `gaps[]` integration (reason 4) waits on WP-E2, but the budgets themselves do not.
- **Note:** a16 and a17 each consumed **three** dispatches — one short of `circuit_breaker.max_invalid_outputs: 2` — and those retries landed on the critical path. Worth a look while in this code; not scoped here.

## WP-E9 — Freshness fingerprints, promotion propagation, level-parallel dispatch *(medium)*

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
| `collect-run-telemetry.ts` | `cost_class` calibration input | E5, E8 |
| `audit-consultation-history.ts` | substituting-agent isolation | E7 |
| `orchestrator.md` | absence resolution; caps; batching; §FIRE & JUDGE; level-parallel | E3, E5, E7, E9 |
| 8 × `<scope>/plan` SKILL.md | `effort` input; `phase` emission; soft-edge awareness | E5, E7 |
| `arch/`+`re/`+`sec/` SKILL.md | edge classification; Error Handling sections | E4 |
| 4 heavy SKILL.md | budgets + partial-results contract | E8 |
| 3 × `governance-check` + `policy-check` | emit `verdict` × `coverage` | E2 |
| `/spor:plan`, `/spor:show`, `/spor:list` | effort selection; `pass-with-gaps` rendering | E5, E6 |
| `bootstrap.lock.json` | recompute wherever canonical files change | E1, and each WP touching frontmatter |
| `docs/methodology/` | pinned vocabulary | E7 |
| **ADR-005 Tier-1 cache budget** | ~2,600 B of 8,252 B headroom consumed | **E3, E5, E7** |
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

## Open items

1. **Cap values** (`S: 5` / `M: 12` / `L: 30`) are anchored on a single run and should be revisited after the first three runs under WP-E5.
2. **`cost_class` calibration** needs more than one run's telemetry before it can carry weight in the `budget` block.
3. **a16/a17's three-dispatch retries** sit on the critical path and are unexplained. Worth a look during WP-E8.
4. **PEVV fit** across all 170 skills is unproven; WP-E7 must permit empty phases from day one.
5. **Tier 1 at 93.7 % is already urgent, and this plan consumes ~32 % of what remains.** *(Sharpened 2026-07-26 after measuring the growth rate — an earlier draft of this item called it "worth a decision before it becomes urgent", which the data does not support.)*

   Growth is bursty and tracks catalog additions, not calendar time:

   | Date | `skills/MANIFEST.md` |
   | --- | --- |
   | 2026-07-19 | 37,545 B |
   | 2026-07-25 (start of day) | 37,863 B |
   | 2026-07-25 (end of day) | 52,861 B |
   | 2026-07-26 | 55,869 B |

   **One working day of the promptware skill wave added ~15 KB — nearly twice the current 8,252 B headroom.** The budget is one ordinary skill wave from failing CI.

   **Root cause is drift from ADR-005, not new pressure.** The ADR specifies tier 1 as *"cross-scope MANIFEST.md (planners + scope summary lines)"*. The file is a full catalog: 7 planner rows (1,673 B) plus **150 skill rows (46,428 B)** — ~35 % of the entire tier-1 budget is content the decision never placed there, and which the file's own header says planners read from their tier-2 slice instead. Separately, pipe-alignment padding accounts for 17,678 B: **32 % of the file is whitespace.**

   Two fixes, neither requiring a new ADR:

   - **A — collapse table padding** in `build-manifest.ts`. Mechanical, zero semantic change. 93.7 % → **80.2 %**.
   - **B — restore ADR-005 conformance**: skill *names* in tier 1 (~3,750 B, enough for the conductor to sanity-check a plan), descriptions only in the tier-2 slices. 93.7 % → **~58 %**. Subsumes most of A; lands as an ADR-005 amendment recording the drift.

   Still out of scope for this plan, but **A should ship before WP-E3** — it is a one-file change that roughly doubles the headroom this plan is about to spend.
