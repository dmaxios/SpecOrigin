# ADR-014: Dependency modes, recorded degradation, and coverage-carrying verdicts

- **Status:** Draft
- **Date:** 2026-07-26
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-009](ADR-009-skill-taxonomy.md) (`consumes:`/`produces:` contract) · [ADR-010](ADR-010-operation-modes.md) D5 (standalone-skill contract), D7 (promotion) · [ADR-008](ADR-008-pm-governance-envelope.md) (`acceptance_gates[]` — severity thresholds) · [ADR-015](ADR-015-planning-effort.md) (the consumer of soft edges) · [ADR-016](ADR-016-scheduled-verification-checkpoints.md) (the second source of coverage gaps) · [plan-size study](../studies/2026-07-26-plan-size-and-runtime-analysis.md) §4.2

## Context

Run `20260725-200734-specorigin-agent-context-views` was given a two-artifact goal — `arch/agent-topology` and `arch/context-architecture` — and produced a 23-action plan. **Fifteen of those actions were dependency scaffolding.** The planner recorded why in its own confidence signals:

> *"`arch/context-architecture` is not standalone-eligible and hard-requires `quality.json`, which requires the full arch spine — no short path exists."*

Every entry in a skill's `consumes:` list is a hard requirement. There is no soft edge, no degraded mode, no way for a consumer to proceed with an input absent. The planner's shortest legal path to two artifacts is therefore fifteen actions, and no amount of instruction ("plan cheaply", "keep it short") can change that — the constraint is structural, not attitudinal.

### The trap this decision must avoid

The naive fix — *make edges optional* — makes the framework's central weakness worse. The same run's summary found:

> **SpecOrigin characterises far more than it enforces, and its gates pass vacuously.**

with the sharpest instance being a security gate printing `✓ SG-NO-INLINE-SECRETS (block) — 1 gate(s) applied, 1 pass, 0 block`, exit 0, without examining a single claim. **Absence of checking rendered as positive evidence of checking.** Optional edges without a recording mechanism would multiply exactly that failure: a skill would run on less input and report the same verdict.

### Why the honest baseline is not "run the full chain"

The comparison that justifies this ADR is not *soft edge vs. 23-action chain*. It is *soft edge vs. what an operator actually does when a plan is too long*: cancel, then invoke the skill standalone. `arch/architecture-recovery` already carries `standalone: true` and states in its own body that *"findings are advisory outside the envelope."*

A degradation path therefore already exists, and it has **zero provenance** — no record of which inputs were missing, nothing in `run.lock.json`, no gate that ever sees it. This ADR does not introduce degraded chains. It introduces degraded chains **the framework can observe**.

## Decision

**Each `consumes:` edge carries a mode. A soft edge's non-satisfaction is resolved by the conductor at dispatch time, recorded as a fact on the artifact, and propagated into governance as a coverage value that cannot render as a clean pass.**

### D1 — Declaration: `consumes:` entries become string-or-object; no `requires:`, no `prefers:` list

`consumes:` is retained and not renamed. It already means *required*, already carries exact-match producer resolution and cycle detection in [`validate-consumes-dag.ts`](../../specorigin/scripts/validate-consumes-dag.ts), and appears in all 170 `SKILL.md` files. Entries are promoted from strings to string-or-object:

```yaml
consumes:
  - arch/project-map/project-map.json          # bare string ⇒ mode: require (unchanged)
  - artifact: arch/quality-attributes/quality.json
    mode: prefer
    degrade: skip                               # skip | substitute
    substitute_producer: arch/quality-attributes#lite   # required iff degrade: substitute
```

Four reasons this shape rather than a parallel `prefers:` list:

- **`degrade:` needs a home.** D4's two degradation modes, and a substitute's producer reference, have nowhere to live in a flat string list; a parallel list would need a second parallel structure to carry them.
- **One list keeps one read-set.** The allowed-read-set is `consumes:` ∪ `consumes_extra:` ∪ the skill's own output dir, consumed by [`audit-read-set.ts`](../../specorigin/scripts/audit-read-set.ts) and restated in [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Inline gates. A third top-level list must be added to that union in three places; missing one turns legitimate reads into path-discipline violations.
- **The DAG validator is barely touched.** Producer resolution and cycle detection keep operating on one field; only the *"must the producer be scheduled"* predicate becomes mode-aware.
- **Backward compatible.** `oneOf: [string, object]`; bare strings keep meaning `require`, so the catalog migrates lazily and the default stays safe.

`prefers` survives as the value (`mode: prefer`), which is where it reads best.

### D2 — Not every edge is softenable: evidence vs. structural

| Edge kind | Meaning | Softenable |
| --- | --- | --- |
| **evidence** | the consumer reads it to ground its claims | **yes** — emit fewer or weaker claims, each named |
| **structural** | it defines the consumer's unit of work | **no** — without it the output is not degraded, it is invented |

Worked against the run: `arch/context-architecture` takes its *surfaces* from `arch/agent-topology` (structural — stays hard) and its *budget targets* from `quality.json` (evidence — softenable), so it may run without `arch/quality-attributes`, emitting surfaces with declared-but-unvalidated budgets. `arch/dependency-graph` without `arch/component-design` is structural: there is no graph to draw.

The classification is auditable rather than a matter of taste: **a `prefer` edge whose absence changes the output's *shape* rather than its *coverage* is a mis-classification**, and that predicate is testable.

### D3 — Absence is resolved by the conductor at dispatch time, never discovered by the skill at execution time

A missing input has four causes, and **a skill cannot distinguish them** — only the conductor can, because only it holds the plan:

1. **planned-absent** — soft edge, producer deliberately not scheduled
2. **planned-present, not yet produced** — the producer is in the plan but `dependencies[]` is mis-ordered
3. **producer ran, emitted nothing** — execution failure
4. **present but stale or foreign-run** — promoted context past its freshness check

Today each skill decides alone, in prose: `arch/architecture-recovery` states *"Missing map/inventory → structured error naming the prerequisites; never survey blind."* Correct for causes 2 and 3, **wrong for cause 1** once soft edges exist, and restated across 170 files where it will drift.

Before dispatching an action, the conductor resolves every `consumes:` entry against *(disk ∪ plan)* and passes exactly one of two things — **a concrete path, or an explicit degradation instruction**. The skill never infers.

| On disk | Producer in plan | Mode | Conductor action |
| --- | --- | --- | --- |
| present | — | — | inject the path |
| absent | none scheduled | `prefer` | inject the degradation instruction (`skip` or `substitute`) |
| absent | none scheduled | `require` | **halt** — plan defect: a consumer without its producer |
| absent | scheduled, not yet run | any | **halt** — ordering defect in `dependencies[]` |
| absent | scheduled, ran, empty | any | **halt** — execution failure → backward signal |
| stale / foreign-run | — | `require` | source-fingerprint comparison (D7) |

Row 3 is the **per-plan analogue of an existing build-time check**: `validate-consumes-dag.ts` already catches *"consumes X but no producer declares it"* across the catalog; nothing catches the same defect inside an approved plan at runtime. Same predicate, different scope, costing one file-existence test against `plan.json`.

### D4 — Two degradation modes

- **skip** — the consumer proceeds without the input and it is named in `degraded_inputs[]`.
- **substitute** — a cheap producer fills the slot, named in `substitute_producer`.

### D5 — Degradation propagates as a fact, never as a number

`degraded_inputs[]` on each artifact records the unsatisfied soft edge, the missing artifact path, and the skill that would have produced it. It is **authored by the conductor from the plan**, not self-reported by the skill, and it hash-chains into `run.lock.json` with the artifact.

Confidence is **not** aggregated across the DAG. Min-ing or multiplying scores yields an uncalibrated figure no consumer can act on, and a number that is computed but never gates anything is the vacuity pattern itself. Confidence stays local and per-claim, where skills already use it well.

### D6 — Governance verdicts carry coverage, enforced in schema

*Severity* and *coverage* are orthogonal. Collapsing them is what produces the vacuous pass: "looked at half, found nothing" is not a severity statement.

```yaml
verdict:  pass | fail          # severity of findings
coverage: complete | partial   # what was examined
```

| `verdict` | `coverage` | Rendered | Meaning |
| --- | --- | --- | --- |
| `pass` | `complete` | **`pass`** | everything in scope examined; nothing above threshold |
| `pass` | `partial` | **`pass-with-gaps`** | nothing above threshold *in what was examined*; gaps enumerated |
| `fail` | any | **`fail`** | a finding above the blocking threshold |

> **A governance check MUST NOT emit `coverage: complete` when `gaps[]` is non-empty for its transitive input closure.**

`gaps[]` is the union of five sources, each a recorded fact rather than a judgment:

1. an unsatisfied soft edge in the transitive input closure (D5)
2. an AI-substituted verify checkpoint ([ADR-016](ADR-016-scheduled-verification-checkpoints.md))
3. `effective_effort` below `L` ([ADR-015](ADR-015-planning-effort.md))
4. a skill returning partial results under a budget cap
5. a fitness function with no measurement method

**Item 5 is why this ADR pays for itself.** The run recorded *31 of 93 fitness functions with no measurement method at all, 11 of them `severity: block`*. Today those render as silent passes; under D6 they are coverage gaps that mechanically force `pass-with-gaps`. This is the same defect [WP-R3](../design/2026-07-26-findings-remediation-plan.md) remediates case-by-case — D6 is the mechanism that stops it recurring.

The rule is **schema-enforced, not prompt-enforced**. The framework's single mechanically-enforced authorization rule today is the `allOf` making `standalone: true` imply `emits_external: false`; schema-level enforcement is the only kind that has survived contact with this codebase.

**The severity threshold is out of scope here.** What separates `pass` from `fail` is per-scope policy, and ADR-008's governance envelope already owns it via `acceptance_gates[]`. A rule such as *"no critical or major findings"* is a threshold statement and belongs there.

**`gaps[]` MUST name the action that would close each gap.** `pass-with-gaps (3 gaps — schedule a12, a13, human-verify a15)` is actionable; a bare `pass-with-gaps` is noise that will be ignored within a week. This is a requirement, not a nicety — without it the third verdict degrades into an alarm nobody reads, which is the vacuity failure in a new costume.

### D7 — Freshness is a content fingerprint, never an age window

A promoted input that is present but stale is cause 4 of D3. Age is arbitrary in both directions: a repository untouched for six months has fresh context; one refactored yesterday is stale within the hour.

Promoted artifacts already carry `provenance.json`. It gains a **source fingerprint** — a hash of what the artifact was derived from. At plan time: **match** → reuse and emit no action; **mismatch** → schedule the producer; **fingerprint absent** → treat as stale, never guess. Operator re-confirmation remains available as an override but is not the default path.

`pass-with-gaps` does **not** block promotion, but `gaps[]` and `degraded_inputs[]` MUST travel into the promoted artifact's `provenance.json`. Blocking would make the default effort tier unpromotable and push operators back to untracked manual copying; propagating the gaps instead means the next run reads a degraded artifact *as* degraded rather than as clean context — which is the actual laundering risk.

### D8 — `standalone:` is retained, and becomes the degenerate case of one model

The flag survives as an **eligibility** declaration — may this skill be invoked with no plan at all? — and keeps its `allOf` invariant. It is the honest place a reader looks to see what a skill can and cannot run without.

What the per-edge modes supersede is only its *implicit* "and here is how it degrades" meaning, which today lives in each skill's prose Standalone section. Standalone invocation has no plan, so D3's resolution cannot run; therefore **all soft edges degrade and all hard edges prompt or fail**, and the existing *"advisory outside the envelope"* caveat is exactly D6's `coverage: partial`.

Deleting the flag was considered and rejected: D6 cites its `allOf` as the framework's one enforced authorization rule, so removing it would destroy the invariant while invoking it as precedent.

## Implementation notes

- `SkillFrontmatter.schema.yaml` has `additionalProperties: false`, so the `oneOf: [string, object]` change and the `bootstrap.lock.json` recompute land in the same commit — the framework refuses to dispatch on drift. The schema change is atomic; the 170-file migration is not, and does not need to be.
- `validate-consumes-dag.ts` reads `consumes` as `string[]`; it gains a normalizer and one new mode-aware predicate. Cycle detection is unchanged.
- `audit-read-set.ts` and `write-artifact.ts` consume the same normalizer; the read-set union is unchanged by construction (D1).
- `RunLock.schema.yaml` gains `degraded_inputs[]` and `gaps[]` per artifact entry. `compute-run-lock.ts` already hashes artifact content; the new fields ride along.
- The D2 classification predicate is testable: for a skill with a `prefer` edge, the degraded output must validate against the **same** output schema as the satisfied output. A shape change is a mis-classification.

## Alternatives considered

**A. Rename `consumes:` → `requires:` and add a parallel `prefers:` list.** Rejected: `consumes:` already means required; the rename touches 170 files, the validator, the manifest generator, and the bootstrap lock for no semantic gain, and a parallel list splits the read-set across three fields (D1).

**B. Propagate a numeric confidence downstream.** Rejected per D5: uncalibrated, unactionable, and a computed-but-never-gating number is the failure mode this ADR exists to close.

**C. Keep every edge hard; prune actions outside the requested transitive closure.** Rejected: gains nothing on the observed run — all 15 scaffolding actions *were* inside the closure.

**D. Coarser skills** — one `brownfield-context` macro-skill replacing the six-action opening chain. Rejected: breaks the artifact granularity that promotion, per-artifact security gates, and the run-lock chain depend on, and measurement showed scheduling was never the bottleneck.

**E. Three-valued verdict as a single enum.** Rejected: `pass-with-gaps` as an enum member folds coverage into severity and loses the name for "no findings *and* full coverage" — the distinction that motivates the third value at all.

## Consequences

### Positive

- The shortest legal plan for a two-artifact goal drops from 23 actions to roughly 3.
- A degradation that today happens invisibly (standalone invocation outside the envelope) becomes a recorded, hash-chained fact.
- The vacuous pass becomes **inexpressible** rather than discouraged: a check cannot claim complete coverage over an incomplete closure.
- 31 undetectable fitness functions stop rendering as silent passes without any per-function work.
- Absence-resolution moves from 170 prose blocks into one conductor rule, removing a large drift surface.

### Negative / risks

- **`pass` becomes rare.** Any gap of any kind forces `pass-with-gaps`. This is intended (see ADR-015's accepted consequence) but it re-bases what a clean verdict means, and every downstream reader — summaries, promotion, status reporting — inherits that.
- **Alarm fatigue** if the `gaps[]`-names-its-closing-action requirement is treated as optional. It is not.
- **Mis-classification risk** in the D2 sweep: an edge marked `prefer` that is really structural produces invented output at reduced apparent cost. Mitigated by the schema-shape test and by defaulting every unclassified edge to `require`.
- **Conductor complexity.** D3 puts real logic in the orchestrator, which [ADR-011](ADR-011-planning-as-skills.md) deliberately keeps thin. The counter-argument is that this is *dispatch* logic, not *planning* logic — it consumes the plan rather than producing one — but the line-cap pressure is real.
- **Tier-1 cache budget** (see the constraint below) — D3's resolution rule lands in `orchestrator.md`, which is 23.8 % of the run-stable prefix.

### Interaction with ADR-005 (prompt-cache strategy) — a binding constraint

[ADR-005](ADR-005-prompt-cache-strategy.md)'s Tier 1 is run-stable and re-read by **every** model call in a run. It contains `orchestrator.md`, the cross-scope `skills/MANIFEST.md`, `configs/project.yaml`, `configs/specorigin.yaml`, and the effective profiles. Measured 2026-07-26: **122,820 / 131,072 bytes — 93.7 %, with 8,252 bytes of headroom** (the run recorded 90.9 %; it has tightened since).

Three rules follow, and they bind this ADR's implementation:

1. **Edge modes go into the per-scope manifest slices (Tier 2), never the cross-scope `MANIFEST.md` (Tier 1).** The cross-scope manifest is already 45.5 % of Tier 1 at 55,869 bytes. Planners read their own scope slice, so Tier 2 is where the routing data belongs anyway — this is the ADR-005 boundary working as designed, not a workaround.
2. **D3's resolution rule must be terse.** `orchestrator.md` is 29,173 bytes of Tier 1; every byte added is re-billed on every call of every run. The conductor's own line cap (250 target) is the *secondary* constraint here — the cache budget bites first.
3. **The D2 classification sweep is Tier-3-local per skill, but regenerating the cross-scope manifest invalidates Tier 1 for the whole run.** Since the sweep is deliberately incremental (many small changes), batch manifest regeneration rather than regenerating per softened edge.

## Adoption plan

1. Schema + normalizer + validator (WP-E1).
2. Coverage model and `gaps[]` (WP-E2) — **ships with WP-E1, never after it.** D1 alone widens the vacuity gap.
3. Dispatch-time resolution in the conductor (WP-E3).
4. Edge classification sweep, `require`-by-default (WP-E4).
5. Freshness fingerprints and promotion propagation (WP-E8).

**○ Promote ADR-014 to Accepted** when the contract is complete — `consumes:` modes, the D3 resolution table, `degraded_inputs[]`, the `verdict` × `coverage` model with its schema-enforced rule, and `gaps[]` closure actions are all authored and compose with ADR-008 (thresholds), ADR-010 (promotion, standalone) and ADR-011 (dispatch) — **and** the live-system check is named: a run whose plan omits a `prefer`-edge producer terminates in `pass-with-gaps` with a non-empty `gaps[]`, deferred to the first ADR-015 S-tier run.

*(Gate type: design-completeness, per [PROMOTION.md](PROMOTION.md). This ADR authors a contract for multi-target composition; the deferral of live verification is explicit and named above.)*

## References

- [Plan-size and runtime study, 2026-07-26](../studies/2026-07-26-plan-size-and-runtime-analysis.md) §4.2, §9 Q0/Q4
- Run `20260725-200734-specorigin-agent-context-views` — `plan.json` confidence signals, `summary.md`
- [`SkillFrontmatter.schema.yaml`](../../specorigin/schemas/SkillFrontmatter.schema.yaml), [`validate-consumes-dag.ts`](../../specorigin/scripts/validate-consumes-dag.ts), [`audit-read-set.ts`](../../specorigin/scripts/audit-read-set.ts)
- [Findings remediation plan](../design/2026-07-26-findings-remediation-plan.md) WP-R3 (the 11 undetectable block-severity fitness functions), WP-R8 (`promotes_to:` backfill)

## Amendment history

| Date | Change |
| --- | --- |
| 2026-07-26 | Authored. D8 records the author's decision to retain `standalone:` as a dependency-clarity declaration rather than supersede it. |
