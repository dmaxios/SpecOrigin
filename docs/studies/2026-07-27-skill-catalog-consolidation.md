# Skill-catalog consolidation — what 171 skills actually cost, and which ones are one skill wearing many names

- **Date:** 2026-07-27
- **Type:** catalog economics + redundancy analysis (all 171 `SKILL.md` files, the cross-scope manifest, and the Tier-1 prefix)
- **Question:** The catalog is at 171 skills and grows monotonically. Do we need all of them? What is the actual token cost of the count, and which skills are separations that earn their keep versus near-duplicates that do not?
- **Amended:** 2026-07-27 — §6.1 added and open item 3 resolved; the token half of the verdict below is **superseded by [ADR-018](../decisions/ADR-018-tier-1-membership.md)**. See the amendment note.
- **Verdict:** **The count is a real problem, but not for the reason it appears to be — and the cheapest fix is not a merge.** The Tier-1 cache prefix sits at **93.9 % of its own CI budget**, and the cross-scope manifest is **45.6 %** of that prefix; at ~307 bytes per row there is headroom for **~25 more skills** before [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) fails CI. But **37 % of that manifest is markdown table alignment whitespace** — 20,906 bytes of padding that a one-line change to the generator removes, freeing more budget than merging a dozen skills would. Beyond that, **39 skills are parameter variants of 4 skills** (22 `render-*`, 8 deterministic config emitters, and 13 gate/handler clones, collapsing to `core/render`, `dev/emit-config`, `core/governance-check`, and `core/clarification-handler`), taking the catalog to **132** — and the gate/handler family is already logged as a *security* liability, not a hygiene one. The separation the question names as suspect — `extract-requirements` vs `render-requirements-doc` — is the one this study defends.

  > **Amendment, 2026-07-27.** The verdict as written was *"a real and near-term-forcing problem."* Investigating open item 3 dissolved the forcing half — and revised §1.3's claim that the cheapest fix is the padding. **ADR-005's tier diagram already declares the manifest's Tier-1 content as *"planners + scope summary lines"***, so the 157-row catalog loaded today is *drift from a decision already made*, and compacting it is conformance needing no ADR (→ ~55 %). [ADR-018](../decisions/ADR-018-tier-1-membership.md) then slices the profile payload, which ADR-005 genuinely does declare in full (→ **37.5 %**). **§1's measurements stand as measurements of the state that prompted this study**; what changes is that they no longer imply a deadline, and that the manifest half was never a decision to make. The redundancy findings (§2–§5) are untouched — they never depended on the token argument. Read §6 for *what* to merge and **§6.1 for the order**.
- **Binds:** [ADR-018](../decisions/ADR-018-tier-1-membership.md) (resolves open item 3; supersedes §6's ordering) · [ADR-017](../decisions/ADR-017-skill-admission-rule.md) (the admission rule §5 proposes) · [ADR-005](../decisions/ADR-005-prompt-cache-strategy.md) (Tier-1 prefix) · [ADR-009](../decisions/ADR-009-skill-taxonomy.md) §1 (the two-question discriminator §5 extends) · [ADR-006](../decisions/ADR-006-implementation-bridge.md) (bridge layer) · [PEVV study §4.4](2026-07-27-pevv-capability-classification.md) (51 bridge skills occupy no PEVV slot) · [`tests/governance-clarification-doctrine.test.ts`](../../tests/governance-clarification-doctrine.test.ts) (the interim mitigation this study proposes to retire)

---

## 1. The cost model, measured

Before deciding what to cut, establish what the count costs. The intuition that "170 skills means 170 skills' worth of tokens" is wrong, and the way it is wrong changes which lever to pull.

### 1.1 Three load points, only one of which scales with the count

| Load point | Reads | Size | Scales with catalog size? |
| --- | --- | --- | --- |
| `@orchestrator`, **every model call in a run** | cross-scope [`MANIFEST.md`](../../specorigin/skills/MANIFEST.md), inside the Tier-1 prefix | 56,186 B ≈ 14.0 K tokens | **yes, linearly** |
| scope planner, once per engaged scope | per-scope slice, e.g. [`re/MANIFEST.md`](../../specorigin/skills/re/MANIFEST.md) | 387–1,035 words | only within its scope |
| dispatch, once per action | one `SKILL.md` body | mean ~700 words | no — scales with **plan length** |

Bodies are lazy: [`orchestrator.md:25`](../../specorigin/orchestrator/orchestrator.md#L25) — *"Do not read individual skill files until needed."* The 119,530-word body corpus is therefore **not** a per-run cost. Per-run body cost is `actions × ~700 words`, which the [plan-size study](2026-07-26-plan-size-and-runtime-analysis.md) already owns.

So exactly one artifact makes the catalog size expensive: the cross-scope manifest — and it is the worst possible one, because ADR-005 puts it in the Tier-1 prefix carried by *every* model call in a run.

### 1.2 The Tier-1 prefix is at 93.9 % of budget

Measured by [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) at HEAD:

```text
total  = 123,137 bytes (~30,784 tokens, 93.9 % of budget)
budget = 131,072 bytes (~32,768 tokens)
  56,186 B (45.6 %)  specorigin/skills/MANIFEST.md
  29,173 B (23.7 %)  specorigin/orchestrator/orchestrator.md
  14,354 B (11.7 %)  tech-profile-effective.json
   6,463 B ( 5.2 %)  delivery-profile-effective.json
   5,129 B ( 4.2 %)  audience-profile-effective.json
```

| Quantity | Value |
| --- | --- |
| Remaining headroom | **7,935 bytes** |
| Mean manifest row | **307 bytes** |
| **Skills until CI fails** | **~25** |

The PEVV study already recorded one instalment of this: authoring `sec/clarification-handler` moved the prefix 93.7 % → 93.9 % for **+317 B of manifest row** ([§5.4 *Resolution*](2026-07-27-pevv-capability-classification.md)). That is the mechanism operating in the open. At the catalog's observed growth rate the gate fails within the next scope expansion, and the failure mode is not gradual — it is a red CI on the commit that adds the 24th skill.

**This is the honest form of the concern.** Not "170 skills is a lot of tokens" but: *the framework has a hard, self-imposed, per-model-call budget, the catalog owns half of it, and the catalog has one direction of travel.*

### 1.3 The largest single reduction is not a merge

Decomposing the 56,186-byte manifest:

| Component | Bytes | Share |
| --- | --- | --- |
| Table rows — **alignment whitespace** | **20,906** | **37.2 %** |
| Table rows — content | 32,438 | 57.7 % |
| Non-table prose (header, update protocol) | 2,842 | 5.1 % |

[`build-manifest.ts`](../../specorigin/scripts/build-manifest.ts) pads every cell to the width of the widest cell in its column. Because one 293-character description (`ux/conversation-design`) sets the column width, **every one of the 158 rows pays for it**: rows range 238–353 bytes where the content justifies far less. GitHub-flavoured markdown renders an unaligned table identically to an aligned one.

**Dropping alignment padding frees ~20.9 KB — 5,200 tokens, 16 percentage points of budget — from a change to one generator function, with no architectural risk and no effect on any skill.** Merging 38 skills frees ~11.7 KB. The padding fix is larger, cheaper, and reversible.

A second, independent lever sits alongside it: descriptions total 27,058 characters across 171 skills (mean 158, max 293). The long tail is prose that belongs in the `SKILL.md` body's *When to Use*, not in a discovery row. Capping descriptions at ~120 characters would cut a further ~5 KB **and** collapse the padding multiplier at the same time.

> **Finding 1.** The manifest is 37 % whitespace. Fix the generator before touching the catalog. Ordering matters: consolidating first spends architectural risk to buy budget that formatting gives away for free.

---

## 2. The separation the question names is the one to keep

The prompting example — *"extract requirements / render requirements: do we really need this separation?"* — is worth answering directly, because it is the pattern the rest of this study attacks and the instance where it does not apply.

| | [`re/extract-requirements`](../../specorigin/skills/re/extract-requirements/SKILL.md) | [`re/render-requirements-doc`](../../specorigin/skills/re/render-requirements-doc/SKILL.md) |
| --- | --- | --- |
| Produces | `requirements.json` (schema-validated) | `requirements.md` (IEEE 29148 sections) |
| Consumed by | ≥ 5 downstream `re/*`, `arch/*`, `qa/*` skills | nobody — terminal, `promotes_to: requirements` |
| Also consumes | — | `buc-set.json`, `defects.json` |
| Dispatch | *heavy* — subagent, 200 K input cap | *inline* — templated transform |

Three reasons the merge is wrong:

1. **The `consumes:` sets are incompatible.** `render` reads `buc-set.json` and `defects.json` — artifacts that do not exist when extraction runs. A merged skill either blocks extraction on validation, or regenerates the document on every extraction re-run. Both are worse than the split.
2. **The dispatch economics differ by an order of magnitude.** Merging forces the cheap inline transform to inherit the heavy subagent contract.
3. **The audiences differ.** One output is machine-consumed and schema-pinned; the other is sponsor-facing prose. Coupling their lifecycles means a wording change to the document invalidates a machine artifact's provenance.

Structured artifact → human deliverable is a genuine pipeline-stage boundary. The defect is not that `render` exists. It is that **`render` exists 22 times** (§3.1).

> **Finding 2.** `extract` vs `render` passes both admission clauses of §5. It is not the redundancy; it is the shape the redundancy imitates.

---

## 3. Where the redundancy actually is

### 3.1 The `render-*` family — 22 skills, one algorithm

Every `render-*` skill is the same function: *consume JSON → apply template → emit `.md`/`.mmd` + `manifest.json`*. They differ only in template content.

| Property | Value |
| --- | --- |
| Count | **22** (`arch` 5, `pm` 5, `re` 5, `ux` 6, `sec` 1) |
| `exec: deterministic` | 5 — `render-gantt`, `render-dependency-graph`, `render-er-diagram`, `render-ia-tree`, `render-state-diagrams` |
| `exec: llm` | 17 |
| Carry `promotes_to:` | 22 of 22 |
| **Consumed by another skill** | **1 edge in 22** |

The `consumes:`-graph check is the decisive evidence. Scanning every `consumes:` block in the catalog for a `render-*` artifact returns exactly one hit:

```text
ux/render-clickdummy:  consumes: ux/render-wireframes/manifest.json
```

**The render family is a set of terminal nodes with one intra-family edge.** Nothing outside it depends on any render output; they exist to feed `promotes_to`. That makes the merge DAG-safe — the single intra-family edge becomes an ordering constraint between two templates of the same skill, which the plan already expresses.

The 5 deterministic ones are the sharper case: a pure function of its inputs, per ADR-009 §1's own `exec` question, **should not be an LLM-dispatched skill at all**. [`pm/render-gantt`](../../specorigin/skills/pm/render-gantt/SKILL.md) is 438 words of prose describing a Mermaid `gantt` string template.

**Proposal.** One `core/render` capability + 22 templates in `specorigin/templates/render/`. Preserve the render *identities* as template ids so nothing churns downstream:

```yaml
- skill: core/render
  parameters: { template: re/requirements-doc }
```

`promotes_to` mappings, artifact paths (`<run-dir>/re/render-requirements-doc/…` keyed off the template id), and planner output shape all survive. **Saves 21 skills, ~6.4 KB of manifest, ~16 K words of body corpus.**

### 3.2 Deterministic config emitters — 8 skills, one shape

| Skill | Scope |
| --- | --- |
| `emit-ci-config`, `emit-lint-config`, `emit-test-config`, `emit-review-config`, `emit-dependency-config`, `emit-observability-config` | `dev` |
| `emit-regression-config` | `qa` |
| `emit-a11y-test-config` | `ux` |

All 8 are `exec: deterministic`, all share the identical six-section skeleton, and all do *read policy artifact → write config file*. They differ in which file. → **one `dev/emit-config` with a target parameter. Saves 7.**

Two neighbours are `exec: deterministic` but generate substantive content and should be assessed individually, not folded in: `dev/emit-error-templates` and `sec/emit-policy-as-code` (OPA/Rego generation).

### 3.3 The gate/handler clones — 13 skills, and a logged security liability

`<scope>/governance-check` × 6 and `<scope>/clarification-handler` × 7. Measured overlap: `re/governance-check` and `ux/governance-check` share 36 of 92 lines *verbatim*, and the procedure is identical throughout — the deltas are scope names, artifact paths, and the methodology citation line.

This family is **already on the record as a security problem**, not a hygiene one. From [`tests/governance-clarification-doctrine.test.ts`](../../tests/governance-clarification-doctrine.test.ts), quoting the 2026-05-13 security assessment §4:

> *"14 backdoor surfaces for a governance bypass. A malicious or careless edit to `sec/governance-check` that loosens a gate is harder to spot when it must be visually compared against six near-identical siblings."*

The same file names this study's subject as the pending remedy and itself as the stopgap:

> *"Until the broader text-factoring refactor lands, the security mitigation is structural-drift detection… Out of scope: full text factoring to a single skeleton block (genuine per-scope policy-table differences make that a hygiene refactor, not a one-shot change)."*

So the merge here is not a token optimisation that happens to tidy things up. It is **the retirement condition for an interim control**, and the doctrine test is explicit that it is holding the line meanwhile.

**Two constraints the merge must respect**, or it recreates the bypass surface it is meant to close:

1. **The asymmetry is load-bearing.** `governance-check` is 6 scopes; `clarification-handler` is 7. `sec/` has a handler and deliberately has no gate — `sec/policy-check` is its gate. The doctrine test now asserts this in *both* directions: `sec/governance-check` existing is a CI failure. A merged parent must keep the scope sets distinct, not unify them.
2. **`sec/clarification-handler` carries a scope-specific invariant** ([PEVV §5.4](2026-07-27-pevv-capability-classification.md)): *dismissing a `block`-severity finding does not clear the gate* — it is retained as `accepted_risk` with a named `accepted_by`, severity preserved, still counted by the next `sec/policy-check`. This must be a first-class per-scope policy in the merged skill, not a comment. Flattening it away is precisely the governance bypass the assessment warned about.

**Proposal.** `core/governance-check` + `core/clarification-handler`, with per-scope policy tables in `configs/<scope>/`. **Saves 11 skills**, removes ~9.4 K words of duplicated prose, and converts 13 hand-maintained gate surfaces into 2 code paths + 13 declarative policy files — which is a *strictly* better review surface for the assessment's concern, because a loosened gate becomes a diff in a config table rather than a paragraph edit buried in one of six near-identical documents.

### 3.4 Skeleton drift — fix regardless of any merge

Two incompatible `SKILL.md` structures coexist in the catalog, and the split runs straight through the render family:

| Skeleton | Sections | Users |
| --- | --- | --- |
| Wave A (newer) | *When to Use / Brief sections / Emission procedure / Outputs / Quality gates / Definition of Done* | 16 renderers, 9 of 10 deterministic emitters |
| Older | *When to Use / Prerequisites / Skill Execution / Outputs / Error Handling / Definition of Done* | 6 renderers (all of `arch/render-*`, 3 of `ux/render-*`), `dev/emit-ci-config` |

Normalise before consolidating. A merge that inherits the fork encodes it permanently in the template layer, where it is harder to see and harder to fix.

---

## 4. What not to merge

Half the value of a consolidation study is the boundary it declines to cross.

| Family | Count | Why it stays |
| --- | --- | --- |
| `dev/emit-*` **code** emitters | 11 | Genuinely distinct. `emit-ui` (477 w) and `emit-view` (474 w) look like the strongest merge candidate by size; diffing them shows different `consumes:` (view adds `wireframes.json` + `ia.json`), different brief content, and dispatch on different `target_type`. Buttons/modals vs routes/pages is a real distinction with different quality gates. |
| `integration/*` | 12 | Different auth, idempotency semantics, and ledger entries per target. ADR-007's dry-run/approval contract is per-target. |
| Scope planners (`<scope>/plan`) | 8 | They *are* the ADR-005 scope-cache boundary. Merging destroys the compact-prefix property that keeps planner prompts stable across consultations. Note they are also the fattest bodies (1,139–1,860 words) — a **verbosity** target, not a **count** target. |
| `extract` vs `render` | — | §2. |

---

## 5. The admission rule — stopping the regrowth

The catalog grew to 171 because [ADR-009 §1](../decisions/ADR-009-skill-taxonomy.md)'s two-question discriminator answers *how to classify a skill that exists*, not *whether it should exist*. `render-gantt` and `render-er-diagram` both classify cleanly and correctly under ADR-009; nothing in the taxonomy notices that they are the same skill.

Drafted as **[ADR-017](../decisions/ADR-017-skill-admission-rule.md)** (Draft, adoption-confirmation gate). The clause:

> **Admission.** A skill exists iff it has **both**
> **(i)** a distinct artifact contract — a `produces:` entry that another skill `consumes:`, *or* a distinct `promotes_to:` target; **and**
> **(ii)** a distinct decision procedure.
>
> If two candidates differ only in which template, config, or policy table they fill, they are **one skill with a parameter**.

Applied to the current catalog:

| Family | (i) contract | (ii) procedure | Verdict |
| --- | --- | --- | --- |
| `extract-requirements` vs `render-requirements-doc` | ✅ different | ✅ different | both admitted |
| `render-*` × 22 | ✅ (distinct `promotes_to`) | ❌ identical | **one skill, 22 templates** |
| deterministic config emitters × 8 | ✅ | ❌ identical | **one skill, 8 targets** |
| `governance-check` × 6, `clarification-handler` × 7 | ❌ same shape | ❌ identical | **two skills, 13 policy tables** |
| `emit-ui` vs `emit-view` | ✅ | ✅ | both admitted |

Clause (i) alone is too weak — it admits all 22 renderers. **Clause (ii) is the one doing the work**, and it is the clause ADR-009 does not currently ask.

The sharper framing, which ADR-017 §Context takes as its argument: **ADR-009 already states this rule — for `kind: pattern` only.** §Design-constraint 2's promotion test (*"a pattern earns its existence only if two or more scopes would invoke it"*) governs an axis with **zero** inhabitants, while `kind: capability` has **171** and no admission test at all. The gap is that asymmetry, not a missing principle.

Enforcement is a **frontmatter screen** in [`build-manifest.ts`](../../specorigin/scripts/build-manifest.ts) (ADR-017 D4): identical `exec` + identical `produces:` basename shape + identical `consumes:` arity, excluding pairs already linked in the DAG. One caveat found while drafting and recorded there as a rejected alternative — **do not key the screen on `##`-heading identity.** It discriminates correctly today, and §3.4's skeleton normalization destroys it: once all skills share one skeleton, the check fires on all 171. Frontmatter shape is invariant under that fix; prose structure is not.

---

## 6. Target state and sequencing

| Step | Change | Skills | Manifest Δ | Tier-1 after | Risk |
| --- | --- | --- | --- | --- | --- |
| — | HEAD | 171 | — | **93.9 %** | — |
| **0** | Drop table alignment padding in `build-manifest.ts` | 171 | −20.9 KB | **~78.0 %** | none |
| **1** | Cap descriptions at ~120 chars | 171 | −5 KB | **~74.2 %** | none |
| **2** | Normalise the two skeletons (§3.4) | 171 | 0 | ~74.2 % | none — no behaviour change |
| **3** | Merge gate/handler clones (§3.3) | **160** | −3.4 KB | **~71.6 %** | medium — see the two constraints; retires the doctrine test |
| **4** | Merge `render-*` (§3.1) | **139** | −6.4 KB | **~66.7 %** | medium — template registry, `promotes_to` mapping |
| **5** | Merge deterministic config emitters (§3.2) | **132** | −2.1 KB | **~65.1 %** | low |

**171 → 132**, Tier-1 prefix **93.9 % → ~65 %**, restoring headroom for roughly **150 future skills** where there is now room for 25 — and step 1 makes each future row cheaper than the 307 B this projection assumes.

Step 3 before step 4 despite step 4 being the larger merge: step 3 closes a logged security finding and retires an interim control, and its 13 files are a small, well-pinned surface. Step 4 is bigger but touches `promotes_to` mappings and the promotion path, and benefits from the normalised skeleton landing first.

### 6.1 Superseded by ADR-018 — read the table above for scope, not for priority

> **Amendment, 2026-07-27.** Open item 3 below was resolved the same day, and it invalidates this table's *ordering rationale* while leaving its *content* intact.

Tier-1 remediation splits into two steps of **different kinds**, and only the second is a decision:

| Step | Kind | Tier 1 |
| --- | --- | --- |
| Compact `MANIFEST.md` to ADR-005's declared *"planners + scope summary lines"* (56,186 → ~5,750 B) | **Conformance** — no ADR | 93.9 % → **55.5 %** |
| Slice the profile payload per skill via `binds_to[]` / `defaults` | **Revision** — [ADR-018](../decisions/ADR-018-tier-1-membership.md) | → **37.5 %** |

The first is the finding this study missed. **ADR-005's tier diagram already specifies what the manifest contributes to Tier 1** — planners plus a summary line per scope, not a 157-row per-skill catalog. Restoring that *implements* ADR-005; it was never a decision anyone had to make. Four consequences for the table above:

1. **The `Tier-1 after` column is void.** It attributes budget recovery to consolidation steps that, post-remediation, optimise a file the prefix barely carries.
2. **Steps 0 and 1 lose their purpose.** Removing 20.9 KB of alignment padding and capping descriptions optimise *the manifest as prefix*. Worth doing as hygiene — humans and `spor:list` still read it — but no longer worth doing **first**, nor for tokens. §1.3's *"the cheapest fix is not a merge"* was right; the cheapest fix turned out not to be the padding either.
3. **The sequencing argument inverts.** This section argued the mechanical steps *"deliver two thirds of the total budget recovery"* and *"buy the schedule room in which steps 3–5 can be done … rather than under a red CI."* There is no red CI to outrun. **Step 3 — the gate/handler merge — leads on its own merit**, because the 2026-05-13 assessment §4 bypass surface is the only argument in this study with a clock on it.
4. **Membership, not size, was the missing control.** [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) asserts how *big* Tier 1 is and nothing asserts what is *in* it — which is how a per-skill catalog occupied a slot declared for summary lines without failing anything. ADR-018 D5 adds the conformance test; that, not the one-off compaction, is the durable fix.

Revised order: **3 → 2 → 4 → 5**, with 0 and 1 as untimed hygiene. Step 2 (skeleton normalisation) stays ahead of 4 — a merge that inherits the fork encodes it permanently.

---

## 7. Findings

1. **The manifest is 37 % whitespace.** 20,906 of 56,186 bytes are markdown column alignment, multiplied across 158 rows by a single 293-character description. One generator change frees more Tier-1 budget than merging a dozen skills (§1.3). *Post-ADR-018 this is hygiene for the human-readable manifest, not a budget lever (§6.1).*
2. **The Tier-1 prefix had ~25 skills of headroom** before `validate-tier1-budget.ts` would fail CI, against a catalog that only grows (§1.2). *This is what open item 3 chased and Tier-1 remediation removed — 55.5 % by conformance, 37.5 % with [ADR-018](../decisions/ADR-018-tier-1-membership.md)'s profile slicing. Retained as the observation that motivated the investigation, not as a live constraint.*
2b. **Half the overrun was never decided by anyone.** The manifest occupied a Tier-1 slot ADR-005 declares as *"planners + scope summary lines"* with a 157-row per-skill catalog. The budget gate measures size, not membership — so drift into a declared slot was invisible (§6.1).
3. **The render family is 22 instances of one algorithm and is DAG-terminal** — exactly one `consumes:` edge among 22, and it is internal to the family (§3.1).
4. **The gate/handler duplication is already a logged security liability**, and the doctrine test that pins it names this refactor as its retirement condition (§3.3).
5. **ADR-009 classifies but does not admit.** Every redundant family in this study is correctly classified under the existing taxonomy. The missing question is *"is this a parameter of an existing skill?"* (§5).
6. **The suspected separation is sound.** `extract` vs `render` differs in `consumes:` set, dispatch economics, and audience (§2).
7. **Two `SKILL.md` skeletons coexist**, split through the render family — drift that a merge would encode permanently (§3.4).

---

## 8. Open items

1. **Does `core/render` belong in the catalog at all**, or is the deterministic subset (5 of 22) better served by a script + template invoked by the planner without a skill row? A `promotes_to`-bearing artifact currently implies a skill; that coupling is worth testing.
2. **Per-scope policy tables for the merged gate** — do they live in `configs/<scope>/` (consistent with the existing config layout) or as frontmatter in a single skill? The security argument favours separate files with independent review; the Tier-1 argument is indifferent because neither is in the prefix.
3. ~~**Is the Tier-1 budget itself the right shape?**~~ — **resolved 2026-07-27, see §6.1.** The budget was fine; **membership was unchecked**. The manifest is drift from ADR-005's declared *"planners + scope summary lines"* → conformance work, no ADR (→ 55.5 %). The profile payload is a genuine membership change → [ADR-018](../decisions/ADR-018-tier-1-membership.md), since **36 of 37 principles carry an explicit `binds_to[]`** and 131 of 171 skills receive none of them (→ 37.5 %). ADR-018 D5 adds the membership conformance test the framework lacked. As anticipated here, this makes §6's savings a bonus rather than the point — and removes the token argument from [ADR-017](../decisions/ADR-017-skill-admission-rule.md), whose §Context was re-led on the security and admission-asymmetry arguments in response.
4. **§3.2's two borderline emitters** — `dev/emit-error-templates`, `sec/emit-policy-as-code`: parameters of `emit-config`, or genuine generators?
5. **Should the §5 admission rule be retroactive?** Enforcing it in `build-manifest.ts` fails the build on the *existing* 38 before steps 3–5 land. A grandfather list with a burn-down is the pragmatic path, but a grandfather list that never empties is how the current state arose.

---

## 9. References

- All `SKILL.md` files under [`specorigin/skills/`](../../specorigin/skills/); [cross-scope `MANIFEST.md`](../../specorigin/skills/MANIFEST.md) and the 8 per-scope slices
- [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) (measurements in §1.2, run at HEAD), [`build-manifest.ts`](../../specorigin/scripts/build-manifest.ts) (§1.3, §5)
- [`tests/governance-clarification-doctrine.test.ts`](../../tests/governance-clarification-doctrine.test.ts) — the interim control and its stated retirement condition (§3.3)
- [ADR-005](../decisions/ADR-005-prompt-cache-strategy.md) (Tier-1 prefix), [ADR-006](../decisions/ADR-006-implementation-bridge.md) (bridge layer), [ADR-007](../decisions/ADR-007-integration-layer.md) (integration layer), [ADR-009](../decisions/ADR-009-skill-taxonomy.md) §1 (discriminator), [ADR-011](../decisions/ADR-011-planning-as-skills.md) (planners as skills)
- [PEVV capability classification, 2026-07-27](2026-07-27-pevv-capability-classification.md) — §4.4 (51 bridge skills occupy no PEVV slot), §5.4 (`sec/` asymmetry, the +317 B instalment)
- [Plan-size and runtime analysis, 2026-07-26](2026-07-26-plan-size-and-runtime-analysis.md) — per-run token cost as a function of plan length, complementary to this study's per-call prefix cost
