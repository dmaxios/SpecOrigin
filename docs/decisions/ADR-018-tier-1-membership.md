# ADR-018: Tier-1 membership — slice profiles per skill, and make the declared set testable

- **Status:** Draft
- **Date:** 2026-07-27
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Revises:** [ADR-005](ADR-005-prompt-cache-strategy.md) §Decision — **the profile lines only.** The three-tier structure, invalidation doctrine, cache-key construction, and the manifest line are unchanged; the manifest is a *conformance* matter, not a revision (D1).
- **Related:** [ADR-004](ADR-004-profiles.md) (profile composition — the `principles` / `defaults` shape this exploits) · [ADR-011](ADR-011-planning-as-skills.md) (planners select work skills, not the orchestrator) · [ADR-017](ADR-017-skill-admission-rule.md) (whose urgency this ADR removes) · [skill-catalog consolidation study](../studies/2026-07-27-skill-catalog-consolidation.md) §1, open item 3

## Context

[ADR-005](ADR-005-prompt-cache-strategy.md) established a three-tier prompt-cache strategy and assigned content to tiers. The structure was right, and this ADR does not reopen it. **Tier 1 has nonetheless grown to 93.9 % of its CI budget** — and the two causes are different in kind, which is the whole point of this ADR.

Measured by [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) at HEAD:

```text
total  = 123,137 bytes (~30,784 tokens, 93.9 % of budget)
budget = 131,072 bytes (~32,768 tokens)
  56,186 B (45.6 %)  specorigin/skills/MANIFEST.md
  29,173 B (23.7 %)  specorigin/orchestrator/orchestrator.md
  30,226 B (24.5 %)  the four effective profile JSONs
```

### The manifest is drift, not a decision

ADR-005's tier diagram declares, verbatim:

```text
│ • cross-scope MANIFEST.md (planners + scope summary lines)      │
```

**Planners plus a summary line per scope.** The file that is actually loaded is a **157-row per-skill catalog** at 56,186 B. ADR-005 never sanctioned that; the file drifted away from its own specification and no mechanism noticed, because [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) asserts Tier 1's **size** and says nothing about its **membership**.

Restoring the manifest to its declared shape (~5,750 B) therefore **implements ADR-005 rather than changing it**, and needs no ADR at all. It is tracked as the *Tier-1 compaction and membership conformance* work item, whose supporting analysis this ADR adopts:

- All eight planners read their own per-scope slice and say so; the cross-scope index has exactly one consumer, [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Your-loop step 1, whose claim to *"identify … work skills"* exceeds what it uses ([ADR-011](ADR-011-planning-as-skills.md) gives work-skill selection to planners).
- Runtime skill-name validation is unnecessary: [`validate-consumes-dag.ts`](../../specorigin/scripts/validate-consumes-dag.ts) already resolves every `consumes:` reference to an existing producer at build time.

### The profiles are a genuine membership change

ADR-005 lists the full `industry / tech / delivery-profile-effective.json` in Tier 1 **by name**. Slicing them is not conformance — it changes the declared set, and that is what this ADR decides.

The case is that the profile payload is **skill-addressed by construction, and the framework already knows it**. [`read-profile-section.ts`](../../specorigin/scripts/read-profile-section.ts) exists solely to hand a skill its own `defaults.<scope>.<skill>` slice, its header citing *"caps per-skill profile-load tokens to the slice the skill actually uses."* The framework therefore **already decided** profiles should be sliced per skill — and then kept the whole merged profile resident anyway. **It pays for the same content twice.**

Measured decomposition of the 30,226 B profile payload:

| Key | Bytes | Share | Addressed by |
| --- | --- | --- | --- |
| `principles` | 16,775 | **60.1 %** | `binds_to[]` — an explicit skill list on each entry |
| `defaults` | 5,690 | **20.4 %** | `defaults.<scope>.<skill>` |
| `references` + `__resolution_chain` | 2,199 | 7.9 % | nothing — not model-facing |
| genuinely global remainder | ~5,562 | 11.6 % | every call |

The decisive measurement: **36 of 37 principles carry a populated `binds_to[]`**, binding **40 distinct skills** between them. So **131 of 171 skills receive zero principles and pay for all 16,775 bytes on every model call.** The median per-skill principle slice is **562 bytes — 3.5 %** of the payload.

```yaml
id: P-ATU-001
statement: Every tool the agent can call declares typed inputs, typed outputs, and a side-effect class…
binds_to: [arch.interface-contract, arch.tool-authority-matrix, dev.emit-harness-config]
severity: must
```

Nothing in the catalog reads `principles` globally — no planner, no `governance-check`. No consumer's correctness depends on the whole set being resident.

## Decision

**Split Tier-1 remediation by kind: content that drifted from ADR-005's declared set is restored by conformance work, not by an ADR; the profile payload — which ADR-005 genuinely declares in full — is sliced per skill and decided here. A membership conformance test makes the declared set enforceable, closing the gap that let the drift accumulate unseen.**

### D1 — Two classes of Tier-1 defect, two remedies

| Defect | Example | Remedy | Vehicle |
| --- | --- | --- | --- |
| **Drift** — content diverged from ADR-005's declared set | 157-row manifest vs *"planners + scope summary lines"* | Restore the declared shape | Conformance work item — **no ADR** |
| **Genuine change** — the declared set itself is wrong | Full profile JSONs, declared by name | Revise the declaration | **This ADR**, D2–D4 |

Stated as a rule because the distinction is the durable lesson: **before writing an ADR to change Tier-1 membership, check whether the content conforms to the membership already declared.** Half of the 93.9 % was never decided by anyone.

### D2 — The profile payload splits three ways

1. **`defaults` → Tier 3.** [`read-profile-section.ts`](../../specorigin/scripts/read-profile-section.ts) already does this; the change is that the merged profile stops *also* being resident.
2. **`references` + `__resolution_chain` → off the model surface.** Citations and resolution provenance are audit content, belonging in the resolution summary and `run.lock.json` where an auditor looks. No dispatch decision reads them.
3. **`principles` → Tier 3 via D3**, except the global fallback.

The genuinely global remainder — `delivery_style`, `team_size`, `regulatory_context`, `precedence`, `title` / `description`, `applies_to` — stays in Tier 1. It is not skill-addressable and shapes every dispatch.

### D3 — Principle resolution binds on `binds_to[]`; empty means global

At dispatch for skill `<scope>/<name>`, the resolved principle set is:

```text
{ p ∈ principles : "<scope>.<name>" ∈ p.binds_to }  ∪  { p ∈ principles : p.binds_to == [] }
```

**An empty `binds_to[]` means global, not orphaned.** Exactly one principle is in that state today — `P-SOLO-007` (`severity: should`, integration defaults), 349 B — and it stays in Tier 1. This is the load-bearing safety property: a principle author who omits `binds_to` gets **wider** application, never silent omission. Dropping a `severity: must` principle because a field was unset is the one failure mode this ADR must not have.

Corollary, enforced by the validator: a `binds_to[]` entry naming a skill that does not exist is an **error**, not a warning. A typo'd binding is silent omission by another route.

### D4 — One new mechanism: `resolve-skill-context.ts`

Extends the existing section reader rather than replacing it. Given `(run-context-dir, skill-id)` it returns the skill's Tier-3 profile context: its `defaults` slice (existing behaviour) plus its principle set per D3. The orchestrator threads the result into the Tier-3 block at dispatch, alongside the `SKILL.md` body.

Cost is per-skill and cold-once-per-run: median 562 B of principles plus a `defaults` slice, against 23,491 B removed from a prefix re-read on every call.

### D5 — A membership conformance test

`validate-tier1-budget.ts` asserts Tier 1's **size**. Nothing asserts its **membership** — which is why a 157-row catalog sat in a slot declared for *"planners + scope summary lines"* without failing anything.

A conformance test asserts that Tier-1 content matches ADR-005's declared set as amended by D2: it **fails when a content class absent from the declared list is added**, and when a declared class is present in a shape the declaration does not admit.

This is the durable half of this ADR. D2–D4 remove ~23 KB once; **D5 is what stops the next 50 KB accumulating unseen.** Sizing gates and membership gates catch different failures, and the framework had only the former.

### D6 — This ADR lands before ADR-005's Phase-1 measurement

ADR-005 is **Draft**, gated on Phase-1 measurement verifying ≥ 30 % token savings. **That gate must not fire against a prefix we are about to halve** — it would validate a configuration that no longer exists and produce a headline number nobody can reproduce. Both the conformance work and this ADR land first; ADR-005's gate then measures the corrected assignment.

This also removes a confound in ADR-005's own risk list: a Tier 1 at 93.9 % makes the 5-minute-TTL cold-read penalty ~2.5× more expensive than it needs to be, depressing measured savings for a reason unrelated to the architecture's merits.

### Measured effect

| Step | Tier 1 | % of budget |
| --- | --- | --- |
| Today | 123,137 B | **93.9 %** |
| + manifest conformance (−50,436 B) — *not this ADR* | 72,701 B | **55.5 %** |
| + profile slicing, D2–D4 (−23,491 B) | **49,210 B** | **37.5 %** |

Headroom 7,935 B → 81,862 B. **Neither step alone reaches the design envelope; the profile work is what takes 55 % to 37 %, and the conformance work is what makes the profile work worth doing rather than marginal.**

## Design constraints

1. **The three-tier structure is not reopened.** ADR-005's tier semantics, breakpoint placement, cache-key construction, and invalidation table stand. Only the profile lines change, and the invalidation table gains rows for the moved content.
2. **Conformance before revision.** D1's rule. An ADR that changes a declared set before checking conformance to it risks ratifying drift as design.
3. **Wider-on-omission, never narrower.** D3's empty-`binds_to` fallback and the hard error on unresolvable bindings. Any future slice mechanism inherits this: an unset selector grants the global set.
4. **Discovery surfaces are not deleted, only de-prefixed.** The cross-scope manifest, `references`, and `__resolution_chain` continue to exist and stay generated. This ADR changes *what is resident in a model's context*, never *what the repo records*.
5. **No skill loses information it reads today.** A skill bound by a principle still receives it. A skill receiving one today only because the whole profile is resident, but named in no `binds_to[]`, was receiving it incidentally rather than by design; if that proves load-bearing, the fix is to populate `binds_to[]`, not to restore the bulk.

## Implementation notes

- **`resolve-project-profiles.ts`** — emit the Tier-1 global remainder and the Tier-3 sliceable content as separate `_context/` artifacts; update `cache_boundaries.tier_1.files[]`. The existing hash mechanism is unchanged in kind.
- **`resolve-skill-context.ts`** (new, D4) — wraps `readProfileSection`, adds `binds_to[]` resolution.
- **Conformance test** (D5) — asserts Tier-1 membership against the declared set. Pairs with, and does not replace, `validate-tier1-budget.ts`.
- **`validate-tier1-budget.ts`** — survives unchanged and reports ~37.5 %. Re-tune `BUDGET_BYTES` afterwards: a gate with 2.7× headroom stops being a gate, which is how this situation went unnoticed until 93.9 %.
- **Validator** — D3's unresolvable-binding error.
- **Not in this ADR:** the manifest compaction, the `orchestrator.md` step-1 rewrite, and the pipe-padding collapse in `build-manifest.ts`. Those are the conformance work item (D1).

## Alternatives considered

### A. One ADR covering the manifest as well

The first draft of this ADR decided the manifest's removal from Tier 1 alongside the profiles. **Rejected — and the rejection is the point of D1.** ADR-005 already declares the manifest's Tier-1 content as *"planners + scope summary lines"*; the 157-row catalog is drift from that declaration, not an expression of it. An ADR that "decides" to shrink it would spend an architectural decision re-making a decision already on the record, and would tacitly ratify the drift as though it had been designed. Conformance work ships faster, needs no review of a settled question, and leaves ADR-005's membership line intact.

### B. Remove the manifest from Tier 1 entirely rather than restore it to ~5,750 B

The earlier draft argued the orchestrator's own *Picking the primary planner* table already duplicates the planner list, making even the compacted manifest redundant, and that ADR-011 gives work-skill selection to planners. The analysis holds. **Rejected anyway on trade:** the residual is 5,750 B — 4.4 % of budget — and recovering it converts an unarguable conformance fix into an architectural argument about what the orchestrator needs. Ship the uncontested 96 % of the manifest saving now; the last 4.4 % can be its own decision if it ever matters.

### C. Amend ADR-005 rather than author a new ADR

ADR-005 is **Draft** with an unfired gate, so — unlike [ADR-017](ADR-017-skill-admission-rule.md)'s case against amending the **Accepted** ADR-009 — amendment carries no status dishonesty. The same test was applied and comes out differently; the reason to still split is **content, not status**. This ADR introduces new mechanisms (D3's `binds_to` resolution, D4's resolver, D5's conformance test) rather than reassigning existing content between existing tiers. ADR-005 gets an amendment-history pointer instead.

### D. Raise the Tier-1 budget

`BUDGET_BYTES` is a chosen constant; raise it. **Rejected** — the budget is the only instrument that noticed anything was wrong. Raising it on contact converts a working control into a ratchet, and the cost is real: every byte of Tier 1 is re-read on every call of every run.

### E. Slice `principles` by scope rather than by skill

Coarser and simpler: every `arch/*` skill gets the `arch` principles. **Rejected** — `binds_to[]` is already populated at **skill** granularity on 36 of 37 entries, so scope-slicing discards resolution the data already carries. Measured, it is also far worse: `arch.agent-topology` alone is bound by 8 principles while most `arch/*` skills are bound by none.

## Consequences

### Positive

- **Tier 1 returns toward its design envelope** — 49,210 B combined, with 81,862 B of headroom restored.
- **Every model call in every run gets cheaper**, permanently and proportionally: ~74 KB removed from a prefix re-read 20–50× per run.
- **The double payment ends.** `read-profile-section.ts` stops being an optimisation applied on top of the unoptimised whole.
- **Membership becomes enforceable (D5).** The class of defect that produced half the overrun — content drifting into a declared slot with nothing checking — is closed rather than merely cleaned up once.
- **ADR-005's Phase-1 gate measures the real architecture** (D6).
- **The 5-minute-TTL penalty shrinks ~2.5×**, being proportional to Tier-1 size.

### Negative / risks

- **`binds_to[]` becomes load-bearing.** Currently authored as documentation; afterwards a dispatch-affecting index. Mitigated by D3's wider-on-omission default and the hard error on unresolvable bindings — but honestly, a profile author's field now changes what a model sees.
- **One more resolution step at dispatch**, and one more script to keep correct. Defects surface as a skill missing guidance it should have had — quieter than a crash. D3's error case covers typos, not a `binds_to` that is plausible but wrong.
- **Incidental-receipt regression.** Per D-constraint 5, a skill relying on a principle it is not bound by silently stops receiving it. This is a correctness-relevant behaviour change; the first run after landing should be diffed against a pre-change run for exactly this.
- **D5 can ossify.** A conformance test pinned to a declared set makes legitimate future membership changes require an ADR *and* a test edit. That is the intended friction, but it is friction.
- **ADR-017's urgency is removed by design** — see below. If consolidation is deprioritised as a result and the 13 gate/handler clones persist, the 2026-05-13 assessment §4 bypass surface persists with them. **A governance risk this ADR creates and does not close.**

### Consequence for ADR-017 — stated, not buried

[ADR-017](ADR-017-skill-admission-rule.md)'s §Context originally led with Tier-1 pressure: 93.9 % of budget, ~25 skills to CI failure. **The combined work here dissolves that argument** — after the manifest is compacted to *"planners + scope summary lines"*, per-skill rows leave the prefix entirely and catalog size stops having a per-run token cost.

ADR-017's other arguments are untouched, and they are the durable ones: 13 near-identical gate skills are governance-bypass surfaces (a property of duplication, not of tiering); 22 renderers implement one algorithm across two competing skeletons; `kind: pattern` carries an admission test with zero inhabitants while `kind: capability` has 171 and none.

**ADR-017 stays; its priority drops and its argument re-leads on security and admission asymmetry.** The consolidation study's §6 sequencing — ordered by Tier-1 percentage recovered — is superseded for its first two steps, both of which optimise a file that is no longer prefix.

## Adoption plan

1. **Phase 0 (this ADR).** Land as Draft. No behaviour change. Records the measurements, the conformance/revision split, and the assumption that broke.
2. **Phase 1 (conformance — *not this ADR*).** The Tier-1 compaction work item: manifest to its declared shape, `orchestrator.md` step 1 amended to claim only what it uses, pipe padding collapsed. Tier 1 → ~55 %.
3. **Phase 2 (profiles).** `resolve-skill-context.ts` + resolver split + validator error. Tier 1 → ~37.5 %. Run the incidental-receipt diff of §Consequences.
4. **Phase 3 (durability).** The D5 conformance test, covering the post-Phase-2 declared set; re-tune `BUDGET_BYTES` so the gate remains a gate.

**○ Promote ADR-018 to Accepted** when a full run executes with the revised profile assignment and the D5 conformance test passes over it, with no skill missing profile context it received pre-change. *(Gate type: adoption-confirmation — a tier-assignment-and-tooling choice whose test is that a real run consumes it without loss. Empirical measurement is deliberately **not** used: the ≥ 30 % savings claim belongs to ADR-005's gate, which D6 sequences after this one; two ADRs must not gate on the same measurement.)*

## References

- [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) (the 93.9 % measurement; size-only, the gap D5 closes), [`resolve-project-profiles.ts`](../../specorigin/scripts/resolve-project-profiles.ts), [`read-profile-section.ts`](../../specorigin/scripts/read-profile-section.ts) (the existing half of D2), [`validate-consumes-dag.ts`](../../specorigin/scripts/validate-consumes-dag.ts) (build-time reference validation — why no runtime name check is needed), [`build-manifest.ts`](../../specorigin/scripts/build-manifest.ts)
- [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Your-loop step 1 (the sole cross-scope-manifest consumer), §Picking-the-primary-planner
- [ADR-005](ADR-005-prompt-cache-strategy.md) §Decision (tier diagram — the *"planners + scope summary lines"* declaration D1 turns on; the profile lines D2 revises), §Adoption-plan step 5 (the Phase-1 gate D6 sequences)
- [ADR-004](ADR-004-profiles.md) (profile composition), [ADR-011](ADR-011-planning-as-skills.md) (planners select work skills), [ADR-003](ADR-003-scripting-language.md) (conformance checks as scripts)
- [Skill-catalog consolidation study, 2026-07-27](../studies/2026-07-27-skill-catalog-consolidation.md) §1.2–1.3, open item 3 (this ADR resolves it)

## Amendment history

- **2026-07-27** — Initial draft (Draft). Decided the manifest's removal from Tier 1 *and* the profile split in one ADR; measured effect 93.9 % → 33.2 %.
- **2026-07-27 (rescoped to profiles + conformance; manifest reclassified as drift)** — Superseded within the day by a parallel analysis that found what the first draft missed: **ADR-005's tier diagram already declares the cross-scope manifest as *"planners + scope summary lines"***, so the 157-row catalog is drift from a decision already made, not a decision to re-make. The first draft would have spent an ADR ratifying that drift as design. Manifest work reclassified as conformance and moved out of this ADR (D1, Alternative A); the earlier "remove it entirely" position retained as Alternative B and **rejected on trade** — 5,750 B is not worth converting a conformance fix into an architectural argument. The same analysis established that [`validate-consumes-dag.ts`](../../specorigin/scripts/validate-consumes-dag.ts) already validates skill references at build time, removing a work item the first draft proposed. **D5's membership conformance test adopted from it** — the durable fix this ADR lacked, and the direct answer to *why nobody noticed*: the budget gate checks size, not membership. Revised measured effect: 93.9 % → 55.5 % (conformance) → **37.5 %** (this ADR).
