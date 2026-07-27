# ADR-018: Tier-1 membership — the run-stable prefix carries only what every call needs

- **Status:** Draft
- **Date:** 2026-07-27
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Revises:** [ADR-005](ADR-005-prompt-cache-strategy.md) §Decision (tier *membership* only; the three-tier *structure* and its invalidation doctrine stand unchanged)
- **Related:** [ADR-004](ADR-004-profiles.md) (profile composition — the `principles` / `defaults` shape this exploits) · [ADR-011](ADR-011-planning-as-skills.md) (planners select work skills, not the orchestrator) · [ADR-009](ADR-009-skill-taxonomy.md) §Implementation-notes (the unimplemented `kind`/`exec` manifest columns) · [ADR-017](ADR-017-skill-admission-rule.md) (whose urgency this ADR deliberately removes) · [skill-catalog consolidation study](../studies/2026-07-27-skill-catalog-consolidation.md) §1, open item 3

## Context

[ADR-005](ADR-005-prompt-cache-strategy.md) established a three-tier prompt-cache strategy and assigned content to tiers. The structure was right. **The assignment has been invalidated by growth, and ADR-005 says so in its own words.**

Its §Alternatives-C rejection sizes the run-stable tier:

> *"Tier 1 content (meta + manifest + profiles, **typically 200–400 lines**) is reused on every model call in a run."*

Measured at HEAD by [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts):

```text
total  = 123,137 bytes (~30,784 tokens, 93.9 % of budget)
budget = 131,072 bytes (~32,768 tokens)
  56,186 B (45.6 %)  specorigin/skills/MANIFEST.md          ← 224 lines, one file
  29,173 B (23.7 %)  specorigin/orchestrator/orchestrator.md
  30,226 B (24.5 %)  the four effective profile JSONs
```

Tier 1 carries roughly **2,500 lines against a 200–400 line design assumption** — a 5–6× overrun. ADR-005's tier assignment was not wrong when authored; it was sized for a framework that no longer exists.

The overrun is not evenly distributed. **The two largest occupants are both content that is addressed per-skill**, and the framework already knows it:

- The cross-scope manifest is a **discovery** surface. ADR-005 §Implementation-notes already carved per-scope slices out of it *for exactly this reason* — *"so its prompt-cache prefix stays compact and stable"* — and moved planner discovery to Tier 2. The cross-scope copy was left in Tier 1 for the orchestrator, whose need for it is examined in D2 and turns out to be almost entirely already-satisfied elsewhere.
- The profiles are **skill-addressed by construction**. [`read-profile-section.ts`](../../specorigin/scripts/read-profile-section.ts) exists solely to hand a skill its own `defaults.<scope>.<skill>` slice, its header citing *"caps per-skill profile-load tokens to the slice the skill actually uses."* The framework therefore **already decided** profiles should be sliced per skill — and then kept the whole merged profile in the prefix anyway. **It pays for the same content twice.**

Measured decomposition of the profile payload (30,226 B across the four effective JSONs):

| Key | Bytes | Share | Addressed by |
| --- | --- | --- | --- |
| `principles` | 16,775 | **60.1 %** | `binds_to[]` — an explicit skill list on each entry |
| `defaults` | 5,690 | **20.4 %** | `defaults.<scope>.<skill>` |
| `references` + `__resolution_chain` | 2,199 | 7.9 % | nothing — not model-facing |
| genuinely global remainder | ~5,562 | 11.6 % | every call |

The decisive measurement: **36 of 37 principles carry a populated `binds_to[]`**, and between them they bind **40 distinct skills**. So **131 of 171 skills receive zero principles and pay for all 16,775 bytes on every model call.** The median per-skill principle slice is **562 bytes — 3.5 %** of the payload.

```yaml
id: P-ATU-001
statement: Every tool the agent can call declares typed inputs, typed outputs, and a side-effect class…
binds_to: [arch.interface-contract, arch.tool-authority-matrix, dev.emit-harness-config]
severity: must
```

Nothing in the catalog reads `principles` globally — no planner, no `governance-check`. There is no consumer whose correctness depends on the whole set being resident.

## Decision

**Tier 1 carries only content every model call needs. The cross-scope manifest leaves it entirely; the profile payload is split so that skill-addressed content (`principles` via `binds_to[]`, `defaults` via the existing section reader) resolves at Tier 3 and non-model-facing provenance leaves the model surface altogether. ADR-005's three-tier structure and invalidation doctrine are unchanged.**

### D1 — What Tier 1 contains after this ADR

| Content | Tier | Rationale |
| --- | --- | --- |
| `orchestrator.md` body | 1 | Genuinely needed by every call |
| `configs/project.yaml` + `configs/specorigin.yaml` | 1 | Small; run-defining |
| Profile **global remainder** — `delivery_style`, `team_size`, `regulatory_context`, `precedence`, `title`/`description`, `applies_to` | 1 | Not skill-addressable; shapes every dispatch |
| Principles with **empty** `binds_to[]` | 1 | The global fallback set — see D4 |
| Cross-scope `MANIFEST.md` | **—** | Leaves the model surface (D2) |
| Principles with populated `binds_to[]` | **3** | Resolved per skill (D4) |
| `defaults.<scope>.<skill>` | **3** | Already implemented (D3) |
| `references`, `__resolution_chain` | **—** | Off the model surface (D3) |

Measured effect:

| | Bytes | % of budget | Headroom |
| --- | --- | --- | --- |
| Tier 1 today | 123,137 | **93.9 %** | 7,935 B |
| Tier 1 after | **43,460** | **33.2 %** | **87,612 B** |

### D2 — The cross-scope manifest leaves Tier 1

`orchestrator.md:19` is the sole loader, for *"identify available planning skills (`<scope>/plan`) and work skills."* Both halves are already served elsewhere:

| Claimed function | Actually served by |
| --- | --- |
| Identify **planning** skills | `orchestrator.md`'s own *Picking the primary planner* table — 10 intent→planner rows, **already in Tier 1** via the orchestrator body. The manifest's 9 planner rows are a duplicate. |
| Identify **work** skills | Nothing — the orchestrator does not select work skills. [ADR-011](ADR-011-planning-as-skills.md) made planning a skill; each planner emits its action list from its **Tier-2 scope slice**, and the orchestrator dispatches what it is given. |
| Route the `kind`×`exec` dispatch switch ([ADR-009](ADR-009-skill-taxonomy.md) §5) | `SKILL.md` frontmatter at dispatch (Tier 3). **The manifests do not carry `kind`/`exec` columns** — ADR-009's Phase-1 note requiring them was never implemented, so this need is already met at Tier 3 and the switch never depended on Tier 1. |

The one residual — checking that a planner-emitted skill name exists — becomes a **build-time script** ([ADR-003](ADR-003-scripting-language.md)) reading the manifest from disk. Validating a name does not require the name list to be resident in every model's context.

The manifest is **not deleted.** It remains the generated discovery surface for `spor:list`, for contributors, and for the D2 validity check. It stops being *prefix*.

### D3 — The profile payload splits three ways

1. **`defaults` → Tier 3.** [`read-profile-section.ts`](../../specorigin/scripts/read-profile-section.ts) already does this; the change is that the merged profile stops *also* being resident.
2. **`references` + `__resolution_chain` → off the model surface.** Citations and resolution provenance are audit content. They belong in the resolution summary and `run.lock.json`, which is where an auditor looks; no dispatch decision reads them.
3. **`principles` → Tier 3 via D4**, except the global fallback.

### D4 — Principle resolution binds on `binds_to[]`; empty means global

At dispatch for skill `<scope>/<name>`, the resolved principle set is:

```text
{ p ∈ principles : "<scope>.<name>" ∈ p.binds_to }  ∪  { p ∈ principles : p.binds_to == [] }
```

**An empty `binds_to[]` means global, not orphaned.** Exactly one principle is in that state today — `P-SOLO-007` (`severity: should`, integration defaults), 349 bytes — and it stays in Tier 1. This is the load-bearing safety property of the design: a principle author who omits `binds_to` gets **wider** application, never silent omission. Dropping a `severity: must` principle because a field was unset is the one failure mode this ADR must not have.

Corollary, enforced by the validator: a `binds_to[]` entry naming a skill that does not exist is an **error**, not a warning. A typo'd binding is silent omission by another route.

### D5 — One new mechanism: `resolve-skill-context.ts`

Extends the existing section reader rather than replacing it. Given `(run-context-dir, skill-id)` it returns the skill's Tier-3 profile context: its `defaults` slice (existing behaviour) plus its principle set per D4. The orchestrator threads the result into the Tier-3 block at dispatch, alongside the `SKILL.md` body.

Cost is per-skill and cold-once-per-run: median 562 B of principles plus a `defaults` slice, against 79,677 B removed from a prefix re-read on every call.

### D6 — This ADR lands before ADR-005's Phase-1 measurement

ADR-005 is **Draft**, gated on Phase-1 measurement verifying ≥ 30 % token savings. **That gate must not fire against a tier assignment we are abandoning** — it would validate a configuration that no longer exists and produce a headline number nobody can reproduce afterwards. ADR-018 therefore lands first, and ADR-005's gate then measures the corrected assignment.

This also removes the confound in ADR-005's own risk list: a Tier 1 at 93.9 % of budget makes the 5-minute-TTL cold-read penalty ~3× more expensive than it needs to be, which would depress the measured savings for a reason unrelated to the architecture's merits.

## Design constraints

1. **The three-tier structure is not reopened.** ADR-005 §Decision's tier semantics, breakpoint placement, cache-key construction, and invalidation table stand. Only membership changes, and the invalidation table gains rows for the moved content.
2. **Wider-on-omission, never narrower.** D4's empty-`binds_to` fallback, and the hard error on an unresolvable binding. Any future slice mechanism inherits this: an unset selector grants the global set.
3. **Discovery surfaces are not deleted, only de-prefixed.** The cross-scope manifest, `references`, and `__resolution_chain` all continue to exist and stay generated. This ADR changes *what is resident in a model's context*, never *what the repo records*.
4. **No skill loses information it reads today.** A skill bound by a principle still receives it; a skill that receives one today by virtue of the whole profile being resident but is **not** in any `binds_to[]` was receiving it incidentally, not by design. If that turns out to be load-bearing anywhere, the fix is to populate `binds_to[]`, not to restore the bulk.
5. **`spor:list` and contributor browsing keep the cross-scope view.** Human discovery is a command surface, not a run-loop surface.

## Implementation notes

- **`resolve-project-profiles.ts`** — emit the Tier-1 global remainder and the Tier-3 sliceable content as separate artifacts in `_context/`, and update `cache_boundaries.tier_1.files[]` accordingly. The existing `tier_1` hash mechanism is unchanged in kind.
- **`resolve-skill-context.ts`** (new, D5) — wraps `readProfileSection` and adds `binds_to[]` resolution.
- **`validate-tier1-budget.ts`** — the budget assertion survives unchanged and simply reports ~33 %. Consider lowering `BUDGET_BYTES` afterwards: a gate with 3× headroom stops being a gate, which is how the current situation went unnoticed until it was at 93.9 %.
- **`build-manifest.ts`** — add the D2 name-validity check over `PlannerOutput` skill references.
- **`orchestrator.md`** — rewrite loop step 1: the manifest load is removed; planner routing cites the table already in the body.
- **Validator** — D4's unresolvable-binding error.

## Alternatives considered

### A. Amend ADR-005 rather than author a new ADR

ADR-005 is **Draft** with an unfired gate, so — unlike [ADR-017](ADR-017-skill-admission-rule.md)'s case against amending the **Accepted** ADR-009 — amendment carries no status dishonesty here. The same test was applied and it comes out differently; the reason to still split is not status but **content**.

**Rejected on two grounds.** (1) This ADR introduces a *new mechanism* (D4's `binds_to` resolution, D5's resolver), not a reassignment of existing content between existing tiers — ADR-005 authored no per-skill slice resolution and would have to grow one. (2) ADR-005's Decision reads as a coherent design at a moment in time, and its §Alternatives-C sizing (*"200–400 lines"*) is the evidence this ADR is built on. Rewriting it in place destroys the record of the assumption that broke. ADR-005 gets an amendment-history pointer instead.

### B. Fix the manifest's formatting and keep it in Tier 1

37 % of the manifest is markdown alignment whitespace ([study §1.3](../studies/2026-07-27-skill-catalog-consolidation.md)); removing it frees ~20.9 KB for one generator change. **Rejected as a substitute, retained as a tidy-up.** It buys 16 points of budget for content that D2 shows is ~entirely redundant with the orchestrator's own routing table — optimising the transfer of something that need not be transferred. It also re-arms the trap: cheap headroom is what let Tier 1 reach 93.9 % without anyone deciding it should.

### C. Raise the Tier-1 budget

`BUDGET_BYTES` is a chosen constant; raise it. **Rejected** — the budget is the only instrument that noticed the problem. Raising it on contact converts a working control into a ratchet, and the underlying cost is real: every byte of Tier 1 is re-read on every call of every run, forever.

### D. Move the manifest to Tier 2 instead of off the surface

Give the orchestrator a scope-slice-like view. **Rejected** — it presumes the orchestrator needs a skill list at all, which D2 disproves. Tier 2 is *per-planner*; the orchestrator is not a planner, so a "Tier 2 for the orchestrator" is Tier 1 with extra steps.

### E. Slice `principles` by scope rather than by skill

Coarser and simpler: every `arch/*` skill gets the `arch` principles. **Rejected** — `binds_to[]` is already populated at **skill** granularity on 36 of 37 entries, so scope-slicing would discard resolution the data already carries. Measured, it is also far worse: `arch.agent-topology` alone is bound by 8 principles while most `arch/*` skills are bound by none.

## Consequences

### Positive

- **Tier 1 returns to its design envelope** — 43,460 B against ADR-005's 200–400 line assumption, with 87,612 B of headroom restored.
- **Every model call in every run gets cheaper**, permanently and proportionally: 79,677 B removed from a prefix re-read 20–50× per run.
- **Catalog growth decouples from run cost entirely.** Skill #172 costs a row in a file nobody's prefix carries — see the ADR-017 consequence below.
- **The double payment ends.** `read-profile-section.ts` stops being an optimisation applied on top of the unoptimised whole.
- **ADR-005's Phase-1 gate measures the real architecture** (D6) rather than a superseded assignment.
- **The 5-minute-TTL penalty shrinks ~3×**, since it is proportional to Tier-1 size.

### Negative / risks

- **`binds_to[]` becomes load-bearing.** It is currently authored as documentation; after this ADR it is a dispatch-affecting index. Mitigated by D4's wider-on-omission default and the hard error on unresolvable bindings — but the honest statement is that a profile author's field now changes what a model sees.
- **One more resolution step at dispatch**, and one more script to keep correct. Defects here surface as a skill missing guidance it should have had — quieter than a crash. The D4 error case covers typos; it does not cover a principle whose `binds_to` is *plausible but wrong*.
- **The orchestrator loses at-a-glance cross-scope visibility.** Accepted: D-constraint 5 keeps it for `spor:list`, and D2 shows the run loop was not using it for anything the routing table does not already serve.
- **ADR-017's urgency is removed by design** — see below. If the consolidation work is deprioritised as a result and the 13 gate/handler clones persist, the 2026-05-13 assessment §4 bypass surface persists with them. **That is a governance risk this ADR creates and does not close.**
- **Incidental-receipt regression.** Per D-constraint 4, a skill relying on a principle it is not bound by will silently stop receiving it. This is a correctness-relevant behaviour change, and the first run after landing should be diffed against a pre-change run for exactly this.

### Consequence for ADR-017 — stated, not buried

[ADR-017](ADR-017-skill-admission-rule.md)'s §Context leads with Tier-1 pressure: 93.9 % of budget, ~25 skills to CI failure. **This ADR dissolves that argument.** After D2 the manifest is not in any prefix, so catalog size stops having a per-run token cost and the budget gate stops constraining catalog growth.

ADR-017's other arguments are untouched, and they are the durable ones:

- 13 near-identical gate/handler skills are governance-bypass surfaces (security assessment §4) — **a property of duplication, not of tiering.**
- 22 renderers implement one algorithm; the catalog carries two competing `SKILL.md` skeletons.
- `kind: pattern` carries an admission test and has zero inhabitants; `kind: capability` has 171 and none.

**ADR-017 stays; its priority drops and its argument re-leads on security and admission asymmetry.** The consolidation study's §6 sequencing — which orders steps by Tier-1 percentage recovered — is superseded by this ADR for its first two steps (manifest padding, description caps), both of which optimise a file that is no longer prefix.

## Adoption plan

1. **Phase 0 (this ADR).** Land as Draft. No behaviour change. Records the measurements and the assumption that broke.
2. **Phase 1 (profiles).** `resolve-skill-context.ts` + resolver split + validator error. Profiles leave Tier 1; run the incidental-receipt diff of §Consequences.
3. **Phase 2 (manifest).** `orchestrator.md` loop step 1 rewrite + `build-manifest.ts` validity check. Manifest leaves the model surface.
4. **Phase 3.** Re-tune `BUDGET_BYTES` to the new baseline so the gate remains a gate.

**○ Promote ADR-018 to Accepted** when a full run executes with the revised assignment and `validate-tier1-budget.ts` reports Tier 1 ≤ 50 % of the re-tuned budget with no skill missing profile context it received pre-change. *(Gate type: adoption-confirmation — the decision is a tier-assignment-and-tooling choice, and its test is that a real run consumes it without loss. Empirical measurement is deliberately **not** used: the ≥ 30 % savings claim belongs to ADR-005's gate, which D6 sequences after this one; two ADRs must not gate on the same measurement.)*

## References

- [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) (the 93.9 % measurement), [`resolve-project-profiles.ts`](../../specorigin/scripts/resolve-project-profiles.ts), [`read-profile-section.ts`](../../specorigin/scripts/read-profile-section.ts) (the existing half of D3), [`build-manifest.ts`](../../specorigin/scripts/build-manifest.ts)
- [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Your-loop step 1 (the sole manifest load), §Picking-the-primary-planner (the table that already serves it)
- [ADR-005](ADR-005-prompt-cache-strategy.md) §Decision (tier structure — retained), §Alternatives-C (*"200–400 lines"* — the assumption this ADR shows was exceeded 5–6×), §Adoption-plan step 5 (the Phase-1 gate D6 sequences)
- [ADR-004](ADR-004-profiles.md) (profile composition), [ADR-009](ADR-009-skill-taxonomy.md) §Implementation-notes (unimplemented `kind`/`exec` columns), [ADR-011](ADR-011-planning-as-skills.md) (planners select work skills), [ADR-003](ADR-003-scripting-language.md) (D2's validity check as a script)
- [Skill-catalog consolidation study, 2026-07-27](../studies/2026-07-27-skill-catalog-consolidation.md) §1.2–1.3, open item 3 (this ADR resolves it)

## Amendment history

- **2026-07-27** — Initial draft (Draft). Revises ADR-005 tier *membership* only. Cross-scope manifest leaves the model surface (D2); profile payload split with `principles` resolved via `binds_to[]` (D3–D4) and a wider-on-omission fallback; `resolve-skill-context.ts` (D5); sequenced before ADR-005's Phase-1 gate (D6). Measured effect 93.9 % → 33.2 % of budget. Records the removal of ADR-017's urgency argument as a deliberate, named consequence.
