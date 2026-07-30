# Promptware capability — execution plan

> **Status 2026-07-30 — P1–P6 shipped, P7 open, P8 partial.** All 13 skills named by P4–P6 exist in the catalog.
>
> **P8 is demand-ordered and three of its skills are resolved without being built:** `arch/tool-authority-matrix` is ⛔ **OBSOLETE** — the [tier-1 plan](2026-07-27-tier-1-remediation-execution-plan.md) closure found `arch/agent-topology` already covers it; `re/refusal-boundaries` and `qa/eval-regression` remain ⬜ unauthored with no demand recorded.
>
> **P7 is the one with a standing consequence:** nothing enforces eval thresholds, every affected artifact says so, and that stays true until it lands.

> **Status legend** — ✅ DONE · ◐ PARTIAL · ⏸ DEFERRED (blocker named) · ⛔ OBSOLETE · ⬜ OPEN

- **Date:** 2026-07-25
- **Type:** execution plan (dependency-ordered work packages)
- **Binds:** [ADR-012](../decisions/ADR-012-promptware-as-tech-profile-domain.md) (promptware as a tech-profile domain, Draft)
- **Source analysis:** [promptware development study, 2026-07-25](../studies/2026-07-25-promptware-development-analysis.md)

Each work package is independently shippable, lands on `develop` via its own branch, full `npm run ci` green, bootstrap lock recomputed where canonical files change.

**Sequencing against the current milestone** (study §10 resolution 4, re-drawn 2026-07-25): the boundary is between **authoring** and **gating**, not between work packages. Authoring a `SKILL.md` never needs a run — WP-P1 through WP-P6 are catalog and configuration work that **interleaves** freely with the green-E2E milestone. What follows the E2E is each WP's *gate*, because the gates are what promote ADR-006 / ADR-010 / ADR-012.

An earlier draft of this plan drew the line at P4/P5 and said WP-P5 onward must follow the E2E run. That conflated authoring with validating and over-blocked six skills' worth of work.

Two real constraints survive the re-draw, and only two:

1. **One dispatch before the emit family grows.** ADR-012 D7 (`delegation: inline` for prompt-shaped emissions, on brief/output convergence) is an untested hypothesis. Probe it with a single `dev/emit-skill` dispatch before authoring WP-P6's four further emit skills — otherwise a wrong D7 is reworked five times instead of once. This is a cheap single-skill dispatch, **not** the full E2E.
2. **WP-P7 follows real eval output, not just WP-P6's code.** Deciding how a sampled score becomes a gate — idempotency, confidence interval, cost of firing — before observing a single variance number is designing a schema for a distribution nobody has seen. That is the speculation ADR-009's promotion test exists to prevent.

---

## WP-P1 — Profile family: aspects, fragments, umbrella *(medium)*  ·  ✅ **DONE**

The variability surface has to exist before anything can declare against it.

1. **Resolver aspects** in `ASPECT_REGISTRY` ([`load-profile.ts`](../../specorigin/scripts/load-profile.ts)): `agent_runtime` (`claude-code` / `mcp` / `generic` / `none: ""`), `agent_composition` (`single` / `multi` / `none: ""`), `eval_runner` (`promptfoo` / `inspect` / `none: ""`), `retrieval` (`vector` / `hybrid` / `none: ""`). Sentinel pattern per the existing `frontend` / `iam` / `database` entries. *(`agent_composition` was added during implementation: single- vs multi-agent is orthogonal to runtime — a Claude Code project can be either — so folding it into `agent_runtime` would have made that axis carry two decisions.)*
2. **`ProjectConfig.schema.yaml`** values for the four aspects.
3. **Fragments** authored at the mapped paths: `tech/_fragments/agentic-tool-use`, `agentic-multi-agent`, `agentic-rag-retrieval`, `eval-harness-promptfoo`, `runtime-claude-code`, `runtime-mcp`. Each eval fragment declares its runner's file layout, config shape, and assertion vocabulary — this is what keeps `qa/emit-evals` runner-neutral (ADR-012 D5).
4. **One curated umbrella**: `tech/agentic-claude-code`, the vetted demo combination, per the `web-spa-node-ts` precedent.
5. **Industry fragment**: EU AI Act / NIST AI RMF, composing into existing regulated-industry profiles via `includes`. Not promptware-specific — it benefits any AI-touching project.

- **Deliverables:** the above + `profiles/MANIFEST.md` rows (the manifest protocol requires a line in the same change) + ADR-004 amendment entry recording the registry extension + `load-profile` test cases for each new aspect.
- **Gate:** `npm run ci` green; `npm run test:load-profile` covers all four aspects incl. the `none` sentinel; `resolve-project-profiles` emits a coherent effective profile for the curated umbrella.
- **Depends on:** nothing.
- **Risk:** aspect-value vocabulary churn once real projects land. Mitigated by keeping values coarse (`claude-code` / `mcp` / `generic`, not runtime versions) — the ADR-004 naming rule (name the concept, not the implementation) applies.

## WP-P2 — Applicability mechanism: `requires_aspects:` *(small-medium)*  ·  ✅ **DONE**

ADR-012 D3 — the mechanism that replaces the categorization a `promptware/` scope would have provided. Generalizes beyond promptware, so it earns its own WP.

1. **Frontmatter + schema**: optional `requires_aspects: [string]` in `SkillFrontmatter.schema.yaml`; absent = universally applicable (additive, no existing skill changes behavior).
2. **Registry-membership validation**: the frontmatter pass rejects an aspect absent from `ASPECT_REGISTRY`.
3. **Manifest carry**: `build:manifest` emits the field into `skills/MANIFEST.md` + per-scope manifests, so planners route on it without opening any `SKILL.md` (ADR-009 §Manifest-and-discovery pattern).
4. **Planner filtering**: one sentence in each `<scope>/plan` — do not emit actions for skills whose `requires_aspects` are unmet by the effective tech profile; when one is skipped for that reason, say so rather than omitting silently (ADR-012 §Negative, the silent-omission risk).
5. **`spor:list --aspect <name>`**: the categorized view.
6. **Non-promptware backfill as proof**: declare `requires_aspects: [frontend]` on the frontend-only `dev/emit-*` and `ux/*` skills. This is the evidence the mechanism generalizes rather than being a promptware special case — and it is the reason this WP is not folded into WP-P4.

- **Deliverables:** the above + doctrine test (unregistered aspect fails validation; an aspect-gated skill is absent from a planner's applicable set for a profile that does not pin it; absent field ⇒ applicable).
- **Gate:** CI green incl. the new doctrine test; `spor:list --aspect frontend` returns exactly the backfilled set.
- **Depends on:** WP-P1 (aspects must exist for the membership check to have a registry).
- **Risk:** over-eager backfill silently removing skills from plans. Mitigated by defaulting open (ADR-012 constraint 2) and by keeping the backfill to unambiguous cases only — when in doubt, leave the field off.

## WP-P3 — Methodology overlay *(small; docs only)*  ·  ✅ **DONE**

`docs/methodology/promptware-overlay.md` — an **overlay across scopes**, deliberately not a `<scope>-scope.md` (a scope catalog would re-assert the scope ADR-012 declines to create).

Aggregate grounding per ADR-012 D6, with the absence of a single primary body stated explicitly as `dev-scope.md` and `sec-scope.md` already do: OWASP Top 10 for LLM Applications, OWASP Agentic Security Initiative, MITRE ATLAS, NIST AI RMF (Generative AI profile), ISO/IEC 42001 / 23894, plus practice literature for eval and context design. Per-skill citation lines for every wave-1 and wave-2 skill, so authoring in WP-P4 has its citations ready.

- **Deliverables:** the overlay doc + a row in `docs/methodology/README.md` §Status-by-scope marked as an overlay, not a scope.
- **Gate:** review only; no CI surface.
- **Depends on:** nothing (parallelizable with WP-P1/P2).

## WP-P4 — Wave 1, spec layer: six skills *(large)*  ·  ✅ **DONE**

The skills that make promptware specifiable. All `layer: spec`, `kind: capability`, `exec: llm` — catalog work that does not touch the dispatch surface, hence interleavable with the E2E milestone.

| Skill | `requires_aspects` | Consumes (indicative) | Why |
| --- | --- | --- | --- |
| `arch/context-architecture` | `[agent_runtime]` | `re/` requirements, `arch/component-set` | Context budget per surface, load order, cache-prefix layout, memory/retrieval, eviction. No existing counterpart — ADR-005 is this artifact, authored by hand |
| `arch/agent-topology` | `[agent_runtime]` | requirements, component-set | Agents/subagents, dispatch modes, delegation depth caps, isolation. Runs **alongside** `component-design`, never instead (ADR-012 D4) |
| `sec/agentic-threat-model` | `[agent_runtime]` | agent-topology, context-architecture | Injection, excessive agency, tool misuse, memory poisoning — STRIDE does not decompose these |
| `qa/eval-design` | `[agent_runtime]` | requirements, agent-topology, acceptance criteria | Metric families, judge vs deterministic checker, sample size, thresholds, variance handling |
| `qa/eval-dataset` | `[agent_runtime]` | eval-design, requirements, BUCs | Cases + expected behavior + edge and adversarial slices |
| `dev/prompt-standard` | `[agent_runtime]` | prompt/skill conventions, quality attributes | The `coding-standard` analogue; `docs/reference/skill-authoring.md` is this artifact in hand-written form |

Each follows the [skill-authoring roadmap](../reference/skill-authoring.md): six-section body, path-discipline include, placement tokens only, "what this skill is NOT for", `configs/skill-statuses.yaml` entry, wiring into the owning `<scope>/plan` Planning-logic.

Profile overlays in the same WP (no new skills): `arch/quality-attributes` makes cost/latency mandatory under `agent_runtime`; `qa/regression-set` gains a variance budget; `sec/access-control-model` gains tool grants; `pm/gate-policy` gains eval thresholds **advisory only** (D8 — no enforcement yet).

- **Deliverables:** six `SKILL.md` + statuses + planner wiring + manifest/lock/emission regeneration + the four profile overlays.
- **Gate:** CI green (schema, DAG exact-match, path-discipline, standalone contract where declared); each new skill appears in its scope manifest with the right `requires_aspects`; `arch/plan` and `qa/plan` emit them only for agent-runtime targets.
- **Depends on:** WP-P2 (the field must exist to declare), WP-P3 (citations).
- **Risk:** `arch/context-architecture` and `arch/agent-topology` overlapping in practice. Author `agent-topology` first and let `context-architecture` consume it — topology decides *who* has a context, architecture decides *what is in it*.

## WP-P5 — Wave 1, bridge: `dev/emit-skill` *(medium; first dispatch-touching WP)*  ·  ✅ **DONE**

The first promptware emission, and the proof of ADR-012 D7.

- `layer: bridge`, `delegation: inline` by default per D7 (brief/output convergence — the brief for "author a SKILL.md that does X" nearly *is* the SKILL.md, so the two-stage split would pay an envelope cost for a boundary that no longer separates failure modes).
- Consumes `dev/prompt-standard`, `arch/agent-topology`, and the target's own conventions; emits a `SKILL.md` plus a manifest.
- **Decide during this WP**, prototyping both on a real SpecOrigin skill: whether a target shipping a prompt validator justifies `delegation: subagent` with a bounded fix loop. SpecOrigin qualifies (`npm run ci` covers schema, frontmatter, DAG, path-discipline, lock drift — a genuine compile-loop equivalent). Record the outcome as an ADR-012 amendment.

- **Deliverables:** the skill + planner wiring + the delegation decision recorded.
- **Gate:** a `SKILL.md` emitted for a real capability request passes `npm run ci` unmodified.
- **Depends on:** WP-P4. **Not** the green E2E run — authoring needs no dispatch. Its *gate* does, and that gate is the D7 probe: one dispatch, not the full E2E.

## WP-P6 — Wave 2: emission and adversarial set *(large)*  ·  ✅ **DONE**

Closes the loop to a running, measured agent.

| Skill | Layer | Note |
| --- | --- | --- |
| `qa/emit-evals` | bridge | Executable suite in the profile's runner; reads `parameters.tech_profile_effective_path` — runner-neutral body, fragment carries specifics (ADR-012 D5) |
| `qa/adversarial-suite` | spec | Injection, jailbreak, tool-misuse cases — the qa↔sec seam; consumes `sec/agentic-threat-model` |
| `dev/emit-agent-definition` | bridge | `delegation: inline` per D7 |
| `dev/emit-harness-config` | bridge | Hooks, permissions, MCP wiring, dispatch caps |
| `dev/emit-prompt` | bridge | Standalone prompts outside a skill package |

- **Gate — the ADR-012 promotion proof:** a recorded end-to-end promptware run on the **self-fixture** — context architecture + agent topology + eval design for a SpecOrigin skill, that skill emitted via `dev/emit-skill`, evals emitted and executed, results read (not enforced — D8). CI green. ADR-012 → Accepted.
- **Depends on:** WP-P5.

## WP-P7 — Statistical gates ADR *(small ADR; wiring sized after)*  ·  ⬜ **OPEN** — no statistical-gates ADR authored; the eval-threshold gap it closes is still open

ADR-012 D8's successor. The gate contract assumes a deterministic, idempotent, cheap predicate; an eval gate is none of those. Three properties to decide:

1. **Non-idempotent re-runs** — the same gate on the same artifact may legitimately differ between runs.
2. **Confidence** — "82 % over n=50" needs an interval before it can justify block vs warn.
3. **Cost** — a token-costing gate cannot fire on every emission the way a JSONPath check does.

Author the ADR first, size the `ArtifactGatesConfig` / `per-artifact-security-gate.ts` / `pm/gate-policy` wiring against the decision. **Do not stretch the existing schema ahead of it.**

- **Depends on:** WP-P6 (real eval outputs to reason about).

## WP-P8 — Wave 3, demand-ordered *(small each)*  ·  ◐ **PARTIAL** — demand-ordered; see the per-skill note below

`ux/conversation-design` · `arch/tool-authority-matrix` (fold into `arch/interface-contract` via profile if pressure stays low) · `re/refusal-boundaries` (in `re/` per ADR-012 D4, with a `sec/plan` consultation trigger) · `qa/eval-regression` (threshold drift across runs; may fold into `qa/regression-set` with a profile overlay).

Each lands on observed pressure, not on this list's existence — ADR-009 §Design-constraint-2.

---

## Cross-cutting rules

- Every WP that touches canonical files: bootstrap lock recompute + rebuild in the same commit (pre-commit gate enforces).
- Doctrine tests land in the same commit as the behavior they pin — never after.
- ADR promotions are work-bound to the gates above, per [PROMOTION.md](../decisions/PROMOTION.md).
- No skill may assume a SpecOrigin-shaped target (ADR-012 constraint 6). The self-fixture is how we validate, not what we build for.
- Evals are artifacts, not gates, until WP-P7 lands. Communicate the interim state as such — not as parity with the deterministic gate floor.

## Open points carried into the work (not blockers)

- Aspect-value granularity for `agent_runtime` — coarse (`claude-code` / `mcp` / `generic`) is the WP-P1 assumption; revisit if fragments start branching on runtime versions.
- ~~Whether the wave-1 spec skills should declare `standalone: true`~~ ✓ **Resolved 2026-07-25.** Three do — `arch/agent-topology`, `qa/eval-design`, `dev/prompt-standard` — chosen on whether the output stays *useful* when its upstream is a sentence the user types rather than an artifact on disk. Three do not: `arch/context-architecture` (budget arithmetic against a declared topology; without it, platitudes), `sec/agentic-threat-model` (its own contract refuses to infer a topology — a fabricated threat model is worse than none), `qa/eval-dataset` (eval-design is authoritative for its metrics; without it, an unstructured list of prompts). Two knowingly break symmetry with their non-standalone analogues — `dev/coding-standard` and `qa/test-plan` — on the grounds that a runtime name alone is a sufficient input for a prompt standard, and that eval design is the promptware adoption funnel. Plugin pack 28 → 31.
- Whether `dev/emit-harness-config` splits per runtime or stays one skill reading the runtime fragment (WP-P6).
- `delegation` outcome for prompt-shaped emissions where the target has no validator (WP-P5 prototype decides).
- Whether `arch/tool-authority-matrix` is a skill or an `arch/interface-contract` profile overlay (WP-P8, decide on observed pressure).

---

## Status addendum (2026-07-25, same day)

**WP-P1 through WP-P4 landed** on `feat/promptware-capability`, one commit each, `npm run ci` green at every step. Catalog 157 → **163 skills / 223 DAG edges**; tier-1 prefix 84.2% → **86.6%** of budget.

| WP | Landed | Delta from plan |
| --- | --- | --- |
| P1 profile family | 4 aspects, 6 tech fragments, `tech/agentic-claude-code`, `industry/_fragments/ai-governance`, ADR-004 amendment, load-profile test 8 | `agent_composition` added as a fourth aspect (see §WP-P1); `agent_runtime: generic` resolves the baseline fragment directly rather than needing a third runtime fragment |
| P2 applicability | `requires_aspects:` + registry-bound validation + manifest Applicability block + `spor:list --aspect` + 8 planner admonitions + `tests/applicability-contract.test.ts` + 4-skill `frontend` backfill | Manifest carry is a per-aspect index block, **not** a fourth table column — a mostly-empty column across 163 rows would spend tier-1 budget for no signal |
| P3 overlay | `docs/methodology/promptware-overlay.md` + README cross-scope-overlays section | — |
| P4 wave 1 | 6 spec skills + statuses + planner lenses in arch/sec/qa/dev + 4 profile overlays | — |

Three implementation notes worth carrying forward:

1. **The `frontend` backfill is the load-bearing part of P2.** Without a non-promptware user, `requires_aspects:` would be a promptware special case wearing a general name. It is deliberately conservative — `render-wireframes` / `render-clickdummy` are design deliverables that happen to be HTML, not frontend-only skills, and stay ungated.
2. **Hard fails were chosen over open items** in four places where the alternative would let a safety property degrade into a preference: delegation depth over cap and non-monotonic grants (`arch/agent-topology`), a surface with no eviction policy (`arch/context-architecture`), a finding closed by a mitigating-only control (`sec/agentic-threat-model`), and a threshold with no sample size (`qa/eval-design`). The last one is the shape that silently becomes a bogus gate once WP-P7 lands.
3. **Nothing enforces eval thresholds.** Every artifact that touches them says so. That interim state is honest, not a gap — but it is the difference between promptware and the rest of the catalog, and it stays until WP-P7.

**WP-P5 authored** (`dev/emit-skill`) in the follow-on commit, together with the self-target anchor prep. Catalog 163 → **164 skills / 225 DAG edges**; plugin pack 31 → 32.

**Not started:** WP-P6 (waits on the D7 probe, per the re-drawn boundary above), WP-P7 (waits on real eval output), WP-P8 (demand-ordered).

### Blocker found during anchor prep — resolver does not read the anchor *(RESOLVED 2026-07-25)*

`.specorigin/project.yaml` now declares the promptware aspects, but [`resolve-project-profiles.ts`](../../specorigin/scripts/resolve-project-profiles.ts) hardcodes `CONFIG_PATH = specorigin/configs/project.yaml` and never consults the anchor. ADR-010 D2 states the resolution order is anchor-first; that wiring was never built, so **Phase A is less complete than its checklist suggests**.

Consequences, and they are specific:

- The anchor's `project_description` has **no effect on planning today**. The six wave-1 skills stay gated off in envelope mode for this repo.
- The legacy config cannot simply absorb the aspects: it pins `profiles.tech: web-spa-node-ts` (mutually exclusive with `project_description`) because it describes the **demo fixture's** project, not SpecOrigin-as-target. That conflation of framework-root and target-root config is exactly what ADR-010 D1's three-roots model exists to separate.
- **Run B (the promptware arc on the self-fixture, ADR-012's promotion gate) is blocked** until the resolver honours the anchor.
- **The D7 probe is not blocked.** `dev/emit-skill` is `standalone: true`, and applicability is inert à la carte (ADR-012 D3 §Interaction) — so the probe runs without the resolver fix.

Fixing the resolver is ADR-010 Phase A completion work, not promptware work; it is recorded here because this is where it surfaced.

**Resolved the same day.** The resolver now honours D2's order (explicit `--config` → anchor → embedded fallback) and records `config_source` in the resolution summary. The self-target declaration moved into the anchor; the embedded config stays as the un-anchored fallback, re-headed to say so. **Run B is unblocked.** Two further defects surfaced in the same script and were fixed with it: tier-1 hashed the wrong config, and tier-2 cache boundaries had been silently empty since the ADR-011 migration. See the ADR-010 amendment of 2026-07-25 for detail.

## Follow-on: findings remediation (author-requested 2026-07-26, not scheduled here)

The first promptware run on the self-fixture (`20260725-200734-specorigin-agent-context-views`) produced findings about **SpecOrigin itself**, not about the promptware capability. They need their own execution plan; recorded here only so the inventory is not lost with the gitignored run directory:

| Source | Finding count | Note |
| --- | --- | --- |
| `arch/agent-topology` | 1 hard fail (HF-001), 9 open items, 6 caveats | HF-001: declared delegation cap 1, observed 2 (`orchestrator → primary planner → consultee`). Either the `agentic-multi-agent` fragment's `max_delegation_depth: 1` is wrong for this target, or the framework exceeds its own declared cap. A safety property either way. |
| `sec/agentic-threat-model` | 46 threats, 8 with no controlling mitigation, 2 structured errors, 8 caveats | Mapped to OWASP LLM + Agentic + ATLAS ids. 9 untrusted entry points were undeclared by the context view and are findings against that view. |
| `arch/context-architecture` | 11 surfaces, most eviction policies `NOT REALIZED` | The runtime's own auto-compaction fires instead, unaware of the never-evict lists. |
| `arch/architecture-recovery` | **11 style contradictions**, 6 caveats | The author's explicit remediation target. |

Sequencing note: this is framework-improvement work, orthogonal to WP-P6/P7. It should not block the promptware waves, and the promptware waves should not block it. Two cautions for whoever writes that plan:

1. **Triage before scheduling.** 46 threats is an inventory, not a backlog — several are recorded *as not-a-threat, deliberately* (ATM-0001 documents the single-trust-zone assumption precisely so a reader can tell it was considered). Reading the count as a defect count would inflate the work by a large factor.
2. **HF-001 is a decision, not a fix.** Adjusting the fragment default to match reality and changing the framework to honour the cap are different outcomes with different consequences; the plan must say which, and why, before anything is scheduled.
