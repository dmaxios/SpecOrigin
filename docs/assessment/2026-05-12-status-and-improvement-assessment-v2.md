# SpecOrigin — Status & Improvement Assessment (v2)

- **Date:** 2026-05-12 (re-assessment requested by author after major v4 wave)
- **Prior assessment:** [2026-05-11 v1](2026-05-11-status-and-improvement-assessment.md)
- **Scope of this pass:** what shipped since v1, what changed, what's new on the surface, where the architecture is now stronger or weaker.
- **Working tree at review:** clean, on `main`, last commit `4bf1f91`.

---

## 1. Executive summary

A substantial wave of work has landed siVnce the 2026-05-11 assessment. The framework has roughly doubled in surface (62 → **120 skills**; 4 → **7 ADRs**; 7 → **8 planners**; 3 → **4 profile axes**). Most of v1's "recommendations" did *not* sit unread — many of them shipped, in some cases with sharper engineering than I had outlined. The architecture is materially more coherent than it was a day ago, and the framework now genuinely closes the spec → implementation → integration loop the project author originally described.

**The good (since v1):**
- **Three-layer model adopted** (`spec` / `bridge` / `integration`) with `layer:` frontmatter, encoded in `SkillFrontmatter.schema.yaml` (new) and reasoned over by planners and the build step (ADR-006).
- **Integration layer is design-complete** (ADR-007 promoted to Accepted): three keystone write skills exercising all three idempotency strategies, six read skills, `integration/planner`, meta-orchestrator wiring with five safety defaults, `integrations:` block in `ProjectConfig`.
- **Prompt-cache strategy** is now an ADR (ADR-005 Draft) with a three-tier nested boundary, invalidation rules per tier, and a clear runtime mapping.
- **Per-scope MANIFEST slices generated** by `build-manifest.ts` — exactly the v1 §3.4.2 recommendation, and it makes Tier 2 caching feasible.
- **`read-profile-section.ts` helper** — exactly v1 §3.4.5; caps per-skill profile-load tokens to the slice the skill actually uses.
- **Audience as 4th profile axis** (solo / small-team / mid-team), with the same composition discipline as the other axes.
- **Naming finalized** (working-name hedge stripped from README, package.json, project.yaml, ADR-001).
- **Brief-as-canonical-artifact** delegation model for code/test emission — a clean intellectual move that lets the framework own *what to build* while subagents own *the act of building*.

**The bad (introduced or worsened):**
- **CI is currently red.** `.specorigin/planners/integration.planner.md` line 3 has an unquoted `:` inside the YAML description field (`...project.yaml's integrations: block, and...`), which `js-yaml`'s block-mapping parser refuses. `npm run ci` fails before anything else runs. **P0 fix.**
- **Phase 1 measurement still has not been run** — and the surface to measure is now roughly twice as large. The framework's headline cost-savings claim (≥ 30 % vs. baseline, net of envelope) is no longer just unproven; it now has to hold against a much bigger envelope (Tier 1 prefix now spans four merged profile JSONs + a larger manifest).
- **ADR promotion is inconsistent.** ADR-007 jumped Proposed → Accepted in a single day on "design-completeness." ADR-001 / 002 / 003 / 004 / 005 / 006 are still Draft or Proposed, with promotion gated on measurement. Either ADR-007 set a new bar or it was promoted prematurely; the criterion needs an explicit doctrine.
- **Subagent delegation introduces operational risk that is described but not yet capped.** ADR-006 §Negative names "runaway compile-fix loops" as a risk; no `max_iterations` is yet enforced.
- **Duplicate boilerplate from v1 has not been factored.** Path-discipline + Methodology-pointer + Profile-sensitivity blocks are still copy-pasted across 120 SKILL.md files — twice the drift surface area.
- **`governance-check` + `clarification-handler` per scope have not been consolidated** — still 14 near-duplicate skills. The dev/ scope's surface is now 25 skills, making the duplication more visible.

**Recommendations, ranked by leverage:**

| # | Action | Axis | Effort | Confidence |
|---|---|---|---|---|
| 1 | Fix the CI red: quote `integration.planner.md` description | Hygiene | XS (5 min) | High |
| 2 | Run Phase 1 measurement against demo-fixture — same urgency as v1, higher impact | Performance | M | High |
| 3 | Static `consumes:` DAG validator (CI gate); 120 skills' producer/consumer edges are now load-bearing | Correctness | S | High |
| 4 | Cap subagent iteration loops in `dev/emit-*` + `qa/emit-tests` (max_iterations + governance gate) | Correctness | S | High |
| 5 | README quickstart — even more urgent at 2× surface | Usability | S | High |
| 6 | Factor shared SKILL.md blocks into `templates/_shared/` and wire build-step include expansion | Simplicity | M | High |
| 7 | Unify ADR promotion doctrine; document why ADR-007 jumped while others did not | Process | XS | High |
| 8 | Consolidate 7×governance-check + 7×clarification-handler into `_shared/` versions | Simplicity | M | Med |
| 9 | brief-as-canonical-artifact: surface the model in README + ADR-006's first heading | Usability | XS | High |
| 10 | Drop ADR-006's naming-consideration section (decision made: keep SpecOrigin) | Usability | XS | High |

---

## 2. Inventory delta since v1

| Metric | v1 (2026-05-11) | v2 (2026-05-12) | Δ |
|---|---:|---:|---|
| Skills (SKILL.md files) | 62 | **120** | +58 (+94 %) |
| Scope-planners | 7 | 8 (new `integration/planner`) | +1 |
| Meta-orchestrator lines | 129 / 250 cap | **173** / 250 cap | +44 |
| Planner-body total lines | 921 | **1 263** | +342 |
| ADRs | 4 (all Draft) | 7 (1 Accepted, 1 Proposed, 5 Draft) | +3 |
| ADR total lines | ~1 200 | **1 578** | +378 |
| Profile axes | 3 (industry × tech × delivery) | **4** (+ audience: solo / small-team / mid-team) | +1 |
| Framework scripts (TS) | 5 | **7** (+ `build-manifest.ts`, `read-profile-section.ts`) | +2 |
| Schemas | 6 | 7 (+ `SkillFrontmatter.schema.yaml`) | +1 |
| Skills layer-tagged | 0 | 44 (`layer: bridge`) + integration skills | new field |
| Per-scope MANIFEST slices | 0 | 7 (generated) | new |
| Skills > 150 lines | 1 (`re/intake-triage` at 162) | 6 (largest: `arch/render-system-use-cases` at 217) | +5 |
| Top-3 dev/ size | dev had 10 skills | dev has 25 skills | +15 |

The growth is not uniform — `dev/` more than doubled (10 → 25), `arch/` added 7 render + emit skills (10 → 18), `ux/` added 6 render skills (11 → 18), `qa/` added 4 emit skills (8 → 12), `re/` added 4 render skills (9 → 13), `sec/` added 3 (6 → 9), `pm/` added 5 render skills (8 → 13). Plus the entirely new `integration/` scope (9 skills today; many more catalogued in the Phase B/C roadmap).

---

## 3. What was delivered against v1 recommendations

Going down the v1 §6 "Recommended next steps":

| v1 # | v1 recommendation | Status as of v2 | Notes |
|---|---|---|---|
| 1 | Run Phase 1 measurement before adding scope | **NOT done** | Surface expanded ~2×; gate still unfired |
| 2 | README quickstart | **NOT done** | More urgent now |
| 3 | Consolidate ADR-004 to clean draft | **NOT done** | Still 465 lines; ADR-006/007 add 648 more lines on top |
| 4 | Pick one `delivery_style` pinning mode | **Done partially** | `profiles.delivery: hybrid` is the documented pin; the schema retains the string-shortcut branch as an optional future path (acceptable) |
| 5 | Per-scope manifest slices | **DONE** | `build-manifest.ts` emits both cross-scope + per-scope slices |
| 6 | Hard budget on pm/planner consultations | **NOT done** | `pm.planner.md` is now 131 lines; still consults [re, arch, sec, dev, qa] |
| 7 | Factor shared SKILL.md blocks | **NOT done** | Path-discipline + methodology + profile-sensitivity still copy-pasted across 120 files |
| 8 | Consolidate governance-check + clarification-handler per scope | **NOT done** | 14 near-duplicates still |
| 9 | Document and adopt prompt-cache strategy | **DONE** (Draft ADR) | ADR-005 with three-tier model; instrumentation deferred to Phase 1 measurement |
| 10 | Promote ADRs from Draft to Accepted | **DONE partially** | ADR-007 Accepted; rest still Draft |

Plus from v1 §7.1 follow-up actions:

| v1 §7.1 # | Action | Status |
|---|---|---|
| 1 | Strip "working name" hedge from README + ADR-001 + project.yaml | **DONE** (this conversation) |
| 2 | Schedule Phase 1 measurement | **NOT done** — deliberately deferred per author |
| 3 | `build-manifest.ts` generator + CI gate | **DONE** |
| 4 | Retire `delivery_style: <string>` schema branch | **NOT done** (kept as optional path) |
| 5 | Split methodology docs into authoring + provenance sections | **NOT done** |

**Headline:** the v1 mechanical recommendations (cache strategy, profile slice helper, per-scope manifest, manifest generation) were taken seriously and shipped. The v1 *empirical* and *editorial* recommendations (measurement, README quickstart, ADR-004 consolidation, governance/clarification factoring, pm/planner cap) were not. The pattern is consistent: the author's energy went into expanding the architectural surface rather than validating or consolidating the existing one.

This is a defensible sequencing choice — the bridge layer + integration layer dramatically increase the framework's user-visible value — but it does mean the v1 risks have all aged forward, and several of them are now more acute.

---

## 4. New architectural patterns introduced

### 4.1 Three-layer model (ADR-006)

The framework now has three explicit layers:

| Layer | Skills | What they produce | Examples |
|---|---:|---|---|
| `spec` | 76 | JSON specs + summaries (current framework) | `re/extract-requirements`, `arch/component-design`, `qa/test-cases` |
| `bridge` | 44 | Viewable / runnable artifacts derived from specs | `arch/render-component-diagram`, `dev/emit-api`, `qa/emit-tests`, `pm/render-gantt` |
| `integration` | 9 (today) | External-system side effects + audit manifests | `integration/github/create-issues`, `integration/jira/read-tickets` |

Encoded as `layer:` frontmatter on each SKILL.md. Planners filter by layer to sequence actions (spec before bridge in the same scope; bridge before integration).

**This is a strong design move.** It resolves the ambiguity I flagged in v1 §1 ("the framework's surface is growing faster than the consolidation surface"): the surface *should* grow because the framework now does materially more — but the layer split keeps each layer's contract crisp. A reader can scan SKILL.md frontmatter and immediately know what kind of artifact they're looking at.

### 4.2 Brief-as-canonical-artifact (ADR-006)

For bridge skills that emit code or tests, the framework owns the **brief** (a methodology-grounded structured prompt) and delegates execution to a downstream subagent. The brief — not the emitted source files — is the canonical bridge artifact.

This is the right positioning. It lets the framework's value (cross-scope consistency, methodology grounding, profile-driven conventions) compose with — rather than compete against — existing AI coding tools (Cursor, Claude Agent SDK, Copilot). It also creates a clean failure-mode split: an incomplete brief is a framework defect; code that diverges from a complete brief is a downstream-agent defect.

**Risk surface to watch:**
- ADR-006 §Subagent-delegation-policy describes the model but does not yet enforce iteration caps. ADR-006 §Negative explicitly names "infinite compile-fix loops" as a risk. A `max_iterations` field in the brief + a governance-check gate is needed before Wave B reaches production.
- The user-facing framing of "you get a brief + downstream code" is not in the README or `docs/concept.md`'s first heading. A first-time user runs the framework and expects code; the framework returns a brief plus *maybe* code from a subagent. This is a *good* contract — but it needs to be the first thing the user sees.

### 4.3 Integration layer (ADR-007)

The integration scope is structurally different from every other scope:
- **Cross-cutting**, not domain-bounded — `integration/jira/create-tickets` consumes from `pm/` + `dev/`.
- **Target-grouped**, not skill-grouped — `skills/integration/<target>/<skill>/` with per-target `client/` sibling helpers.
- **End-of-chain** — `integration/planner` has empty `agents:` allowlist (same pattern as `sec/planner`).
- **Direction-distinguished** — `emits_external: true` (write skills, mandatory idempotency + dry-run) vs. `emits_external: false, idempotency: read-only` (read skills).

The **three idempotency strategies** (`keyed-by-source-id` / `keyed-by-content-hash` / `upsert-by-natural-key`) are exercised by the three Phase A keystones — one each. This is good engineering: a contract proven by three distinct cases at the cheapest possible scale.

**Risks:**
- Auth / rate-limit / API-version drift is now a framework concern. ADR-007 §Negative names this; mitigation is "pin API versions per target client." Real but bounded.
- Five meta-enforced safety defaults are in [meta-orchestrator §Integration-layer dispatch](../../.specorigin/meta/meta-orchestrator.md#integration-layer-dispatch): `dry_run: true` on first push, manifest summary before live re-run, no auto-raise of `max_operations`, secret-leak spot-check, partial-success not a backward signal. This list is doctrine; a `tests/integration/safety-defaults.test.ts` is not yet present to *enforce* the doctrine. Recommended.

### 4.4 Three-tier prompt cache strategy (ADR-005)

Three nested cache breakpoints:

| Tier | Reused | Invalidated by |
|---|---|---|
| Tier 1 (run-stable) | every model call in a run | meta-orchestrator / cross-scope manifest / `project.yaml` / effective profile edits |
| Tier 2 (planner-stable) | every consultation + every action from that planner | scope-planner body / per-scope manifest slice edits |
| Tier 3 (skill-stable) | parallel replicas + repeated dispatches | SKILL.md / shared template edits |

This is the right structure. **Risk:** ADR-005 §Adoption-plan steps 2–4 (cache-boundary annotations in `resolve-project-profiles.ts`, measurement-harness cache telemetry, Phase 1 run with cache hits accounted for) are all open. Without these, the cache strategy is a design without a verification path.

### 4.5 4th profile axis: audience (solo / small-team / mid-team)

The 4th axis drives:
- RACI population in `pm/stakeholder-map` (solo: collapse to one row; mid-team: full RACI with reviewer designations)
- `dev/code-review-policy` reviewer counts (solo: optional / self-review-with-AI; mid-team: ≥ 2 reviewers + lead approval)
- Multi-approver governance flow in `<scope>/governance-check` (solo: pass = local approval; mid-team: multi-role sign-off)

**Right move.** The framework was tacitly biased toward mid-team workflows (full RACI tables, multi-approver governance) which over-engineer for a solo author. The audience axis makes that bias explicit and adjustable. The framework dog-foods this: `.specorigin/configs/project.yaml` now pins `audience: solo`.

---

## 5. Performance & token consumption (v2)

### 5.1 The cache strategy is the right answer

ADR-005 is a strong response to v1 §3.3.6. The three-tier nesting matches the actual reuse curves the architecture produces (every-call Tier 1; per-planner Tier 2; per-skill Tier 3). The invalidation rules are auditable.

### 5.2 What's now bigger

- **Tier 1 prefix** now spans four merged profile JSONs (industry + tech + delivery + audience) instead of three. Each merged JSON is a few hundred lines; the prefix has materially grown.
- **Meta-orchestrator** is now 173 lines (was 129) — still well under the 250 target / 400 hard cap, but ~35 % growth, almost entirely in the new "Integration-layer dispatch" section (§4.3).
- **Planners are bigger:** `dev/planner` 173 (was 129), `re/planner` 151 (was 138), `pm/planner` 131 (was 109), `integration/planner` 151 (new). Still under the 200-line target, but four of eight planners are within 50 lines of the cap.
- **Skills longer on average:** 91.8 lines (was 85.8). Six skills cross 150 lines, against one in v1.

### 5.3 New cost drivers to watch

1. **Subagent dispatch in Wave B.** Each `dev/emit-*` task spawns a Claude Agent SDK subagent (or equivalent) for code generation. Per-task token cost is no longer dominated by the framework's prompt — it's dominated by the subagent's own loop. ADR-005 explicitly notes that per-iteration output is non-cacheable. A 10-task `dev/decompose-tasks` output that fans out to 10 subagent dispatches can easily 5–10× the Phase 1 cost envelope. Phase 2 measurement (mentioned but not designed in ADR-006 §Adoption-plan step 13) needs to cover this.

2. **Integration writes pay per-target API roundtrip + token cost.** Today's cost model is dominated by LLM token spend; with integration, network + API rate-limit windows become real. Not a token problem but a wall-time problem. Worth surfacing alongside the Phase 2 cost gate.

3. **DAG complexity.** 120 skills with `consumes:` declarations create an implicit DAG. The orchestrator and planners traverse it at PLAN time. There is no static validator today that checks for cycles, orphans, or unreachable artifacts — defects show up at runtime as missing-artifact failures. With 120 nodes the DAG is too big to keep correct by inspection.

### 5.4 Token recommendations (revised)

| # | Action | Why now |
|---|---|---|
| P2.1 | Run Phase 1 measurement (still v1's top recommendation) | Surface is now ~2× larger; the gate is harder to clear |
| P2.2 | Implement ADR-005 §Adoption-plan steps 2–4 (cache-boundary annotations, harness instrumentation, run-with-cache verdict) | Without it, Phase 1 numbers are unattributable |
| P2.3 | Cap subagent iteration loops in dev/emit-*  + qa/emit-tests | ADR-006 §Negative names runaway-loop risk; no enforcement today |
| P2.4 | Static `consumes:` DAG validator in CI | Catches missing producers + cycles before runtime |
| P2.5 | Tier-1 prefix size budget assertion (e.g. ≤ 8 K tokens stable) | Audience axis adds a 4th JSON; budget keeps prefix from drifting up |

---

## 6. Usability & simplicity (v2)

### 6.1 What's now clearer

- **`layer:` frontmatter** makes skill purpose immediately legible. "Is this skill spec, bridge, or integration?" is a one-line read, not a scope-tree-position guess.
- **Per-scope MANIFEST slices** localize discovery. A new contributor exploring `dev/` reads `dev/MANIFEST.md` and sees the 25 skills + statuses, not the full 120-skill cross-scope index.
- **`SkillFrontmatter.schema.yaml`** with conditional per-layer validation enforces the contract (integration skills require `target_system`, `emits_external`, `idempotency`, `audit_trail`; spec skills don't). This is real, schema-mediated discipline.
- **Naming finalized.** The "working name" hedge is gone everywhere.

### 6.2 What's now murkier

1. **README still doesn't tell a new user what to expect.** Today's README is the same 30-line skeleton as in v1; meanwhile, the framework added a bridge layer, an integration layer, a 4th profile axis, and a subagent-delegation model. A new user installing the package today has no narrative path to understanding any of this. **More urgent than in v1.**

2. **`docs/concept.md`** — referenced extensively from ADR-005, ADR-006, ADR-007 — is presumably the readable map. It should be the README's first link.

3. **ADR-006 §Naming-consideration** (lines 36–61) — the SpecDev / SpecForge / SpecDevOrigin discussion — is preserved even though the author has confirmed (via ADR-006 amendment 2026-05-11 + ADR-001 amendment 2026-05-11) that the name stays SpecOrigin. The conversation is interesting but no longer load-bearing; it belongs in an amendment-history note or `docs/decisions/drafts/`, not the live ADR body.

4. **ADR promotion criteria diverge.** ADR-007 went Proposed → Accepted in a single day on "design-completeness" grounds. ADR-001, 002, 003, 004 are gated on Phase 5 / measurement-validation. ADR-005 and ADR-006 (Draft / Proposed) are gated on Phase 1 measurement. The corpus reads inconsistently — a contributor browsing the ADRs cannot infer the rule.

5. **brief-as-canonical-artifact** is the most important contract for new users to grasp ("you'll get a brief + downstream-derived code; the brief is what's guaranteed; the code is captured but is downstream-agent output"). It's documented in ADR-006 §Subagent-delegation-policy and in each Wave B skill's body, but not surfaced in any user-facing entry point.

6. **ADR-006 is the second-longest ADR (368 lines)** after ADR-004 (465). ADR-007 is 280. The four-most-recent ADRs total 1 298 lines. The ADR base is the framework's load-bearing-doctrine surface, and it has roughly tripled. Reading-cost for a new contributor is now substantial.

### 6.3 What's still boilerplate

- **Path-discipline block** (~5 lines × 120 skills = 600 lines duplicated). Same observation as v1; the count just doubled.
- **Methodology-pointer block** (~2 lines × 120 = 240 lines). Same.
- **Profile-sensitivity section** (selective, but the pattern is repeated wherever it appears).

A drift-prone duplicated block in 60 places is risk-bearing; in 120 places it's measurably worse. Factoring this into `templates/_shared/` is the same v1 recommendation; it's now twice as overdue.

### 6.4 Governance + clarification-handler are 14 near-duplicates

Seven `<scope>/governance-check` + seven `<scope>/clarification-handler` SKILL.md files. Each pair is structurally identical to its siblings except for which configs and which scope-canonical paths they read. A shared `_shared/governance-check` parameterized by `scope:` + a `policy_path:` would eliminate 12 of the 14 files (keeping two as the parameterized authority). Same recommendation as v1 §4.3.5; still unaddressed.

### 6.5 Usability recommendations (revised)

| # | Action | Why now |
|---|---|---|
| P3.1 | README quickstart against the demo-fixture | Most leveraged single change |
| P3.2 | brief-as-canonical-artifact explainer in README + as the *first* heading of ADR-006 | New users will run dev/emit-* expecting code; they need to know what the framework actually returns |
| P3.3 | Drop ADR-006 §Naming-consideration (or move to drafts/) | Decision made; section is conversational debris in the live ADR body |
| P3.4 | Unify ADR promotion doctrine in a short `docs/decisions/PROMOTION.md` | ADR-007's "design-complete" vs. ADR-001's "Phase 5 validation" is a real gap |
| P3.5 | Factor shared SKILL.md blocks into `templates/_shared/` (v1 §4.3.4 revisited) | 600 + 240 lines of duplicated boilerplate across 120 files |
| P3.6 | Consolidate 7×governance-check + 7×clarification-handler (v1 §4.3.5 revisited) | 12 of 14 near-duplicate skills become 2 |
| P3.7 | Promote `docs/concept.md` to README's first link | The readable framework map already exists; surface it |

---

## 7. Weakest spots (revised — what's most likely to bend first)

1. **CI red on `integration.planner.md`.** Blocks every other CI gate; should not survive past today.
2. **Phase 1 measurement gap.** Same as v1 — bigger surface, same unverified claim.
3. **Subagent iteration loops in Wave B.** No cap, runaway-cost risk explicitly named in ADR-006 §Negative.
4. **Static DAG correctness.** 120 skills' `consumes:` declarations are not validated cross-skill. A typo in one skill's consumes path is a runtime failure, not a CI failure.
5. **ADR promotion divergence.** ADR-007 jumped to Accepted; others didn't. The promotion bar matters more as the ADR corpus grows.
6. **README onboarding cliff.** Doubled surface, same 30-line README. New users are most likely to bounce here.
7. **Authentication / API drift surface.** Now a framework concern, by design. Each new target adds an auth + client + rate-limit surface that needs maintenance.
8. **brief-as-canonical-artifact contract is invisible to new users** despite being the most important user-facing behavioral commitment introduced in v4.

---

## 8. Recommended next steps (in execution order)

1. **Fix the CI red.** Quote `integration.planner.md`'s description (single-line block scalar or single quotes). 5-minute fix. Without this, every subsequent CI signal is fake-green-from-bypass.
2. **README quickstart + brief-as-canonical-artifact explainer.** Single PR; massive onboarding leverage.
3. **Static `consumes:` DAG validator.** New CI step on top of the build-check / validate-schemas pipeline. Catches missing producers + cycles at commit time.
4. **`max_iterations` cap on Wave B subagent dispatch.** Add to brief frontmatter; enforce in governance-check.
5. **Run Phase 1 measurement with cache instrumentation.** Implement ADR-005 §Adoption-plan items 2–4, then run.
6. **Drop ADR-006 §Naming-consideration; unify ADR promotion doctrine.** Single editorial PR.
7. **Factor shared SKILL.md blocks.** Wire `templates/_shared/` include expansion into `build.ts`; sweep the 120 files.
8. **Consolidate `governance-check` + `clarification-handler` to `_shared/` skills.** Re-emit per-scope thin wrappers if needed for naming continuity.
9. **`pm/planner` consultation budget + `integration/planner` cross-target chain budget.** Cap envelope cost on the two broadest planners.
10. **Promote ADRs through their gates** once 5 has fired.

The first three items together are <1 day of focused work. Items 4 + 7 are 1–2 days each. Item 5 is the headline measurement work. Items 6 + 8 + 9 + 10 are editorial / mechanical.

---

## 9. Net assessment

The framework is **structurally healthier than yesterday** in every architectural dimension I can measure: clearer layer boundaries, schema-mediated frontmatter, real cache doctrine, profile axes that compose cleanly, real integration contracts with safety defaults, generated manifests, profile-section helpers. The mechanical recommendations from v1 were taken seriously and shipped with sharper engineering than I'd outlined.

The framework is **simultaneously further from validation** than yesterday in two senses: (a) the Phase 1 measurement gate is now over a 2× larger surface and has not fired; (b) the introduced patterns (subagent delegation, integration writes, cross-target chaining) all have explicit cost-risk surfaces named in ADRs but not yet capped in code.

The right read is *not* "the architecture is in trouble" — it's "the architecture is more ambitious and the empirical bar to clear is correspondingly higher." The v4 wave is a credible expansion of what the framework does. The remaining gap is the same one v1 named: prove it works, on the headline metric, with the new surface in place. Everything else — README, ADR cleanup, boilerplate consolidation — is editorial cost that becomes more painful the longer it waits.

---

## Appendix — Quick reference: what's new since v1

- ADR-005 (Draft) — Prompt-cache strategy
- ADR-006 (Proposed) — Implementation bridge
- ADR-007 (Accepted) — Integration layer
- `SkillFrontmatter.schema.yaml` — per-layer conditional validation
- `.specorigin/scripts/build-manifest.ts` — generated MANIFESTs (cross-scope + per-scope slices)
- `.specorigin/scripts/read-profile-section.ts` — per-skill profile slice helper
- `.specorigin/configs/skill-statuses.yaml` — sidecar consumed by `build-manifest.ts`
- `.specorigin/planners/integration.planner.md` — 8th planner (cross-scope, end-of-chain)
- `.specorigin/profiles/audience/{solo,small-team,mid-team}/` — 4th profile axis
- `.specorigin/skills/integration/` — new scope with 9 skills + 3 `client/` helpers
- `.specorigin/skills/*/render-*` — 22 render skills across re/arch/sec/ux/pm
- `.specorigin/skills/dev/emit-*` — 13 dev bridge skills (8 code emitters + 4 config emitters + scaffold-project)
- `.specorigin/skills/qa/emit-*` — 4 qa bridge skills
- Meta-orchestrator `agents:` allowlist extended from 3 → all 8 planners
- Naming finalized: "working name" hedge stripped (last v1 follow-up shipped)
