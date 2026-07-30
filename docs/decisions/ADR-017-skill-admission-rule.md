# ADR-017: The skill admission rule — a capability earns its existence or becomes a parameter

- **Status:** Draft
- **Date:** 2026-07-27
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-009](ADR-009-skill-taxonomy.md) §Design-constraint 2 (the identical rule, stated for `kind: pattern` only — this ADR closes the asymmetry) · [ADR-018](ADR-018-tier-1-membership.md) (removes this ADR's token argument by design — see §Context) · [ADR-006](ADR-006-implementation-bridge.md) (the bridge layer that produced 22 of the 39 candidates) · [ADR-003](ADR-003-scripting-language.md) (deterministic → script) · [skill-catalog consolidation study](../studies/2026-07-27-skill-catalog-consolidation.md) §5

## Context

The catalog is at **171 skills** and has only ever grown. **39 of them are parameter variants of 4 skills** — 22 `render-*` (one algorithm, exactly one `consumes:` edge among all 22, 22 templates), 8 deterministic config emitters (*read policy artifact → write config file*), and 13 `governance-check` / `clarification-handler` clones. The [consolidation study](../studies/2026-07-27-skill-catalog-consolidation.md) measures all three families.

Three things make this architectural rather than aesthetic, and it matters which one leads.

**1. Duplicated gates are a logged security liability.** The 13 clones are already on the record. From [`tests/governance-clarification-doctrine.test.ts`](../../tests/governance-clarification-doctrine.test.ts), quoting the 2026-05-13 security assessment §4:

> *"14 backdoor surfaces for a governance bypass. A malicious or careless edit to `sec/governance-check` that loosens a gate is harder to spot when it must be visually compared against six near-identical siblings."*

That test names the refactor this ADR enables as its own retirement condition (*"until the broader text-factoring refactor lands"*). This argument is a property of **duplication**, and nothing about caching, tiering, or token budgets touches it.

**2. Undifferentiated skills resist comprehension and review.** 22 renderers implementing one algorithm across two competing `SKILL.md` skeletons ([study §3.4](../studies/2026-07-27-skill-catalog-consolidation.md)) is a surface no reviewer holds in their head, which is the precondition for defect 1.

**3. Token cost — real today, and deliberately removed by [ADR-018](ADR-018-tier-1-membership.md).** ADR-005 places `skills/MANIFEST.md` in the Tier-1 prefix carried by every model call, currently **93.9 % of budget** with the manifest at **45.6 %** of it — about **25 skills** from a CI failure. The PEVV study caught one instalment in the open: `sec/clarification-handler` moved the prefix 93.7 % → 93.9 % for +317 B ([§5.4 *Resolution*](../studies/2026-07-27-pevv-capability-classification.md)).

**This third argument does not survive the Tier-1 remediation.** ADR-005's tier diagram declares the manifest's Tier-1 content as *"planners + scope summary lines"* — so the 157-row per-skill catalog is **drift**, and compacting it to the declared shape is conformance work needing no ADR ([ADR-018](ADR-018-tier-1-membership.md) D1). That alone takes the prefix to ~55 % and removes per-skill rows from it entirely; ADR-018's profile slicing then reaches ~37.5 %. After the conformance step, **skill #172 costs zero run tokens** and the budget gate stops constraining catalog growth.

**The token pressure is what made this urgent; arguments 1 and 2 are why it is still correct.** Recorded here rather than left for a future reader to discover that the ADR's headline number had quietly evaporated.

The question this ADR answers is **why the framework did not notice** — and that answer is independent of all three.

### ADR-009 classifies; it does not admit

[ADR-009 §1](ADR-009-skill-taxonomy.md) asks two questions of every skill: *does it compose other skills' work* (`kind`) and *does its output require judgment* (`exec`). Both are questions about **a skill that exists**. Neither asks whether it **should**.

Every one of the 39 redundant skills classifies correctly today. `render-gantt` and `render-er-diagram` are both unambiguously `kind: capability`, `exec: deterministic`, correctly scope-nested, and pass every lint the taxonomy defines. The taxonomy is not wrong — it is silent, and the 39 grew in the silence.

**The rule already exists in ADR-009 — for the other `kind` value.** §Design-constraint 2:

> *"**Promotion test before a pattern is created.** A pattern earns its existence only if two or more scopes (or two or more compositions) would invoke it. A single planner's logic relocated into `_patterns/`… is not leanness."*

And §Design-constraint 6 generalizes the instinct: *"earn structure from observed pressure, not speculation."*

So ADR-009 requires patterns to justify their existence and requires capabilities to justify nothing. That asymmetry is the entire gap. `kind: pattern` has **zero** inhabitants and a promotion test; `kind: capability` has **171** and none.

This ADR does not introduce a new principle. It applies ADR-009's own principle to the axis where the population actually lives.

## Decision

**A `kind: capability` skill exists only if it has both a distinct artifact contract and a distinct decision procedure. Two candidates differing only in which template, config, or policy table they fill are one skill with a parameter. The rule is screened mechanically at build time from frontmatter, and every existing violation carries a burn-down commitment rather than a permanent exemption.**

### D1 — The admission clause

A `kind: capability` skill is admitted iff **both** hold:

- **(i) Identifiable reader** — it produces an artifact that something *declared* reads. See the reader list below. *(Amended 2026-07-30 — the original wording named two readers and, by naming only those, rejected 62 skills it was never meant to touch. See the amendment history.)*
- **(ii) Distinct decision procedure** — the *procedure* by which it decides what to emit differs from every sibling's, not merely the *content* it emits.

If (i) holds and (ii) fails, the skill is **a parameter of its sibling**, and the correct outcome is D3's parameterization — not deletion, and not an exception.

#### The reader list (clause (i))

Clause (i) is satisfied by **any** declared reader:

| Reader | Declared as |
| --- | --- |
| a sibling skill | a `produces:` entry another skill `consumes:` |
| the human-facing docs tree | `promotes_to:` |
| the target source tree | `integrates_to:` ([ADR-020](ADR-020-artifact-placement-and-delivery.md) D1) |
| the conductor | a `plan` skill's `PlannerOutput` — the conductor's input by contract ([ADR-011](ADR-011-planning-as-skills.md)) |
| the append-only audit ledger | `layer: integration` with `audit_trail: required` ([ADR-007](ADR-007-integration-layer.md)) |
| the operator, and nothing downstream | the skill is a **recorded intermediate** carrying a written reason, in the shape [`tests/promotes-to-coverage.test.ts`](../../tests/promotes-to-coverage.test.ts) already enforces |

The last row is the one that keeps this honest. A verdict, a defect list, a scan finding and a refinement changelog are all read — by a person, once, and by nothing afterwards. That is a legitimate artifact contract, and the pre-existing WP-R8 mechanism already makes each such case state its reason rather than pass silently. Clause (i) reuses that machinery instead of inventing a parallel one.

**Only one population fails (i): a skill whose output nothing and nobody is declared to read.** Per D2 that is meant to be a near-empty set, and the original wording made it 62.

### D2 — Clause (ii) is the discriminator; clause (i) alone admits everything

Applied to the current catalog:

| Family | (i) contract | (ii) procedure | Verdict |
| --- | --- | --- | --- |
| `re/extract-requirements` vs `re/render-requirements-doc` | ✅ different | ✅ different | both admitted |
| `dev/emit-ui` vs `dev/emit-view` | ✅ different | ✅ different | both admitted |
| `render-*` × 22 | ✅ (22 distinct `promotes_to`) | ❌ identical | **1 skill, 22 templates** |
| deterministic config emitters × 8 | ✅ | ❌ identical | **1 skill, 8 targets** |
| `governance-check` × 6 + `clarification-handler` × 7 | ❌ same shape | ❌ identical | **2 skills, 13 policy tables** |

**Clause (i) alone admits all 22 renderers** — each carries a genuine `promotes_to`. It is retained only to exclude skills that produce nothing anyone reads. **Clause (ii) is the one doing the work, and it is the clause ADR-009 does not ask.**

This is stated explicitly because the failure mode is predictable: a reviewer who checks only (i) will admit exactly the population this ADR exists to prevent.

### D3 — Parameterization is the remedy; identity is preserved

A skill that fails (ii) is **merged into a parameterized parent, not deleted.** Its identity survives as a parameter value, so nothing downstream churns:

```yaml
# before — 22 rows in the Tier-1 manifest
- skill: re/render-requirements-doc

# after — 1 row; the identity moves to a parameter
- skill: core/render
  parameters: { template: re/requirements-doc }
```

Preserved across the merge, by construction: `promotes_to` mappings, artifact paths (`<run-dir>/re/render-requirements-doc/…`, keyed off the template id), planner `PlannerOutput` shape, and the promotion path. What is removed is a manifest row and a duplicated body — **the two things that cost, and only those.**

Corollary: a merge that changes an artifact path or a `promotes_to` target is out of scope for this ADR and needs its own decision.

### D4 — Enforcement is a frontmatter screen, not a prose diff

**The screen tests clause (ii)'s frontmatter shadow, not clause (i).** Stated explicitly because the division of labour is easy to misread — and was misread in [ADR-020](ADR-020-artifact-placement-and-delivery.md) D6, which described emitters being *"flagged"* by a screen that never examines clause (i). Clause (i) is a **human admission criterion**, applied when a skill is proposed and re-applied at this ADR's adoption gate; nothing fires automatically on it. That is why its wording had to be correct on its own terms rather than merely screen-compatible.

[`build-manifest.ts`](../../specorigin/scripts/build-manifest.ts) gains an **admission screen** over frontmatter only. Two `kind: capability` skills are flagged as *parameterization candidates* when all hold:

1. identical `exec`;
2. identical `produces:` **basename shape** — the output basename multiset modulo the payload file (the render family is uniformly `{brief.md, manifest.json, summary.md, <payload>}`);
3. identical `consumes:` **arity class** (same number of inputs, same declaring scopes);
4. neither appears in the other's `consumes:` closure (so a genuine pipeline stage is never flagged).

A flagged pair emits a **warning**, resolved one of two ways: merge under D3, or record `admission_rationale:` in frontmatter naming the procedural difference that satisfies (ii). A recorded rationale silences the pair permanently — a ratchet, not a recurring nag.

**The screen is a screen, not a proof.** It cannot detect a procedural difference; it detects the frontmatter *shape* that parameter variants share. Clause (ii) remains a human judgment that the screen forces someone to make explicitly and on the record. This is the same honesty [`governance-clarification-doctrine.test.ts`](../../tests/governance-clarification-doctrine.test.ts) already states about itself: *"This test guards the structural surface meanwhile."*

Deliberately **not** the signal: `##`-heading-set identity. It works today (the render family splits cleanly on it) and **stops working the moment the skeleton drift of study §3.4 is normalized** — after which every skill has identical headings and the check fires on all 171. A screen whose accuracy is destroyed by an unrelated hygiene fix is a trap for whoever lands that fix. Frontmatter shape is invariant under skeleton normalization.

### D5 — Grandfather list with a burn-down, not exemptions

Enforcing D1 retroactively fails the build on the existing 39 immediately. The mitigation is a grandfather list in `configs/skill-admission.yaml` — under three constraints, because **a grandfather list that never empties is precisely how the current state arose**:

1. **Closed at authoring.** The list is populated once, from the 39. Nothing is ever added; a new violation is a build failure, never a new entry.
2. **Each entry names its burn-down step** — study §6 steps 3, 4, or 5 — so the list reads as a work queue, not a set of permissions.
3. **Monotonic.** CI asserts the list never grows. Removal requires the merge to have landed.

The list is **not** in the Tier-1 prefix, so the burn-down mechanism costs nothing per call.

### D6 — Scope: `kind: capability` only

This ADR governs `kind: capability`. `kind: pattern` is already governed by ADR-009 §Design-constraint 2's promotion test, which is the same rule with a stricter threshold (≥ 2 invoking scopes). The two together mean **every value of `kind` now carries an admission test** — the asymmetry named in §Context is closed, and neither `kind` value can grow unjustified.

Planners (`<scope>/plan`), the integration layer, and `spor:*` commands are out of scope: planners are the ADR-005 scope-cache boundary and are governed by ADR-011; integration skills differ per target in auth, idempotency, and ledger semantics (ADR-007).

## Design constraints

Settled here to avoid re-litigation during implementation.

1. **The rule admits and parameterizes; it never deletes.** No capability the framework can perform is lost to this ADR. If a merge would remove a capability, the merge is wrong, not the capability.
2. **Per-scope policy differences are first-class, not prose.** When the 13 gate/handler clones merge, each scope's policy table is a separate reviewable file. Specifically, `sec/clarification-handler`'s invariant — *dismissing a `block`-severity finding does not clear the gate; it is retained as `accepted_risk` with a named `accepted_by`* ([PEVV §5.4](../studies/2026-07-27-pevv-capability-classification.md)) — must survive as declarative policy. Flattening it is the governance bypass the merge exists to close.
3. **The 6-vs-7 asymmetry is load-bearing.** `governance-check` is 6 scopes; `clarification-handler` is 7; `sec/` deliberately has a handler and no gate. The doctrine test asserts this in both directions — `sec/governance-check` existing is a CI failure. A merged parent keeps the scope sets distinct; it does not unify them.
4. **Deterministic members prefer graduation over merging.** Where a flagged member is `exec: deterministic`, ADR-003's script-first path is the better remedy than parameterization. The 5 deterministic renderers are template transforms; a script + template beats an LLM-dispatched skill *and* a template parameter of one.
5. **The screen never blocks; only the grandfather list does.** A D4 warning is resolved by judgment. Only D5's monotonicity is a hard CI failure — the one property that cannot be restored by argument.

## Implementation notes

- **Frontmatter (additive).** Optional `admission_rationale: <string>` on `kind: capability`. Absent for the overwhelming majority; present only where a D4 warning was resolved by justification. Not surfaced in any manifest — it must not enter the Tier-1 prefix.
- **`build-manifest.ts`.** The D4 screen runs over already-parsed frontmatter (the generator reads every `SKILL.md` today), so it adds no I/O. Output is a report on stderr alongside the existing drift check.
- **`configs/skill-admission.yaml`.** The closed grandfather list: `{ skill, family, burn_down_step }` per entry, plus the monotonicity assertion in CI.
- **Ordering.** This ADR is authored **before** any merge lands, so the grandfather list is populated from the honest 39 rather than from whatever survives a partial consolidation.

## Alternatives considered

### A. Amend ADR-009 rather than author a new ADR

Add the admission clause as a third question in ADR-009 §1. **Rejected** — ADR-009 is Accepted with a fired adoption-confirmation gate (full catalog adoption, 2026-07-19). This decision carries its own enforcement mechanism, its own grandfather list, and its own burn-down, and therefore needs its own status line and gate under [PROMOTION.md](PROMOTION.md). Amending an Accepted ADR to add an unfired obligation would hide a Draft-grade commitment behind an Accepted status. ADR-009 gets an amendment-history pointer here instead.

### B. Cap the catalog numerically (max-skills lint)

A hard ceiling — "no more than 180 skills." **Rejected** — it constrains the symptom and gives no guidance about *which* skill is the problem. It would have blocked `sec/clarification-handler` (a correct, well-argued addition closing a real asymmetry) and permitted the 22nd renderer. The count is not the defect; undifferentiated skills are.

### C. Rely on the Tier-1 budget gate alone

`validate-tier1-budget.ts` already fails CI when the prefix is exceeded — let that be the forcing function. **Rejected** on two grounds. It fires ~25 skills too late, at which point the remedy is an emergency consolidation under a red build. And it is trivially satisfiable by the wrong fix: the study shows 37 % of the manifest is alignment whitespace, so the next contributor will buy 16 points of headroom by reformatting and the structural problem survives with more room to grow. **A budget gate measures the cost; it does not name the cause.**

### D. Review-time judgment only, no mechanical screen

State the rule in CONTRIBUTING.md and trust review. **Rejected** — this is the status quo. ADR-009 §Design-constraint 2 and §6 already articulate the principle in prose, and the catalog grew to 171 anyway. The 22nd renderer was authored by someone who had read the framework's doctrine; prose did not stop it because prose does not participate in the build.

### E. Delete redundant skills rather than parameterize

Remove 39 skills; let planners inline the equivalent. **Rejected** — it loses capability and destabilizes `promotes_to` mappings, artifact paths, and every frozen workflow referencing them. D3's identity preservation exists precisely so the reduction is a packaging change and not a functional regression.

### F. Move the manifest out of the Tier-1 prefix instead

Decouple catalog growth from the per-call prefix; the count then stops mattering. **Not rejected, and no longer deferred — and it turned out not even to need an ADR.** ADR-005 already declares the manifest's Tier-1 content as *"planners + scope summary lines"*, so compacting the 157-row catalog is conformance ([ADR-018](ADR-018-tier-1-membership.md) D1); ADR-018 covers the profile half, which *is* a genuine membership change. Together they remove this ADR's §Context argument 3.

It is **not** a substitute, because it addresses the cost and not the cause: 171 undifferentiated skills remain a comprehension and governance problem after the tokens stop mattering, and the 13 duplicated gate surfaces remain a bypass risk regardless of which tier they are cached in. The two are complementary and independent — ADR-018 does not depend on this ADR, and this ADR's clause is unchanged by it. What changes is **priority**: with the budget pressure gone, the burn-down is paced by the security argument rather than by a CI deadline.

## Consequences

### Positive

- **Both `kind` values now carry an admission test.** The ADR-009 asymmetry — a promotion test for the axis with zero inhabitants, none for the axis with 171 — is closed.
- **Each new skill is differentiated by construction.** The rule does not bound the count; it bounds the *undifferentiated* count, which is the property that actually degrades review and comprehension. (Decoupling growth from the Tier-1 prefix is [ADR-018](ADR-018-tier-1-membership.md)'s doing, not this ADR's — the two are often conflated and should not be.)
- **A logged security finding gets a structural fix.** 13 hand-maintained near-identical gate surfaces become 2 code paths + 13 declarative policy tables — a strictly better review surface for the 2026-05-13 assessment's concern, and the retirement condition the doctrine test names for itself.
- **The obligation is visible.** The grandfather list is a work queue with named burn-down steps, not a silent backlog.
- **Zero per-call cost.** Screen runs at build time; `admission_rationale` and the grandfather list stay out of the Tier-1 prefix.

### Negative / risks

- **`admission_rationale` becomes a rubber stamp.** The cheapest way past a D4 warning is a sentence, not a merge. Mitigated only partly by review; the honest statement is that D4 raises the cost of an undifferentiated skill from zero to one recorded justification. That is a real improvement and not a guarantee.
- **The screen has both error modes.** False positives on genuinely-distinct siblings sharing a bridge-layer output shape (resolved once via `admission_rationale`); false negatives on parameter variants with divergent frontmatter, which it cannot see at all.
- **The burn-down is three merges of real risk** (study §6 steps 3–5), and this ADR's value is unrealized until they land. The grandfather list makes the debt explicit rather than retiring it.
- **Grandfather-list pressure.** D5's monotonicity will eventually collide with a genuinely-justified skill that trips D4. The `admission_rationale` path is the intended escape; if it is used more than a handful of times, the screen's predicates are wrong and need revision, not the rule.

## Adoption plan

1. **Phase 0 (this ADR).** Land as Draft. No behavior change. Documents the clause and the asymmetry it closes.
2. **Phase 1 (screen + list).** Implement the D4 screen in `build-manifest.ts`; add optional `admission_rationale` to the frontmatter schema; author the closed grandfather list from the 39 with burn-down steps; add the D5 monotonicity assertion to CI.
3. **Phase 2 (burn-down).** Study §6 steps 3–5 land in order — gate/handler, renderers, config emitters — each removing its entries from the grandfather list.

**○ Promote ADR-017 to Accepted** when the grandfather list is empty and `build-manifest.ts` runs the D4 screen green over the consolidated catalog — i.e. the rule has been applied to every violation it was authored to describe, not merely stated. *(Gate type: adoption-confirmation, per [PROMOTION.md](PROMOTION.md) — the decision is a contract-and-tooling choice, and its test is that real framework work consumes it without friction. Design-completeness is deliberately **not** used: an ADR whose thesis is that unenforced doctrine does not hold cannot legitimately gate itself on "the doctrine is authored.")*

## References

- [Skill-catalog consolidation study, 2026-07-27](../studies/2026-07-27-skill-catalog-consolidation.md) — §1.2 (Tier-1 at 93.9 %), §3 (the 39), §5 (the clause), §6 (burn-down sequencing)
- [ADR-009](ADR-009-skill-taxonomy.md) §1 (the two-question discriminator), §Design-constraint 2 (the pattern promotion test this generalizes), §Design-constraint 6 (*earn structure from observed pressure*)
- [ADR-005](ADR-005-prompt-cache-strategy.md) (Tier-1 prefix), [ADR-003](ADR-003-scripting-language.md) (deterministic → script, D-constraint 4), [ADR-006](ADR-006-implementation-bridge.md) (bridge layer — Wave A's 22 renderers), [ADR-007](ADR-007-integration-layer.md) / [ADR-011](ADR-011-planning-as-skills.md) (the out-of-scope populations, D6)
- [`tests/governance-clarification-doctrine.test.ts`](../../tests/governance-clarification-doctrine.test.ts) — the interim control, its self-stated retirement condition, and the 6-vs-7 asymmetry of D-constraint 3
- [PEVV capability classification, 2026-07-27](../studies/2026-07-27-pevv-capability-classification.md) §4.4 (51 bridge skills occupy no PEVV slot), §5.4 (`sec/` asymmetry; the +317 B instalment)
- [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts), [`build-manifest.ts`](../../specorigin/scripts/build-manifest.ts)

## Amendment history

- **2026-07-27** — Initial draft (Draft). Admission clause (D1–D2), parameterization-preserves-identity (D3), frontmatter screen with the heading-identity trap recorded as rejected (D4), closed grandfather list with monotonic burn-down (D5), scope limited to `kind: capability` (D6).
- **2026-07-27 (§Context re-led; token argument superseded by [ADR-018](ADR-018-tier-1-membership.md))** — No change to the decision (D1–D6), the clause, the screen, or the gate. As first written, §Context led with Tier-1 budget pressure (93.9 %, ~25 skills to CI failure). Tier-1 remediation, worked out the same day, removes it: compacting the manifest to the shape ADR-005 already declares is **conformance** (~55 %, no ADR), and [ADR-018](ADR-018-tier-1-membership.md)'s profile slicing reaches ~37.5 % — after which catalog size has **no** per-run token cost and the budget gate stops constraining growth. §Context now leads with the two arguments that survive it: the 13 duplicated gate surfaces as a logged governance-bypass risk (assessment §4), and the comprehension cost of 39 undifferentiated skills. The token argument is retained as argument 3 **with its own expiry stated inline**, rather than silently corrected — a reader should be able to see that the ADR's original headline number was removed on purpose and by whom. Alternative F reclassified from *deferred* to *drafted*; the Positive consequence claiming this ADR decouples growth from Tier-1 pressure corrected to attribute that to ADR-018. **Net effect on this ADR: unchanged rule, lower priority, more durable rationale.**
