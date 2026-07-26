# ADR-012: Promptware as a tech-profile domain — scopes carry disciplines, profiles carry materials

- **Status:** Accepted
- **Date:** 2026-07-25
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-004](ADR-004-profiles.md) (the profile axes and fragment composition this ADR extends); [ADR-009](ADR-009-skill-taxonomy.md) §2 (metadata-over-directories; the promotion test applied here one level up, to scopes); [ADR-006](ADR-006-implementation-bridge.md) (brief-as-canonical — qualified for prompt-shaped emissions in D7); [ADR-001](ADR-001-specorigin-architecture.md) §Runtime-Neutrality (one canonical source, N emitted forms — itself a solved promptware problem); [promptware development study, 2026-07-25](../studies/2026-07-25-promptware-development-analysis.md) (the analysis this ADR binds)

## Context

SpecOrigin is built to operate the SDLC for software. The question raised 2026-07-25: can it also build **promptware** — prompts, context designs, tool/skill surfaces, agent definitions, harness configuration, and the evaluation regimes that verify them? And if so, does that require a new `promptware/` scope, or a separate framework?

Three observations frame the decision.

**1. The seven scopes are disciplines, not system kinds.** `re/`, `arch/`, `sec/`, `dev/`, `qa/`, `ux/`, `pm/` each name a practitioner role anchored in a methodology body (`docs/methodology/README.md`). None of them names a *kind of system*. The axis that carries system kind already exists: the tech profile (ADR-004), which is why `tech/embedded-c-misra` and `tech/web-spa-node-ts` produce radically different architectures, standards, test strategies, and emissions without either becoming a scope.

**2. Promptware has the same lifecycle, different materials and a different verification model.** An agentic system still has requirements, an architecture, a threat model, an implementation, a verification regime, an interaction surface, and a plan. What differs is the material emitted (Markdown prompts, tool schemas, harness configs rather than modules) and — substantively — that correctness is a *distribution over samples* rather than a predicate.

**3. The motive for wanting a scope was categorization, not lifecycle.** A `promptware/` folder would answer "which skills build promptware vs. code?" at a glance. That motive is legitimate; it is also a special case of a gap that already exists and is unowned — nothing today declares that `dev/emit-ui` is inapplicable to an embedded firmware target, or that `ux/*` is inapplicable to a headless library. The `ASPECT_REGISTRY` carries a `none: ""` sentinel per aspect, so the *profile* side can say "not applicable" while the *skill* side cannot.

A `promptware/` scope would therefore solve a general problem once, for one domain, in a way that generalizes to nothing — while forcing a second `plan` skill, new consultation edges, and a parallel `pw/test-*` / `pw/design-*` set duplicating qa/ and arch/ discipline. Traceability for one system would split across two scopes.

## Decision

**Promptware is a target *material*, carried on the tech-profile axis, not a *discipline* deserving a scope. The seven scopes gain a targeted skill delta; skill↔profile applicability is declared in frontmatter (`requires_aspects:`), replacing the categorization a folder would have provided.**

### D1 — No `promptware/` scope; no separate framework

Promptware work is authored into the existing seven scopes. A separate framework is rejected outright: it would have to re-derive the planning envelope, governance gates, provenance chain, promotion, integration layer, and distribution channels — the domain-independent bulk of SpecOrigin — in order to change the domain-specific remainder.

### D2 — The scope-admission test (binding for future domain questions)

A candidate earns a new scope only if **all three** hold:

1. **Own methodology body and practitioner role** — a distinct body of practice a certified practitioner would recognize as their discipline.
2. **Orphan artifacts** — it produces load-bearing artifacts no existing scope's discipline would own.
3. **Consults, not duplicates** — its planner would predominantly *consult* the existing planners rather than re-implement their sequencing.

Promptware fails (2) and (3): every promptware artifact has a clear discipline owner (study §3), and a `pw/plan` would re-derive arch/, qa/, sec/, and dev/ sequencing for one material. This is ADR-009 §Design-constraint-2's promotion test ("earn structure from observed pressure, not speculation") applied to scopes rather than patterns. The test is binding for the questions that will recur — mobile, data engineering, ML training pipelines.

### D3 — `requires_aspects:` — applicability as declaration

New **optional** `SKILL.md` frontmatter field: the tech-profile aspects a skill requires before it is applicable.

```yaml
name: qa/eval-design
requires_aspects: [agent_runtime]
```

- **Semantics.** The skill applies iff every named aspect is declared in the project description **and** resolves to a value other than `none`. Absent field = applicable to every target (the current behavior of all 157 skills; the field is additive and backward-compatible).
- **Shape.** Array of strings, matching its sibling declaration fields (`consumes:`, `produces:`, `security_gates:`). Consistency with siblings, not anticipation of multi-aspect need.
- **Discovery.** `skills/MANIFEST.md` and the per-scope manifests carry the field, so `<scope>/plan` filters inapplicable skills without opening any `SKILL.md` — the discovery pattern ADR-009 §Manifest-and-discovery established for `kind`/`exec`.
- **Categorization.** `spor:list --aspect agent_runtime` yields "the promptware skills" — the view the scope would have provided, without the folder.
- **Validation.** The frontmatter pass rejects an aspect absent from `ASPECT_REGISTRY`.
- **Interaction with `standalone:` (ADR-010 D5).** The two compose, and a gated skill may ship in the plugin pack. Applicability is a *planning-time* filter: à la carte there is no project declaration to resolve an aspect against, so the gate is inert and the user's invocation is the decision. The declaration still travels — the plugin build carries `requires_aspects` under `metadata:` — so the skill states what it assumes even where nothing enforces it. Gating is a routing aid inside the envelope, never a safety property; anything that must hold regardless belongs in the skill's own Definition of Done.

This is the metadata-over-directories move of ADR-009 §2, taken a third time. The cost — losing the folder-level glance — is the cost ADR-009 already priced and accepted for `kind`.

### D4 — The skill delta lands in existing scopes, in waves

Seven wave-1 skills (`arch/context-architecture`, `arch/agent-topology`, `sec/agentic-threat-model`, `qa/eval-design`, `qa/eval-dataset`, `dev/prompt-standard`, `dev/emit-skill`), five wave-2, four wave-3 demand-ordered. Full rationale and gap ratings in the study §8; dependency-ordered work packages in the [execution plan](../design/2026-07-25-promptware-execution-plan.md).

`arch/agent-topology` runs **alongside** `arch/component-design`, never instead of it: a promptware system generally also has ordinary components (retrieval service, storage, API) that component-design handles correctly today.

`re/refusal-boundaries` is placed in `re/`, decided on traceability rather than topic — requirements are the root of the `re/ → qa/` chain that `re/render-traceability-matrix` and `re/governance-check` operate on, so a refusal owned by `sec/` would leave every eval case tracing to it with no requirement to trace to. Authority-derived denials remain with `sec/access-control-model`.

### D5 — Profile family: fragments and resolver aspects, one curated umbrella

Per ADR-004 §Authoring-guidance (prefer fragments + project-description composition over umbrellas):

- **Aspects** added to `ASPECT_REGISTRY`: `agent_runtime`, `eval_runner`, `retrieval` — each with the `none: ""` sentinel, plus `ProjectConfig.schema.yaml` values and the ADR-004 amendment entry the registry protocol requires.
- **Fragments**: `tech/_fragments/agentic-tool-use`, `agentic-multi-agent`, `agentic-rag-retrieval`, `eval-harness-<runner>`, `runtime-claude-code`, `runtime-mcp`.
- **One curated umbrella** for the vetted demo combination (`tech/agentic-claude-code`), following the `web-spa-node-ts` precedent.
- **Industry side**: an EU AI Act / NIST AI RMF fragment composing into existing regulated-industry profiles via `includes`. It is not promptware-specific and benefits any AI-touching project.

The eval runner is **fragment-selected, not pinned**: `qa/emit-evals` reads `parameters.tech_profile_effective_path` and emits against whatever resolved, exactly as `dev/emit-api` picks Spring Boot vs FastAPI. One vetted default keeps the demo path decision-free.

### D6 — Methodology grounding follows the aggregate pattern, and says so

There is no IREB/iSAQB/ISTQB-equivalent certified body for promptware. Grounding is an **aggregate citation** of the kind `dev/` and `sec/` already use — OWASP Top 10 for LLM Applications, OWASP Agentic Security Initiative, MITRE ATLAS, NIST AI RMF (Generative AI profile), ISO/IEC 42001 / 23894, plus practice literature for eval and context design — and the absence of a single primary body is recorded explicitly, as `dev-scope.md` and `sec-scope.md` already do.

The container is `docs/methodology/promptware-overlay.md`: an **overlay across scopes**, not a `<scope>-scope.md`. A scope catalog would re-assert the scope this ADR declines to create.

### D7 — Prompt-shaped emissions default to `delegation: inline`

ADR-006's brief-as-canonical contract holds, with one assumption qualified. For `dev/emit-api`, brief and output are plainly distinct artifacts, and that distinctness is what makes the failure modes separately diagnosable (bad brief = framework defect; bad code from a good brief = subagent defect). For `dev/emit-skill`, the brief for *"author a SKILL.md that does X"* nearly **is** the SKILL.md — **brief/output convergence**. When brief ≈ output, the two-stage split pays an envelope cost for a boundary that no longer separates anything.

Therefore: prompt-shaped emissions (`emit-skill`, `emit-prompt`, `emit-agent-definition`) default to `delegation: inline`, closer to `arch/render-component-diagram` (rigid target format) than to `emit-api`. `delegation: subagent` is justified only where the *target project* ships a prompt validator worth iterating against — a per-target call, not a per-skill constant. SpecOrigin itself qualifies: `npm run ci` covers schema, frontmatter, DAG, path-discipline, and lock drift, and is a genuine compile-loop equivalent.

### D8 — Statistical gates are out of scope here and deferred to their own ADR

The gate machinery (`ArtifactGatesConfig.schema.yaml`, `per-artifact-security-gate.ts`, `pm/gate-policy`) assumes a gate is a deterministic, idempotent, cheap predicate over an artifact. An eval gate is none of those: re-runs may legitimately differ, block/warn needs a confidence interval rather than a bare number, and evaluation costs tokens. This ADR authorizes **producing** eval artifacts; **enforcing** them as governance gates requires a separate decision. Wave 1 and 2 ship without it; the gate contract is not stretched silently.

## Design constraints

Settled here to avoid re-litigation during implementation.

1. **`requires_aspects:` is authoritative; there is no promptware folder and no promptware naming prefix.** Tooling and planners read the field; skill names stay descriptive (`emit-skill`, `emit-harness-config` are already self-distinguishing from `emit-api`, `emit-ui`).
2. **The field is additive and defaults open.** An absent `requires_aspects:` means universally applicable. No existing skill's behavior changes on landing; backfilling `dev/emit-ui` with `[frontend]` is a separate, deliberate act.
3. **Aspect names are registry-bound.** A `requires_aspects:` entry not present in `ASPECT_REGISTRY` fails validation. This keeps the applicability vocabulary and the composition vocabulary the same vocabulary.
4. **The scope-admission test (D2) governs future domain requests uniformly.** Mobile, data engineering, and ML pipelines are answered by the same three criteria, not case by case.
5. **Evals are artifacts before they are gates.** Until D8's successor ADR lands, eval outputs are read by humans and may inform `pm/gate-policy` advisorily; they do not block dispatch.
6. **Self-hosting is a fixture, not a dependency.** SpecOrigin is the natural validation target (study §7), but no skill may assume a SpecOrigin-shaped target — the promptware profile must work against an arbitrary agentic project.

## Implementation notes

- Frontmatter + schema: add `requires_aspects` to `SkillFrontmatter.schema.yaml`; extend the validation pass with the registry-membership check; teach `build:manifest` to carry the field.
- Planning: each `<scope>/plan` gains one sentence — do not emit actions for skills whose `requires_aspects` are unmet by the effective tech profile.
- `spor:list` gains `--aspect <name>` filtering.
- Doctrine test: a skill declaring an unregistered aspect fails; a skill with unmet aspects is absent from a planner's applicable set.
- Resolver: new aspects follow the existing `ASPECT_REGISTRY` protocol (registry entry → authored fragment → ADR-004 amendment).

## Alternatives considered

### A. New `promptware/` scope

An eighth scope with its own planner, manifest slice, and consultation edges. **Rejected** — fails D2 criteria (2) and (3). It duplicates qa/ and arch/ discipline for one material, splits traceability for a single system across two scopes, grows the consultation graph without adding cognition the existing planners lack, and answers the categorization motive in a way that generalizes to no other domain.

### B. Separate promptware framework

**Rejected** — would re-derive the planning envelope, governance gates, provenance chain, promotion, integration layer, and build targets (all domain-independent) to change the materials and verification model (domain-specific). Justified only if promptware had a different *lifecycle*; it does not.

### C. Profiles only — no new skills

A `tech/agentic-*` profile family and nothing else. **Rejected as insufficient.** It covers the emission target, conventions, and stack idioms, but a profile *steers* skills; it cannot invent them. Nothing would produce a context architecture, an eval design, or an injection threat model, so no planner could sequence them (study §4.1–4.3).

### D. Folder-based categorization without a scope (`skills/_promptware/`)

Cluster promptware skills the way `_patterns/` clusters patterns, without a planner. **Rejected** — it repeats the `_deterministic/` mistake ADR-009 §2 already rejected: it tears a skill from the discipline it belongs to in order to encode a property that is not a discipline. `arch/context-architecture` is architecture work; filing it under `_promptware/` hides it from the scope that owns it. Applicability is metadata (D3), never location.

## Consequences

### Positive

- **Promptware becomes buildable without a second product.** The whole envelope — approval, gates, provenance, promotion, integration, distribution — transfers unchanged.
- **A latent gap closes for every domain, not just this one.** `requires_aspects:` finally lets embedded and headless targets exclude inapplicable skills; the promptware question paid for a general mechanism.
- **The scope question is settled once.** D2 answers mobile/data/ML by rule instead of by re-argument.
- **The self-fixture is free and realistic.** 157 `SKILL.md` files, an orchestrator, 8 planning skills, a cache strategy, a doctrine suite, a three-target build — every proposed skill has a validation target already on disk.
- **Consistency with existing doctrine.** Metadata over directories (third application), fragments over umbrellas, aggregate grounding where no primary body exists — all established patterns, not new ones.

### Negative / risks

- **Verification-model mismatch is the real cost, and it is deferred (D8).** Evals that cannot be enforced as gates are weaker than the framework's usual guarantee; the interim state (produce, do not enforce) must be communicated as such, not as parity.
- **Aggregate methodology grounding is thinner than the five-syllabus scopes.** Mitigated by stating it explicitly (D6), the same honesty `dev-scope.md` and `sec-scope.md` already practice — but a reviewer auditing promptware output has a weaker standard to audit against.
- **Applicability filtering is a new way for a planner to silently omit work.** A mis-declared `requires_aspects:` makes a skill invisible rather than failing loudly. Mitigated by the doctrine test and by defaulting open (constraint 2); worth a planner-side note when an aspect-gated skill is skipped.
- **Loss of the folder-level glance.** Real, and accepted for the third time; `spor:list --aspect` is the replacement affordance.
- **Brief/output convergence weakens ADR-006's diagnostic split for prompt emission** (D7). Mitigated by defaulting those skills to `inline` rather than pretending the split still separates failure modes.

## Adoption plan

Work-bound phases per [PROMOTION.md](PROMOTION.md); dependency-ordered work packages in the [promptware execution plan](../design/2026-07-25-promptware-execution-plan.md).

1. **Phase A — profile family + applicability mechanism** (WP-P1, WP-P2). Aspects, fragments, umbrella, `requires_aspects:` frontmatter + schema + manifest + planner filtering + `spor:list --aspect`, with a non-promptware backfill (`frontend`) proving the mechanism generalizes.
2. **Phase B — methodology overlay + wave-1 spec skills** (WP-P3, WP-P4). Six spec-layer skills; catalog-only, no dispatch surface touched — interleaves with the green-E2E milestone.
3. **Phase C — wave-1 bridge + wave 2** (WP-P5, WP-P6). `dev/emit-skill`, then the emission and adversarial set. Follows the green E2E run.
4. **Phase D — statistical-gate ADR** (WP-P7), then wave 3 on demand (WP-P8).

**✓ Promoted to Accepted 2026-07-26.** The gate was: **wave 1 is shipped and the first promptware run exercises it end-to-end on the self-fixture** — a run that produces a context architecture, an agent topology, and an eval design for a SpecOrigin skill, and emits that skill through `dev/emit-skill`. (Gate type: **wave-completion**, per PROMOTION.md — this ADR plans a body of skill work to ship in waves; its claim is validated by the wave working, not by a metric or a contract's completeness.)

## References

- [Promptware development study, 2026-07-25](../studies/2026-07-25-promptware-development-analysis.md) — the analysis this ADR binds, incl. the ladder→scope mapping (§3), the five-part delta (§4), the options matrix (§5), and the resolutions (§10).
- [Promptware execution plan, 2026-07-25](../design/2026-07-25-promptware-execution-plan.md) — dependency-ordered work packages.
- [ADR-004](ADR-004-profiles.md) §Composition, §Authoring-guidance — the profile axes and fragment mechanism D5 extends.
- [ADR-009](ADR-009-skill-taxonomy.md) §2, §Design-constraint-2 — metadata over directories; the promotion test D2 applies to scopes.
- [ADR-006](ADR-006-implementation-bridge.md) — brief-as-canonical, qualified by D7.
- `specorigin/scripts/load-profile.ts` §`ASPECT_REGISTRY`; `specorigin/schemas/SkillFrontmatter.schema.yaml`; `docs/methodology/README.md`.

## Amendment history

- **2026-07-25** — Initial draft. Author resolved all four open questions from the source study the same day (refusal-boundaries → `re/`; eval runner → fragment-selected; agent-topology alongside component-design; wave 1 interleaves with the E2E milestone); resolutions are recorded in D4, D5, and the execution plan's sequencing.
- **2026-07-25 (Phase A + B landed)** — WP-P1..P4 shipped on `feat/promptware-capability`, `npm run ci` green per work package. Three decisions refined by contact with the implementation: (1) **a fourth aspect, `agent_composition`** (single | multi | none), because single- vs multi-agent is orthogonal to runtime — folding it into `agent_runtime` would have made one axis carry two decisions; (2) `agent_runtime: generic` **resolves the runtime-neutral baseline fragment directly**, so the two runtime fragments include that baseline transitively rather than a third runtime fragment existing to hold it; (3) D3's manifest carry is a **per-aspect Applicability index block, not a fourth table column** — a mostly-empty column across 163 rows would spend tier-1 prefix budget (ADR-005) for no routing signal. Catalog 157 → 163 skills / 210 → 223 DAG edges; tier-1 prefix 84.2% → 86.6%. D8 holds unchanged: nothing enforces an eval threshold, and every artifact that mentions one says so.
- **2026-07-25 (standalone eligibility)** — Three wave-1 skills declare `standalone: true` (`arch/agent-topology`, `qa/eval-design`, `dev/prompt-standard`); three do not (`arch/context-architecture`, `sec/agentic-threat-model`, `qa/eval-dataset`). The discriminator, consistent with the existing catalog's split: does the output stay *useful* when its upstream is a sentence the user types rather than an artifact on disk. `sec/agentic-threat-model` is the clearest exclusion — its own Error Handling refuses to infer a topology, and standalone would mean softening that into fabrication. D3 gains an §Interaction bullet settling how `requires_aspects` composes with `standalone`: applicability is a planning-time routing filter, inert à la carte, never a safety property — the declaration still travels into the plugin pack under `metadata:` so the skill states its assumption where nothing enforces it. Plugin pack 28 → 31.
- **2026-07-26 (D7 validated)** — The deferred probe ran: `dev/emit-skill` authored `ux/conversation-design` in a fresh session, **one user turn, zero nudges**, and `npm run ci` passed unmodified (branch `feat/ux-conversation-design`, PR #37). D7's `delegation: inline` default for prompt-shaped emissions is confirmed empirically, not merely argued — the subagent split would have paid an envelope for a boundary that separates nothing. Two defects surfaced by the probe, both fixed separately: nested in-repo skills are not registry-invocable (by design per ADR-010's 2026-07-19 amendment — the orchestrator reads the file; the probe's method was therefore the production path, which strengthens rather than weakens the result), and every `standalone: true` skill that also declares `consumes:` contradicted itself on whether a declared input is mandatory. The probe substituted `docs/reference/skill-authoring.md` for the absent `prompt-standard.json` — correctly, but unrecorded, which is what the substitution clause now requires. Wave-1 status: 4 of the 5 gate elements are met; **an eval design for a SpecOrigin skill has not been produced**, so this ADR is not yet promotable.
- **2026-07-26 (Accepted)** — Wave-completion gate fired. All five elements are on disk and verified: wave 1 shipped (13 skills across arch/sec/dev/qa); a context architecture and an agent topology for SpecOrigin itself, both promoted (run `20260725-200734`); a skill emitted through `dev/emit-skill` (`ux/conversation-design`, PR #37); and an eval design for that skill (run `20260726-171721`, 28 metrics, 20 open items). The promptware capability is therefore demonstrated end to end on the self-fixture, which is what this ADR claimed was possible without a new scope or a separate framework. Two results worth recording as evidence rather than as decoration: the skills found a real defect in the framework on their first run (HF-001 → ADR-013), and the eval design found that `qa/eval-design`'s own refusal metric cannot detect over-refusal — the framework's promptware capability critiquing the framework's promptware capability, which is the strongest available argument that the self-fixture is a real fixture.
