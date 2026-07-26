# ADR-016: Scheduled verification checkpoints — the four-phase capability template

- **Status:** Draft
- **Date:** 2026-07-26
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-014](ADR-014-dependency-modes-and-coverage.md) D6 (coverage — where a substituted verification lands) · [ADR-015](ADR-015-planning-effort.md) D7 (staged approval at phase boundaries) · [ADR-008](ADR-008-pm-governance-envelope.md) (`hitl_pause_points[]` — the existing HITL mechanism this generalizes) · [ADR-011](ADR-011-planning-as-skills.md) D3 (isolated dispatch — *"inline consultation is the plan judging itself"*) · [plan-size study](../studies/2026-07-26-plan-size-and-runtime-analysis.md) §3.1, §4.3

## Context

[`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §FIRE & JUDGE states that execution is non-interactive (Human-on-the-Loop), that deferred clarifications are recorded as blocked actions rather than surfaced, and that failures trigger replanning rather than questions.

Run `20260725-200734-specorigin-agent-context-views` violated all three. It needed a mid-run dependency amendment — `plan.json` carries `revision: 3`, annotated *"Rev 3 (mid-run, user-approved)"* — and the only available move was to block on a question. **That block consumed 9.68 hours: 70 % of the run's 13.76-hour span.** Actual compute was ~4.1 hours.

The doctrine did not prevent the interruption. It guaranteed that when one became necessary it would arrive at an unpredictable moment, alone, unbatched, with the entire run halted behind it. A doctrine whose only permitted responses to *"the human must decide something"* are **silently skip** or **halt indefinitely** will produce one or the other, and both are bad outcomes.

A second, quieter problem sits alongside it: plan length has no structure. A planner emits an unbounded set of actions, and neither the operator reading the plan nor the planner emitting it has a shape to reason about. [ADR-015](ADR-015-planning-effort.md) bounds the *count*; nothing bounds the *form*.

## Decision

**Every capability is planned as four phases — prepare, execute, validate, verify — where `verify` is a scheduled human checkpoint that batches all questions accumulated since the previous one, and may be switched to AI substitution at a recorded cost to coverage.**

### D1 — The four-phase template

| Phase | Contains |
| --- | --- |
| **prepare** | inputs assembled, triage, scoping |
| **execute** | the capability's substantive work |
| **validate** | machine checks over what execute produced |
| **verify** | human confirmation of what remains open |

Illustrative, `re/` requirements extraction at effort `S`:

| Phase | Action |
| --- | --- |
| prepare | `re/intake-triage` |
| execute | `re/extract-requirements` |
| validate | `re/validate-requirements` |
| verify | operator resolves the open questions |

The template is a **bounded slot structure**, not merely a comprehension aid: it converts plan length from a free variable into a structured one (~4 slots per capability), which is a direct structural answer to the "no incentive rewards a shorter plan" problem ADR-015 §Context describes.

### D2 — The template nests at two levels

- **Per-capability** PEVV, as above.
- **Per-scope** PEVV, where the scope's `governance-check` is the scope-level *validate* and the existing JUDGE act is the scope-level *verify*.

Without this distinction `re/governance-check` and `arch/governance-check` have no natural home and will be duplicated once per capability — which would inflate plans in the name of a mechanism introduced to bound them.

### D3 — `verify` is a batching point, and this replaces the mid-run block

All questions accumulated during `execute` and `validate` surface **together** at the phase boundary. Nothing surfaces between boundaries.

This converts the observed 9.68-hour unscheduled block into one predictable checkpoint answerable in minutes, and it resolves the doctrinal conflict rather than papering over it: FIRE remains non-interactive *between* checkpoints, while the checkpoints themselves are scheduled, announced at PLAN time, and part of the approved plan. The operator knows before approving where they will be asked.

`hitl_pause_points[]` in ADR-008's governance envelope already expresses "pause here"; D3 generalizes it from a PM-authored overlay to the default structure of every capability, with the envelope continuing to overlay additional pause points on top.

### D4 — `verify` may be AI-substituted, at a recorded cost

An unattended run may switch `verify` from human to best-effort AI estimation. This is the automation dial, and it carries two mandatory conditions:

1. **`verification_mode: human | ai-substituted` is recorded per checkpoint into `run.lock.json`**, and `ai-substituted` forces `coverage: partial` — identical treatment to ADR-014's unsatisfied soft edge. One rule, two sources of gaps.
2. **The substituting agent MUST be an isolated dispatch, and MUST NOT be the agent that produced the artifact under verification.** ADR-011 D3 already mandates isolation for consultations on the grounds that *"inline consultation is the plan judging itself"*; a model answering its own deferred questions is the same failure with a different label.

**No new gate class is introduced.** [`artifact-gates.yaml`](../../specorigin/configs/sec/artifact-gates.yaml) gates *artifacts* by path pattern, whereas verification mode is a property of a *checkpoint* — forcing it into a path-pattern rule table would be a category error. It would also place the honesty mechanism inside the exact machinery the run found passing vacuously.

### D5 — Vocabulary

Four concepts, partly already claimed in the repository; pinned to prevent overload:

| Term | Meaning | Audience |
| --- | --- | --- |
| **phase** | one of the four PEVV stages | user-facing |
| **plan** | the approved action list (`plan.json`) | user-facing; already in use |
| **DAG** | the internal dependency graph | engineering only, never in the UI |
| **workflow** | a *frozen, replayable* plan | already means this in [`spor:list`](../../specorigin/commands/list.md) and `specorigin/workflows/` |

"Pipeline" is avoided: it implies linear, and the structure is not.

## Implementation notes

- The amendment to `orchestrator.md` §FIRE & JUDGE is a narrowing, not a reversal: mid-run prompts remain forbidden *between* checkpoints. The existing bullet on deferred clarifications stays; what changes is that a deferred clarification now has a scheduled place to be answered instead of only a place to be skipped.
- Phase membership is a property of the action, not a new artifact: `PlannerOutput.actions[]` gains an optional `phase` field. Plans without it render as today.
- `run.lock.json` gains `verification_mode` per checkpoint. `compute-run-lock.ts` already enumerates artifacts; checkpoints join the same chain.
- The orchestrator's line cap (250 target / 400 hard) is under pressure from this ADR and ADR-014 D3 together. If it is breached, the fix per its own doctrine is to move responsibility into a skill — not to raise the cap.
- **The cap is the secondary constraint; the [ADR-005](ADR-005-prompt-cache-strategy.md) Tier-1 cache budget is the primary one.** `orchestrator.md` is 29,173 bytes of a run-stable prefix measured at 122,820 / 131,072 (93.7 %, 8,252 bytes headroom) on 2026-07-26. D3's batching rule and the amended §FIRE & JUDGE text are re-billed on **every model call of every run**, so both must be written tersely. Prefer amending existing sentences over adding new ones.
- `verification_mode` is per-checkpoint runtime state in `run.lock.json`, not prompt content — it costs nothing cached.

## Alternatives considered

**A. Keep the strict non-interactive contract and require replanning for every human decision.** This is today's doctrine, and the run demonstrates it does not hold: the amendment was genuinely necessary and replanning would have discarded ~2 hours of completed work to change one dependency list.

**B. Allow mid-run prompts anywhere.** Rejected: it is the observed failure. Unbatched questions at unpredictable moments are what turned 4.1 hours of compute into a 13.76-hour span.

**C. A new gate class in `artifact-gates.yaml` for AI-substituted verification.** Rejected per D4 — category error, and it puts the honesty mechanism inside the known-vacuous machinery.

**D. PEVV as documentation only, with no effect on planning.** Rejected: the template's value is that it bounds plan shape. A naming convention that does not constrain emission is one more prose rule with no mechanism — the failure mode this whole body of work exists to close.

## Consequences

### Positive

- The run's single largest wall-clock cost — 70 % of the span — is addressed directly, and at its cause rather than its symptom.
- Plan shape becomes legible to the operator: four named phases per capability rather than an ordered list of N opaque actions.
- Automation and honesty stop competing: an unattended run is possible, and its coverage tells the truth about having been unattended.
- ADR-008's `hitl_pause_points[]` gains a default structure to overlay onto, instead of being the only place HITL exists.

### Negative / risks

- **A doctrine amendment is a real cost.** §FIRE & JUDGE is cited by other ADRs and by every planner body; narrowing it means auditing those citations rather than editing one file.
- **PEVV may not fit every capability.** Some skills are single-shot with nothing to prepare and nothing to verify. The template must permit empty phases, or it will manufacture actions to fill slots — precisely inverting its purpose. This risk is real and the mitigation (empty phases are legal and common) must be stated in the planner bodies, not assumed.
- **AI substitution will be over-used** once available, because it is the path that never blocks. D4's coverage consequence is the only counterweight, and it works only if operators read coverage.
- **Two-level nesting is a comprehension cost** on a framework that already asks a lot of its readers.

## Adoption plan

1. `phase` field in `PlannerOutput.actions[]`; planner bodies emit it (WP-E7).
2. Checkpoint batching in the conductor; §FIRE & JUDGE amended (WP-E7).
3. `verification_mode` in `RunLock`; the ADR-014 D6 coverage link (WP-E7).
4. Isolated-dispatch enforcement for the substituting agent, reusing the ADR-011 D3 mechanism (WP-E7).
5. Vocabulary pinned in `docs/methodology/` and the command surface (WP-E7).

**○ Promote ADR-016 to Accepted** when the four-phase contract is complete — phase field, batching rule, the amended §FIRE & JUDGE text, `verification_mode` with its coverage consequence, and the substituting-agent isolation rule all authored and composing with ADR-008 (pause points), ADR-011 (isolation) and ADR-014 (coverage) — **and** the live-system check is named: a full run completes with **zero** mid-run prompts outside a declared checkpoint, deferred to the first run under ADR-015.

*(Gate type: design-completeness, per [PROMOTION.md](PROMOTION.md). This ADR authors a cross-scope protocol; the deferral of live verification is explicit and named above.)*

## References

- [Plan-size and runtime study, 2026-07-26](../studies/2026-07-26-plan-size-and-runtime-analysis.md) §3.1, §4.3, §5, §9 Q2
- Run `20260725-200734-specorigin-agent-context-views` — `plan.json` `revision: 3`, transcript timing
- [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §FIRE & JUDGE, §Inline gates

## Amendment history

| Date | Change |
| --- | --- |
| 2026-07-26 | Authored. |
