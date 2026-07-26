# ADR-013: Delegation depth — chain-from-root semantics, cap 2, and where the number lives

- **Status:** Accepted
- **Date:** 2026-07-26
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-011](ADR-011-planning-as-skills.md) D3 (consultations are always isolated dispatches; the 1-hop cap); [ADR-009](ADR-009-skill-taxonomy.md) §3.2 (bounded recursion — a pattern may not invoke another pattern); [ADR-006](ADR-006-implementation-bridge.md) (`delegation: subagent` — the emit-skill → code-generator chain); [ADR-012](ADR-012-promptware-as-tech-profile-domain.md) D5 (the profile fragment the number currently lives in); [promptware execution plan §Follow-on](../design/2026-07-25-promptware-execution-plan.md)

## Context

The framework's first promptware run against its own codebase produced a hard fail (HF-001, run `20260725-200734-specorigin-agent-context-views`): **declared delegation cap 1, observed 2**, on two structurally unrelated chains.

- `orchestrator → primary planner → consultee` — 6 of 8 planning skills declare `consults:` and hold `agent` in `tools:`; `re/plan → sec/plan` runs in ordinary operation.
- `orchestrator → dev/emit-* → code generator` — the 8 `emit-*` skills declare `delegation: subagent`, and ADR-006 requires them to dispatch a downstream generator rather than write source themselves.

The finding is not a definitional artifact. Three things are true simultaneously:

1. **The cap has no defined unit.** Its value lives in exactly one place — `specorigin/profiles/tech/_fragments/agentic-multi-agent/profile.yaml` — and in no ADR. "One level of delegation" measured planner→peer is 1; measured from the conductor it is 2. Both existing designs were locally careful (consultation capped at 1 hop, code generation capped at 5 iterations) and neither was reasoning about a global budget, because none was written down. **A number without a unit can only be complied with by accident.**
2. **The principle's own rationale demands chain-from-root.** The fragment states the reason for the cap as *"unbounded delegation is how a fan-out becomes a runaway."* A per-hop cap composes into unbounded chains and therefore does not serve that rationale at all.
3. **Depth 3 is reachable.** A consultee retains `agent` in `tools:` and its own `consults:` block; nothing in the dispatch mechanism prevents `orchestrator → dev/plan → arch/plan → sec/plan`.

On (3), one correction to the finding as recorded: it states that no body carries a consultee protocol. The *mechanism* claim is right; the *prose* claim is overstated. `orchestrator.md` §Your-loop step 2 says "1-hop limit; consulted planners cannot consult further", and every planning skill body carries 1-hop language. Depth 3 is therefore **prose-forbidden but not mechanism-enforced** — an unenforced rule, not an undocumented gap. That distinction sets the severity and shapes the decision below.

### Why "there is only one agent" does not make this depth 1

The obvious objection, and it starts from a true premise: since ADR-011 repackaged planners as skills, `orchestrator` is the **only emitted agent definition** (`.claude/agents/orchestrator.md`; `.github/agents/orchestrator.agent.md`). If depth counted agent *definitions* in a chain, every chain would be depth 1 and the cap would be vacuous.

It is not vacuous, because packaging and dispatch are different things — the same distinction ADR-011 D1 drew when it moved planners into skills without changing the role split. Six planning skills (`re`, `arch`, `dev`, `qa`, `ux`, `pm`) declare `agent` in `tools:` and use it to consult peers, and ADR-011 D3 makes a consultation **always an isolated dispatch, never inline**. A dispatch through the `agent` tool creates a nested execution context whatever the packaging of the thing it runs.

So the reachable chains are:

| Primary planning dispatch (ADR-011 D4) | Chain | Nested contexts |
| --- | --- | --- |
| **inline** (light single-scope goal) | orchestrator → consultee | 1 |
| **isolated subagent** (state-rich planning) | orchestrator → primary → consultee | **2** |

Both modes are permitted, and the conductor chooses per invocation. **A cap that holds only when the conductor happens to pick inline is not a bound.** Depth must be measured against the worst permitted chain, not the typical one — which is what the topology's static "observed: 2" records, and why the single-agent-definition reading does not dissolve the finding.

## Decision

**Delegation depth is measured as the longest chain from the conductor (chain-from-root). The cap is 2. The value moves out of the composition fragment into the always-resolving agentic baseline, and onward consultation by a consultee is closed by grant narrowing at dispatch.**

### D1 — Semantics: nested dispatch contexts, counted from the conductor

Depth is **the number of nested execution contexts in the longest chain rooted at the conductor**, where a nested context is created by a dispatch through the `agent` tool.

Three consequences make the unit unambiguous, and each rules out a reading that would otherwise trivialise the cap:

- **Packaging is not counted.** A dispatched *skill* creates a context exactly as a dispatched *agent* would. Counting agent definitions would make every chain depth 1 (there is one definition), which bounds nothing.
- **Inline execution is not a level.** An inline planning dispatch runs in the conductor's own context and adds no depth. This is why the same goal can be depth 1 or depth 2 depending on ADR-011 D4's inline-vs-subagent choice — and why the cap is measured against the **worst permitted** chain rather than the typical one.
- **Per-hop counting is rejected.** Under it every chain is "1 hop" and the framework complies today. It makes the finding disappear without making anything safer: per-hop caps compose, so a per-hop cap of 1 bounds nothing about total chain length, which is the property the cap exists to bound.

### D2 — Value: 2, stated as reality rather than aspiration

The conductor dispatching a planner that consults is depth 2, and has been since ADR-011. The conductor dispatching an emit skill that dispatches a generator is depth 2, and has been since ADR-006. Capping at 1 would declare two long-standing, deliberately designed behaviours non-compliant; capping at 2 records what the architecture is.

**2 is a ceiling, not a target.** A third level requires an ADR amendment with the rationale `arch/agent-topology` step 3 demands, not a profile edit.

#### "Do we actually need to dispatch planning as a subagent?"

The natural follow-up, since if planning were always inline the consultation chain would be depth 1 and the cap could stay there. Three answers, in order:

1. **Sometimes, and by weight — not always.** ADR-011 D4 already settles this: **inline** for light single-scope goals, **isolated subagent** when planning is state-rich. Both are token wins in their own regime; forcing either is worse than choosing.
2. **The reason is context economy, not isolation.** An inline planner's reads — manifest slice, prior artifacts, scope config — land in the conductor's own context and are re-paid on **every subsequent turn of the run**. The framework's own context architecture identifies the conductor as the one surface whose growth compounds. A subagent pays one envelope and keeps those reads out of it. For state-rich planning that trade is clearly worth making; for a light goal it clearly is not.
3. **It would not rescue cap 1 anyway.** Even with planning forced inline, `orchestrator → dev/emit-* → code generator` still reaches depth 2, and *that* chain must not be flattened: running an emit skill inline would put generated source and its compile-fix loop into the conductor's context, which is precisely what ADR-006's subagent delegation exists to prevent.

So the cap cannot return to 1 by changing planner dispatch. It returns to 1 only through brokering (D5), where the conductor dispatches the consultee and the generator itself — which is why D5 is deferred rather than dropped.

### D3 — Placement: the baseline fragment, not the composition fragment

The value moves from `tech/_fragments/agentic-multi-agent` to `tech/_fragments/agentic-tool-use`.

The multi-agent fragment resolves only when `agent_composition: multi`. For a target declaring `single` or `none`, the cap had **no value at all** and `arch/agent-topology`'s hard-fail check silently degraded to the skill body's prose default — a safety property that evaporates depending on an unrelated aspect. The baseline fragment resolves for every `agent_runtime` value, which is the correct scope: a single-agent system still delegates (emit → generator), so it still needs a bound.

### D4 — Closing depth 3: grant narrowing at dispatch

A consultation dispatch is made **without** the `agent` tool. A consultee that cannot dispatch cannot consult onward, so depth 3 becomes unreachable rather than merely forbidden.

**Stated honestly: this is a mitigating control, not a structural one** — in the vocabulary `sec/agentic-threat-model` uses. Until the runtime enforces per-dispatch grant narrowing, it is the conductor honouring an instruction, and an instruction is advice a model may decline. It is a genuine improvement over the current state (where the rule is stated but the grant is unchanged) and it is not the end state. The structural fix is D5.

### D5 — The structural fix is deferred, not rejected

**Brokering** — the conductor dispatches the consultee itself given the primary's stated trigger and returns the verdict; likewise it dispatches the code generator given the brief the emit skill produced — restores depth 1 on both chains and makes the bound structural rather than instructed.

The pattern is already proven in this repo and justified in the conductor's own words: scope-planners do not consult `integration/plan` directly; the orchestrator picks up `metadata.bridge_artifacts_produced[]` and hands them over, *"to preserve the 1-hop planner-planner consultation cap"* (`orchestrator.md` §Integration-dispatch). Brokering the two violating chains applies the same move. It would additionally dissolve the defect where a code generator inherits grants from a caller that is itself forbidden to write source.

It is deferred because it refactors the conductor's loop, ADR-011 D3's dispatch path, and the emit dispatch model at once — landing that on top of an unfinished promptware wave and an unfired end-to-end gate would make any regression unattributable. Tracked as its own issue; when it lands, D4's mitigating control is replaced, D1's semantics hold unchanged, and D2's cap can return to 1.

### D6 — Safety properties live in ADRs; profiles carry their values

The root cause was placement as much as arithmetic. A cap whose only home is a tech fragment is invisible to every target that does not compose that fragment, and to every reader who does not read profiles. **The rule and its unit belong here; the fragment carries the number.** Any future bound of the same kind (fan-out width, retry, recursion) follows the same split.

## Design constraints

1. **Depth is measured from the conductor, always.** A skill or planner reasoning about "my own delegation" is measuring the wrong thing; it must reason about its position in the chain.
2. **Measure the worst permitted chain, not the observed one.** Because inline dispatch adds no level, the same goal can run at depth 1 or 2 depending on a per-invocation choice. Compliance is assessed against what the declared dispatch modes permit; a bound that holds only on the cheap path is not a bound.
3. **The cap is a ceiling that binds `arch/agent-topology`'s hard fail.** That check stays a hard fail (ADR-012 wave-1 doctrine): a depth violation is not downgradeable to an open item.
4. **`max_iterations` is not delegation depth.** A subagent fix loop (ADR-006, ≤ 20) is repetition at one level, not a new level. Conflating them would make every emit skill appear to violate the cap by a factor of five.
5. **A consultation dispatch never carries `agent`.** Stated in the conductor and pinned by a doctrine test until the runtime can enforce it.
6. **Raising the cap requires an amendment here, never a profile edit.** A project may lower it; only this ADR may raise it.

## Implementation notes

- `tech/_fragments/agentic-tool-use`: `arch.agent-topology.max_delegation_depth: 2` + the chain-from-root definition; `agentic-multi-agent` keeps composition-specific defaults and drops the value.
- `P-MULTI-002`'s statement and rationale updated to name the unit.
- `orchestrator.md`: consultation dispatches are grant-narrowed (no `agent`).
- Doctrine test: the cap resolves for every `agent_runtime` value including `generic`; the conductor carries the grant-narrowing sentence; no planning skill claims onward consultation.

## Alternatives considered

### A. Per-hop semantics (declare current design compliant)

Cheapest — nothing changes. **Rejected**: per-hop caps compose into unbounded chains, so the cap would no longer serve the rationale that justifies it. It resolves the finding on paper and leaves the system exactly as it was.

### B. Keep cap 1 and make the framework comply now

Requires brokering (D5) immediately. **Rejected for now, not on merit** — it is the right end state; it is a conductor-loop refactor landing during an unfinished wave, and sequencing it after the end-to-end gate keeps regressions attributable.

### C. Count agent definitions rather than dispatch contexts

Since ADR-011 there is exactly one emitted agent (`orchestrator`), so under this reading every chain is depth 1 and the framework complies trivially. **Rejected**: it makes the cap unfalsifiable. A bound that no possible architecture can violate is not a safety property, and it would leave `orchestrator → primary → consultee` — two nested contexts, each with its own grants — indistinguishable from a single inline call. Packaging changed in ADR-011; nesting did not.

### D. Cap 3, admitting the reachable depth

Records what is *possible* rather than what is *designed*. **Rejected**: depth 3 arises only from an unenforced grant, not from any deliberate design. Capping at the accident ratifies it.

## Consequences

### Positive

- The cap has a stated unit, so compliance becomes deliberate rather than accidental.
- The value resolves for every promptware target, not only multi-agent ones — the safety property no longer evaporates on an unrelated aspect.
- Depth 3 becomes unreachable in the intended dispatch path instead of merely forbidden in prose.
- The end state (brokering) is recorded with its rationale and its proven in-repo precedent, so deferring it is a schedule decision rather than a loss of intent.
- `arch/agent-topology`'s hard fail becomes checkable against a defined property — the first promptware skill to have found a real defect now has a definition to check against.

### Negative / risks

- **Cap 2 is the honest number today, and it is one more than the framework claims elsewhere.** Readers who know the "1-hop" phrasing will read 2 as a relaxation. Mitigated by D1 naming the unit and D5 recording the path back to 1.
- **D4 is mitigating, not structural.** An instructed grant narrowing can be declined by the component it constrains. Recorded as such rather than presented as enforcement.
- **Deferring D5 leaves the code-generator grant defect open** — a generator still inherits from a caller forbidden to write source. Tracked with the brokering issue, not silently carried.
- **A doctrine test on prose wording is brittle.** It pins the sentence, not the behaviour; it will need replacing when D5 lands, which is the correct time for it to fail.

## Adoption plan

1. **Phase 1 (this ADR).** Semantics, value, placement, D4's grant narrowing, doctrine tests. Cap becomes checkable; `arch/agent-topology` re-run should report compliance at depth 2.
2. **Phase 2 (brokering, separate issue).** Conductor brokers consultations and code generation; D4's mitigating control is replaced by a structural one; cap returns to 1 by amendment.

**✓ Promoted to Accepted 2026-07-26.** The gate was: **every part of the contract is authored and composes** — semantics, value, placement in the always-resolving fragment, the grant-narrowing instruction, and the doctrine tests — **with the structural enforcement path explicitly identified and deferred** (D5, Phase 2). Gate type: **design-completeness**, per [PROMOTION.md](PROMOTION.md) — this ADR authors a contract for multi-target composition, and its live-system verification is deferred with the path named, which that gate type permits.

## References

- HF-001, `arch/agent-topology/topology.json`, run `20260725-200734-specorigin-agent-context-views` — the finding this ADR resolves, produced by the framework analysing itself.
- `orchestrator.md` §Your-loop step 2 (1-hop statement) and §Integration-dispatch (the brokering precedent D5 generalises).
- ADR-011 D3 (consultation isolation), ADR-006 (`delegation: subagent`), ADR-009 §3.2 (bounded recursion).

## Amendment history

- **2026-07-26** — Initial draft. Raised from HF-001, the first hard fail produced by SpecOrigin's promptware skills running against SpecOrigin itself.
- **2026-07-26 (Accepted)** — Design-completeness gate fired. Every part of the contract is authored and composing: semantics with a stated unit (D1), value and its rationale (D2), placement in the always-resolving baseline so the bound survives any composition (D3), the grant-narrowing instruction (D4), and `tests/delegation-depth-cap.test.ts` pinning all of it across four runtime × composition combinations. The structural enforcement path is identified and deferred with its in-repo precedent named (D5), tracked as issue #31 — which is what PROMOTION.md's design-completeness gate permits, and the reason the gate type fits: the claim this ADR makes is about a contract, not about a measurement.
