# Tier-1 remediation — execution plan

> **CLOSED 2026-07-27 — shipped in `v0.11.0`.** All work packages complete except **WP-T5b**, deliberately deferred with a named trigger and tracked as [issue #3](https://github.com/promptware-works/SpecOrigin/issues/3).
>
> **Outcome: Tier 1 123,137 B (93.9 %) → 63,020 B (69.9 % of a budget tightened 128 KB → 88 KB).** Headroom ~25 skills → ~215.
>
> | WP | Result |
> | --- | --- |
> | T8 | ADR-005 describes what it does; no assembler needed or possible on harness paths |
> | T4 | 8 broken `binds_to` fixed (3 found in the resolved profile, 8 across all fragments); validator in CI |
> | T1/T2/T3 | Cross-scope manifest 56,186 B → 4,728 B; 93.9 % → 54.8 % |
> | T6 | Membership conformance gate — both failure directions negative-tested |
> | T5a | Profile tier split; 54.8 % → 48.1 % |
> | T7 | Budget → 88 KB with an 85 % warning threshold |
>
> Two findings outlived the plan: the NIST SSDF fragment's entire security-test surface was **inert** (bound to a skill that never existed), and `arch/tool-authority-matrix` never needed authoring because `arch/agent-topology` already covered it. The §2 value analysis stands as the reason **not** to do T5b now.

> **Status legend** — ✅ DONE · ◐ PARTIAL · ⏸ DEFERRED (blocker named) · ⛔ OBSOLETE · ⬜ OPEN

- **Date:** 2026-07-27
- **Status:** **Closed** — see the banner above
- **Type:** execution plan (dependency-ordered work packages)
- **Binds:** [ADR-018](../decisions/ADR-018-tier-1-membership.md) (Tier-1 membership, Draft) — provides the **conformance work item** its D1, Implementation notes, and Adoption-plan Phase 1 reference but which no plan currently carries
- **Related:** [ADR-005](../decisions/ADR-005-prompt-cache-strategy.md) (the declaration being conformed to) · [ADR-017](../decisions/ADR-017-skill-admission-rule.md) (whose Tier-1 urgency argument WP-T1 dissolves) · [planning-effort plan](2026-07-26-planning-effort-execution-plan.md) (the competing lever — see §2)
- **Prefix:** `WP-T*`, to avoid collision with `WP-E*` (planning effort) and `WP-R*` (findings remediation)

Each work package is independently shippable, lands on `develop` via its own branch, full `npm run ci` green, bootstrap lock recomputed where canonical files change.

## 1. Measured baseline (verified at HEAD, 2026-07-27)

```text
total  = 123,137 bytes (~30,784 tokens, 93.9 % of budget)
budget = 131,072 bytes
  56,186 B (45.6 %)  specorigin/skills/MANIFEST.md      ← 19,861 B of it is pipe padding
  29,173 B (23.7 %)  specorigin/orchestrator/orchestrator.md
  30,226 B (24.5 %)  four effective profile JSONs
   7,552 B ( 6.1 %)  project.yaml + specorigin.yaml
```

Headroom **7,935 B**. At the measured ~317 B per added skill, that is **≈ 25 skills to CI failure**.

## 2. Why this work — and why *less* of it than ADR-018 projects

**Answering the question honestly changes the scope, so it comes first.**

### 2.1 The token value is real but modest — ~10 % of run cost

Costed against the observed run (25 dispatches; Opus 5 at $5/$25 per MTok, cache write 1.25×, cache read 0.1×):

| Line | Today | After WP-T1–T3 | After WP-T5 |
| --- | --- | --- | --- |
| Tier-1 tokens | 30,784 | ~18,175 | ~12,303 |
| Cache-creation cost / run (25 dispatches) | **$4.81** | **$2.84** | **$1.92** |
| Share of the ~$28 total run cost | 17 % | 10 % | 7 % |

So the conformance phase saves ~**$2/run (7 %)** and the profile phase a further ~**$0.9/run (3 %)**.

> **The arithmetic above is model-dependent — the direction is not.** It inherits ADR-018's *per-dispatch cache-write* model (prefix re-sent and re-written on each of 25 dispatches). Because no assembler exists (§2.5), the real shape is likely different: the manifest reaches the conductor's context via a **tool read** and is then re-paid as **cache-read per turn** — on the 174-turn observed run that is ~$1.22 for the manifest alone, not the larger per-dispatch write figure. Under either model the answer lands in **single-digit dollars per run**, and §2.3's conclusion — that headroom, not cost, is the reason to ship — holds under both. Do not quote the table as a measurement; it is a bound.

### 2.2 It is *not* a speed lever — say so plainly

Prefill of 30,784 vs 12,303 tokens is roughly 6.2 s vs 2.5 s per cold dispatch. Across 25 dispatches that is **~90 seconds against a 3.10 h critical path — 0.8 %.** Anyone justifying this work on reaction time is mis-selling it. The wall-clock lever is [WP-E8](2026-07-26-planning-effort-execution-plan.md) (one skill is 30 % of the critical path), not this.

### 2.3 The real value is unblocking catalog growth

At 25 skills of runway, the constraint is not cost — it is that **the framework cannot grow**. [ADR-017](../decisions/ADR-017-skill-admission-rule.md) proposes consolidation and the promptware study proposes ~16 new skills; both are gated by a CI failure roughly one wave away. WP-T1 buys **~180 skills of runway**. That, not the $2, is why this ships.

### 2.4 The competing lever is 6× larger, and it erodes the case for WP-T5

[ADR-015](../decisions/ADR-015-planning-effort.md)'s effort tiers target 23 actions → ≤ 5. Applied to the same run *without touching Tier 1 at all*:

- 5 dispatches × 30,784 tokens = **$0.96** cache creation — a $3.85 saving, **more than both Tier-1 phases combined**
- and 78 % fewer conductor turns, which also shrinks the 28.4 M cache-read line — the largest single cost in the run at ~$14

**The two compose multiplicatively, and that is the problem for WP-T5.** Once plans are 5 actions instead of 23, the profile slicing saves 5 × (30,784 − 12,303) ≈ 92 k tokens ≈ **$0.58/run**, down from $0.92 — against a work package that makes `binds_to[]` load-bearing, adds a resolver script, and carries an incidental-receipt regression risk.

**Conclusion: WP-T1–T4 and T6 are worth doing now. WP-T5 should be re-decided after ADR-015 lands, not scheduled ahead of it.** §6 sequences accordingly.

### 2.5 There is no assembler, none is needed, and the tiers are a stability discipline

`cache_control` appears nowhere in the `specorigin/` runtime; the sole hit is a field definition in `ContextArchitecture.schema.yaml`. That is **not a gap to close.** It is structural, and the reason matters enough to state as doctrine:

**`cache_control` is an API-request construct, and SpecOrigin never builds the request.** SpecOrigin is promptware — an orchestrator agent definition plus `SKILL.md` files, executed by Claude Code or Copilot Agent Mode. The *harness* owns the `system` / `messages` array and applies its own caching. There is nowhere for the framework to place a breakpoint.

What the framework *does* control is **content stability and ordering** — which is exactly what harness-side prefix-match caching rewards. So ADR-005's three tiers are best read as a **stability classification**: which content may change how often, and therefore what must sit before what. Not vacuous, and already enforced:

| Mechanism | Asserts | Status |
| --- | --- | --- |
| [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) | the run-stable set's **size** | exists |
| ADR-018 D5 / **WP-T6** | the run-stable set's **membership** | this plan |

Those two are the real mechanism. They work without breakpoints, and they are what make WP-T1 worth doing.

#### The measurement design already accounts for this

[`measurement/tally-transcript.ts`](../../measurement/tally-transcript.ts) states it in its header: *"Phase 1 measurement (Max-Pro / Claude-Code-resident path): **both arms run inside Claude Code**."* Both arms in the same harness makes harness-side caching a **controlled variable**, not a confound — so [ADR-005](../decisions/ADR-005-prompt-cache-strategy.md)'s ≥ 30 % gate is measurable on that path with no assembler. Fixing `tally-transcript.ts` ([WP-R5](2026-07-26-findings-remediation-plan.md)) is the actual prerequisite, not building one.

The **API-key** path is the asymmetric one: [`measurement/baseline/run.ts`](../../measurement/baseline/run.ts) places a real `cache_control` block for the baseline arm, and no SpecOrigin-side equivalent exists because SpecOrigin has no direct-API implementation. Its line 2047 comment — *"both the baseline and the SpecOrigin path operate under the same `cache_control` wiring"* — is **true on the transcript path and false on this one**. WP-T8 corrects it.

#### Where an assembler *would* be required

| Surface | Needed? |
| --- | --- |
| Claude Code / Copilot — the product path | **No** — the harness owns the request |
| MCP server ([`mcp-server.ts`](../../specorigin/scripts/mcp-server.ts)) | **No** — a tool server; the client owns the request |
| Transcript measurement path | **No** — both arms in-harness |
| API-key measurement path | Only to gate *there* — and it would validate an architecture the product does not run |
| A future headless / direct-API runner | **Yes** — but no ADR proposes one |

**The live risk is the opposite of a gap:** ADR-005 reads as though it configures the API, so a reader may build an assembler that is neither needed nor placeable. WP-T8 closes that by making the ADR describe what it does.

---

## 3. Work packages

### WP-T1 — Manifest conformance *(small–medium; the whole point)*  ·  ✅ **DONE** — manifest 56,186 → 4,728 B

Restore the cross-scope `MANIFEST.md` to ADR-005's declared Tier-1 content: **planners + one summary line per scope**. Per-scope slices (Tier 2) keep full descriptions, unchanged.

1. **`build-manifest.ts`** — emit the cross-scope file as 8 planner rows + 8 scope summary lines. Per-skill rows continue to be generated **into the per-scope slices only**.
2. The file remains generated and committed; nothing is deleted from the repo (ADR-018 design constraint 4).

- **Deliverables:** the generator change + regenerated manifests.
- **Gate:** `npm run ci` green; `validate:tier1-budget` reports **≤ 56 %**; cross-scope `MANIFEST.md` ≤ 6,000 B.
- **Depends on:** nothing.
- **Effect:** 56,186 B → ~5,750 B. Tier 1 **93.9 % → ~55.5 %**.
- **Risk:** an unknown consumer of the cross-scope per-skill rows. **Mitigation:** grep the emitted `.claude/` and `.github/` trees as well as canonical sources before removal. ADR-018 establishes the two known readers are covered — planners use their slice, and `validate-consumes-dag.ts` validates references at build time.

### WP-T2 — `orchestrator.md` step 1 claims only what it uses *(small)*  ·  ✅ **DONE**

§Your-loop step 1 says *"Identify available planning skills (`<scope>/plan`) and work skills."* Work-skill selection belongs to planners ([ADR-011](../decisions/ADR-011-planning-as-skills.md)). Amend to claim planner identification only.

- **Gate:** CI green; `validate:tier1-budget` recorded in the PR.
- **Depends on:** WP-T1 (the sentence describes what T1 changes).
- **Effect:** small byte saving; the point is doctrine matching the file.

### WP-T3 — Collapse pipe padding in the generator *(small)*  ·  ✅ **DONE**

Markdown table alignment is **19,861 B in the cross-scope file and 19,389 B across the eight Tier-2 slices** — whitespace carrying no information.

- **Note:** WP-T1 subsumes the Tier-1 half. The residual value is **Tier 2** — 19,389 B off the per-planner prefix, which is re-read once per planner per run.
- **Gate:** CI green; no rendered-content diff other than whitespace.
- **Depends on:** nothing (independent of T1; do it in the same generator change if convenient).

### WP-T4 — Resolve the three unresolvable `binds_to` targets *(small; blocks WP-T5)*  ·  ✅ **DONE** — 8 broken `binds_to` fixed, validator in CI

Verified at HEAD: **3 of 40 `binds_to` targets do not resolve to a skill.** ADR-018 D3's corollary makes each a hard error, so Phase 2 cannot land until they are settled.

| Target | Bound by | Resolution |
| --- | --- | --- |
| `sec.governance-check` | `P-SOLO-006` (**must**) | **Remove the binding.** The skill deliberately does not exist and, since `b968ead`, its existence *fails CI*. There is no valid way to satisfy this binding |
| `arch.tool-authority-matrix` | `P-ATU-001` (**must**), `P-MULTI-006` (**must**) | **Decision required** — author the skill, or fold into `arch/interface-contract` (the promptware study's own suggestion) and re-point the bindings |
| `re.refusal-boundaries` | `P-ATU-007` (should) | **Decision required** — author, or drop the binding until authored |

- **Also:** ADR-018 D3 should distinguish *unresolvable-because-unauthored* (a catalog gap; error is correct) from *unresolvable-because-prohibited* (a principle-authoring defect; the binding must go). As written it collapses both, and the `sec.governance-check` case has no satisfying fix under the current wording.
- **Gate:** all 40 `binds_to` targets resolve; a validator asserts it.
- **Depends on:** nothing. The `P-SOLO-006` line is correct today and can ship alone.

### WP-T5 — Profile slicing (ADR-018 D2–D4) *(large; re-decide after ADR-015 — see §2.4)*  ·  ◐ **PARTIAL** — T5a done (54.8 → 48.1 %); **T5b ⏸ DEFERRED**, re-decide after ADR-015 ([#3](https://github.com/promptware-works/SpecOrigin/issues/3))

`defaults` → Tier 3, `references` + `__resolution_chain` off the model surface, `principles` → Tier 3 via `binds_to[]`, global remainder stays.

1. `resolve-project-profiles.ts` — emit Tier-1 remainder and Tier-3 sliceable content as separate `_context/` artifacts; update `cache_boundaries.tier_1.files[]`.
2. `resolve-skill-context.ts` (new) — wraps `readProfileSection`, adds `binds_to[]` resolution with the empty-means-global fallback.
3. Validator — hard error on unresolvable bindings.

- **Gate:** ADR-018's own — a full run on the sliced assignment with **no skill missing profile context it received pre-change** (run the incidental-receipt diff).
- **Depends on:** **WP-T4** (hard), and a **go/no-go against ADR-015's status** (§2.4).
- **Effect:** Tier 1 ~55.5 % → ~37.5 %.
- **Risk:** `binds_to[]` becomes dispatch-affecting; incidental-receipt regression is silent. Both are ADR-018 §Consequences; neither is mitigated by this plan.

### WP-T6 — Membership conformance test (ADR-018 D5) *(small; the durable half)*  ·  ✅ **DONE** — both failure directions negative-tested

Assert Tier-1 **membership** against ADR-005's declared set as amended. `validate-tier1-budget.ts` asserts size only — which is precisely why a 157-row catalog sat in a slot declared for *"planners + scope summary lines"* without failing anything.

- **Gate:** the test fails when a content class absent from the declared list is added, and when a declared class appears in a shape the declaration does not admit.
- **Depends on:** WP-T1 (pin the post-conformance set). Can precede WP-T5 and be extended by it.
- **Why it ranks above WP-T5:** T1 removes ~50 KB once; **T6 is what stops the next 50 KB accumulating unseen.**

### WP-T8 — Make ADR-005 describe what it actually does *(small; ship early — it prevents work)*  ·  ✅ **DONE**

ADR-005 is written as though it configures the API: *"each adds one cache `cache_control` breakpoint at the position where the next-tier content begins."* On every path the product runs, it cannot (§2.5). The cost of leaving this is not a wrong document — it is that **someone builds an assembler that has nowhere to attach.** This WP is cheap and prevents that.

1. **Amend [ADR-005](../decisions/ADR-005-prompt-cache-strategy.md)** — an amendment-history entry plus a §Runtime-mapping correction stating that on harness-resident paths the tier assignment is a **stability-and-ordering discipline**, enforced by `validate-tier1-budget.ts` (size) and the WP-T6 membership test, not by `cache_control` placement. Explicit breakpoints apply only to the API-key measurement arm. The three-tier *structure* is unchanged — only the claim about how it is realised.
2. **Pin the Phase-1 gate to the transcript path** in ADR-005 §Adoption-plan step 5: both arms in-harness ([`tally-transcript.ts`](../../measurement/tally-transcript.ts)), making harness caching a controlled variable. Name [WP-R5](2026-07-26-findings-remediation-plan.md) (tally-transcript repair) as the real prerequisite.
3. **Correct [`measurement/baseline/run.ts`](../../measurement/baseline/run.ts):2047** — the *"both … operate under the same `cache_control` wiring"* comment is true on the transcript path and false on the API-key path it annotates.

- **Deliverables:** the ADR amendment + the source-comment fix.
- **Gate:** review only; no CI surface. `npm run ci` green (comment-only code change).
- **Depends on:** nothing.
- **Why early:** it is the cheapest item in the plan and the only one that stops speculative work.

### WP-T7 — Re-tune `BUDGET_BYTES` *(small; last)*  ·  ✅ **DONE** — budget → 88 KB with an 85 % warning threshold

After the landed phases, a gate with 2.7× headroom stops being a gate — which is how this reached 93.9 % unnoticed. Re-set the constant to restore a meaningful margin over the achieved figure.

- **Depends on:** whichever of T1/T5 have landed. **Do not** run this before them (ADR-018 Alternative D: raising the budget on contact converts a working control into a ratchet).

---

## 4. Consequence inventory

| Surface | Change | WP |
| --- | --- | --- |
| `build-manifest.ts` | cross-scope emission shape; padding collapse | T1, T3 |
| `specorigin/skills/MANIFEST.md` | 56,186 B → ~5,750 B (generated) | T1 |
| `specorigin/skills/*/MANIFEST.md` | padding collapsed (generated) | T3 |
| `orchestrator.md` §Your-loop step 1 | claims planner identification only | T2 |
| profile YAML (`P-SOLO-006` et al.) | `binds_to[]` corrections | T4 |
| `resolve-project-profiles.ts` | Tier-1/Tier-3 artifact split | T5 |
| `resolve-skill-context.ts` | **new** | T5 |
| `validate-tier1-budget.ts` | unchanged in kind; constant re-tuned | T7 |
| Membership conformance test | **new** | T6 |
| `bootstrap.lock.json` | recompute wherever canonical files change | T1, T4, T5 |
| [ADR-005](../decisions/ADR-005-prompt-cache-strategy.md) | amendment: tiers are a stability discipline, not `cache_control` placement; Phase-1 gate pinned to the transcript path | **T8** |
| [`measurement/baseline/run.ts`](../../measurement/baseline/run.ts):2047 | comment corrected — parity claim is false on the API-key path | **T8** |
| [ADR-018](../decisions/ADR-018-tier-1-membership.md) | amendment recording the `binds_to` finding | T4 |
| [ADR-017](../decisions/ADR-017-skill-admission-rule.md) | Tier-1 urgency argument dissolved once T1 lands | on T1 merge |

## 5. Priority — against the rest of the open work

| Rank | Item | Rationale |
| --- | --- | --- |
| **P1** | **WP-T1 + T3** | Cheap, no ADR, and the only thing standing between the catalog and a CI failure ~25 skills away. Not the token lever — the *growth* lever |
| **P1** | **WP-T4** (`P-SOLO-006` line) | Provably wrong today; one line; blocks WP-T5 |
| **P1** | **WP-T8** | Cheapest item here, and the only one that *prevents* work — an assembler nobody can place (§2.5) |
| **P2** | [WP-E8](2026-07-26-planning-effort-execution-plan.md) per-skill budgets | Largest wall-clock lever — one skill is 30 % of the critical path. Unblocked |
| **P2** | [ADR-014](../decisions/ADR-014-dependency-modes-and-coverage.md) + [ADR-015](../decisions/ADR-015-planning-effort.md) | Largest token lever by ~6× (§2.4). Everything else is proportional to plan length |
| **P3** | **WP-T6** | Durability. Cheap once T1 lands, and it is what makes T1 stick |
| **P3** | **WP-T2** | Doctrine hygiene; rides along with T1 |
| **P4** | **WP-T5** | Contingent value (§2.4). Re-decide after ADR-015 |
| **P4** | **WP-T7** | Only meaningful once the phases above have landed |

## 6. Suggested order

| Order | WP | Rationale |
| --- | --- | --- |
| 1 | **WP-T8** | Doc + one comment. Stops speculative assembler work before anyone starts it |
| 2 | **WP-T4** (`P-SOLO-006` only) | One line; ships alone; unblocks later work |
| 3 | **WP-T1 + WP-T3 + WP-T2** | One generator change plus the doctrine sentence. 93.9 % → ~52 % |
| 4 | **WP-T6** | Pin the corrected membership before anything else can drift into it |
| 5 | *(decision)* | WP-T4's two remaining bindings: author, fold, or drop |
| 6 | *(gate)* | **Re-decide WP-T5 against ADR-015's status** — §2.4 |
| 7 | **WP-T5**, if still justified | Tier 1 → ~37.5 % |
| 8 | **WP-T7** | Restore the gate's margin |

**Not before ADR-005's Phase-1 measurement.** ADR-018 D6 is right and applies to this plan: the ≥ 30 % gate must not fire against a prefix about to be halved. Orders 1–4 land first — and per WP-T8 the gate's real prerequisite is [WP-R5](2026-07-26-findings-remediation-plan.md), not an assembler.

## 7. Open items

1. ~~**No assembler**~~ — **resolved 2026-07-27 (§2.5).** None is needed: `cache_control` is an API-request construct and SpecOrigin never builds the request, on any path the product runs. The tiers are a stability discipline enforced by the size and membership gates; the Phase-1 comparison runs both arms in-harness, so caching is controlled. WP-T8 makes ADR-005 say so. **Residual:** the per-dispatch cost model in §2.1 was inherited from ADR-018 and is probably the wrong shape — worth one measurement against a real run before anyone quotes it.
2. **WP-T4's two open bindings** — author `arch/tool-authority-matrix` and `re/refusal-boundaries`, fold them, or drop the bindings. The promptware study §168 already suggests folding the first into `arch/interface-contract`.
3. **ADR-018 D3's error taxonomy** — unresolvable-because-unauthored vs unresolvable-because-prohibited need different remedies (WP-T4).
4. **Does WP-T5 survive ADR-015?** Scheduled as a decision at order 5 rather than assumed either way.
