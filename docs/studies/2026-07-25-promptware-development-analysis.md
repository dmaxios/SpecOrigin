# Promptware development via SpecOrigin — scope, delta, and framework question

- **Date:** 2026-07-25
- **Type:** scope study (catalog at 157 skills / 210 DAG edges)
- **Question:** Can SpecOrigin be used to *build promptware* (prompts, context, skills, agents, harnesses) as it builds software? Does that need new skills? A new `promptware/` scope? A separate framework?
- **Verdict:** **Yes — new skills; no new scope; no new framework.** Promptware is a *target material*, not a *discipline*. SpecOrigin's scope axis carries disciplines; its tech-profile axis carries materials. Promptware belongs on the profile axis, with a targeted skill delta (~16 skills) inside the seven existing scopes, plus one governance decision (statistical gates) that likely warrants its own ADR.

## 1. The framing that settles most of it

SpecOrigin's seven scopes are **disciplines** — requirements engineering, architecture, security, development, quality assurance, user experience, project management. Each is anchored in a methodology body and a practitioner role (§`docs/methodology/README.md`). None of them is a *kind of system*.

The framework already has an axis for "what kind of system is being built": **profiles**, specifically the tech axis (`profiles/tech/`) with its fragment-composition mechanism (ADR-004). Embedded C/MISRA and a Node/TS SPA produce wildly different architectures, coding standards, test strategies, and emitted artifacts — and both run through the same seven scopes without either becoming a scope.

**Promptware is the same shape as `embedded-c-misra`, not the same shape as `sec/`.** An agentic system still has requirements, an architecture, a threat model, an implementation, a verification regime, an interaction surface, and a plan. What changes is the *material* being specified and emitted (Markdown prompts, tool schemas, harness configs instead of TypeScript modules) and — the substantive part — the *verification model*.

Adding a `promptware/` scope would be the same category error as adding `embedded/` or `mobile/`: it would force a second `plan` skill, a second manifest slice, new consultation edges, and a parallel set of `pw/test-*` / `pw/design-*` skills duplicating qa/ and arch/ discipline for one domain. Traceability for a single system would then split across two scopes.

### A reusable three-part test for "does X deserve a new scope?"

Worth pinning, because this question will recur (mobile, data engineering, ML training pipelines):

1. **Own methodology body + practitioner role.** Does X have a distinct body of practice that a certified practitioner would recognize as their discipline?
2. **Orphan artifacts.** Does X produce load-bearing artifacts that *no existing scope's discipline* would own?
3. **Consults, not duplicates.** Would X's planner mostly *consult* the existing planners, or mostly *re-implement* them?

Promptware scores: (1) partially — evaluation engineering and context engineering are emerging practices, but no certified body; (2) **no** — every promptware artifact has a clear discipline owner (see §3); (3) **duplicates** — a `pw/plan` would re-derive arch/, qa/, sec/, and dev/ sequencing for one material.

This is ADR-009 §Design-constraint-2's promotion test ("earn structure from observed pressure, not speculation") applied one level up, to scopes rather than patterns. The repo's own doctrine argues against inventing the scope now.

## 2. What transfers unchanged — and it is most of the value

Nothing in the envelope is domain-specific. Building promptware inherits, for free:

| Machinery | Applies to promptware because |
| --- | --- |
| PLAN & APPROVE + single conductor | Unchanged — human approval before dispatch is domain-independent |
| `produces:`/`consumes:` DAG + exact-match validation | Prompts and configs are files; the artifact graph works identically |
| Run-lock hash chain, WORM audit ledger, telemetry | Attestation of *how a prompt came to exist* is arguably more valuable than for code |
| Profiles (industry × tech × delivery × audience) | Regulated-industry AI (EU AI Act, medical, fintech) plugs into the existing industry axis |
| Brief-as-canonical-artifact (ADR-006) | Fits perfectly — see §4.5 |
| Promotion (ADR-010 D7), integration layer (ADR-007), three-roots (ADR-010 D1) | Wholly independent of what is being built |
| Build targets: one canonical source → N runtime forms (ADR-001) | **This is itself a solved promptware problem** — see §7 |

This is the decisive argument against a **separate framework**: a promptware-specific framework would have to re-derive the planning envelope, governance gates, provenance chain, and distribution channels — ~90 % of SpecOrigin's substance, none of it domain-bound — in order to change the ~10 % that is genuinely different.

## 3. The engineering ladder mapped onto existing scopes

The user's framing (prompt engineering → context engineering → harness engineering) maps cleanly onto the existing discipline split. This mapping *is* the answer to "which skills are missing":

| Promptware layer | Discipline that owns it | Existing anchor | Missing |
| --- | --- | --- | --- |
| **Behavioral requirements** — what the agent must do, must refuse, must escalate | `re/` | extract/validate/prioritize-requirements, business-use-cases | Refusal & escalation surface (MODERATE) |
| **Agent topology** — agents/subagents, dispatch modes, delegation depth, isolation | `arch/` | component-design (wrong unit: a module has no authority) | **`arch/agent-topology`** |
| **Context engineering** — budget per surface, load order, cache prefixes, memory, retrieval, eviction | `arch/` | *nothing* | **`arch/context-architecture`** |
| **Tool / skill surface** — schemas, side-effect class, authority grants per agent | `arch/` | interface-contract (contract per interface, not grant matrix) | **`arch/tool-authority-matrix`** (MODERATE) |
| **Threat model** — injection, excessive agency, tool misuse, memory poisoning | `sec/` | threat-model (STRIDE does not decompose these) | **`sec/agentic-threat-model`** |
| **Prompt authoring standard** — structure, voice, terseness, include mechanism | `dev/` | coding-standard (`docs/reference/skill-authoring.md` is this artifact, hand-written) | **`dev/prompt-standard`** |
| **Emission** — prompts, skills, agent definitions, harness config | `dev/` (bridge) | 13× `emit-*` | **`dev/emit-prompt`, `emit-skill`, `emit-agent-definition`, `emit-harness-config`** |
| **Evaluation** — datasets, rubrics, judges, thresholds, variance | `qa/` | test-plan/test-cases (pass/fail model does not hold) | **`qa/eval-design`, `qa/eval-dataset`, `qa/emit-evals`, `qa/adversarial-suite`** |
| **Conversation / interaction surface** — turn design, disclosure, uncertainty, approval UX | `ux/` | interaction-design + content-strategy (partial) | **`ux/conversation-design`** |
| **Gate policy** — eval thresholds as release gates | `pm/` | gate-policy — **already the right artifact**, needs a statistical-threshold vocabulary | see §6 |

Every row has an owner. That is criterion (2) of the scope test failing cleanly.

## 4. The genuine delta — five things that are *not* stack variation

A tech profile alone (Option A, §5) will not carry these. Each is a real methodological difference, not a different file extension.

### 4.1 Correctness is a distribution, not a predicate

The single biggest delta. `qa/test-cases` → `qa/coverage-analysis` → `qa/regression-set` assumes a test either passes or fails, deterministically, once. For promptware, correctness is a *score over a sample* with variance, and a regression is a *threshold breach*, not a red test. This needs its own artifact family (eval design, dataset, judge rubric, threshold + confidence, flakiness budget) — and it changes what a gate means (§6). ISTQB CTFL remains the primary methodology; evals slot in as a technique family the way performance testing does, but with no equivalent syllabus backing.

### 4.2 Context is an engineered, budgeted resource

Nothing in `arch/` models what occupies the context window, in what order, at what cost, evicted by what policy. This is a genuine architectural view — the promptware analogue of `arch/deployment-architecture` — and its absence would be felt immediately. **SpecOrigin has already produced this artifact once, as ADR-005 (prompt-cache strategy).** That it lives in an ADR rather than a skill output is precisely the gap.

### 4.3 The trust boundary inverts

Classic software: code is trusted, data is untrusted, and the boundary is a parser. Promptware: *instructions arrive inside data*, and the blast radius is the union of tool grants held by whichever agent read it. STRIDE has no decomposition for this. The unit of least privilege becomes the tool grant per agent per context, which is a matrix, not a permission set. Public anchors exist (OWASP Top 10 for LLM Applications, OWASP Agentic Security Initiative, MITRE ATLAS, NIST AI RMF Generative AI profile) — enough for an aggregate grounding of the `sec/` kind, not enough for a Foundation-Level-syllabus grounding of the `re/`/`arch/`/`qa/` kind.

### 4.4 Cost and latency are first-class quality attributes

Token cost is load-bearing in a way no classic NFR is: it constrains architecture (context budget), implementation (prompt length), and verification (eval sample size) simultaneously. `arch/quality-attributes` can carry it, but the promptware profile must make it mandatory rather than optional, and `measurement/` machinery is partly reusable for the target system, not just for the framework.

### 4.5 The recursion is real, and the existing doctrine already handles it

A bridge skill that emits a prompt produces a `brief.md` that is *itself* a prompt describing a prompt. This is less exotic than it sounds, and ADR-006's contract holds without amendment: the brief is the canonical, framework-owned artifact; the emitted prompt is `downstream_derived: true` and gated separately.

But one ADR-006 assumption **does** weaken here — **brief/output convergence**. For `dev/emit-api`, brief and output are plainly distinct artifacts (a brief describing an endpoint vs. the TypeScript implementing it), and that distinctness is what makes the two failure modes diagnosable: bad brief = framework defect, bad code from a good brief = subagent defect. For `dev/emit-skill`, the brief for *"author a SKILL.md that does X"* nearly **is** the SKILL.md. When brief ≈ output, the two-stage split pays an envelope cost for a failure boundary that no longer separates anything.

Consequence for authoring: prompt-shaped emissions default to `delegation: inline` (closer to `arch/render-component-diagram`, whose target format is rigid, than to `emit-api` with its `max_iterations: 5` compile loop). `delegation: subagent` earns its place only where the *target project* ships a prompt validator worth iterating against — SpecOrigin itself does (`npm run ci` covers schema, frontmatter, DAG, path-discipline, lock drift, and is a genuine compile-loop equivalent). It is therefore a per-target call, not a per-skill constant.

**Caution to record:** resist letting the recursion become a design principle. One level (brief → prompt) is the contract; a brief that generates briefs is a pattern in the ADR-009 sense and inherits its bounded-recursion guard.

## 5. Options considered

| Option | What it is | Verdict |
| --- | --- | --- |
| **A. Profiles only** | `tech/agentic-*` profile + fragments, zero new skills | **Insufficient.** Covers ~60 % (emission target, conventions, stack idioms). Fails on §4.1–4.3: no skill produces an eval design, a context architecture, or an injection threat model, so no planner can sequence them. A profile steers skills; it cannot invent them. |
| **B. Profile + targeted skills in existing scopes** | ~16 skills across arch/sec/dev/qa/ux + a tech-profile family | **Recommended.** Each skill lands where its discipline lives; no new planner, no new consultation edges, one traceability graph per system. |
| **C. New `promptware/` scope** | New planner, manifest slice, consultation wiring, parallel skill set | **Rejected.** Fails the §1 scope test on criteria (2) and (3). Duplicates qa/ and arch/ discipline for one material; splits traceability; grows the consultation graph for no cognition that the existing planners lack. |
| **D. Separate framework** | A promptware-specific SDD framework | **Rejected.** Would re-derive the envelope (planning, approval, gates, provenance, promotion, integration, build targets) — the domain-independent 90 % — to change the domain-specific 10 %. Only justified if promptware had a *different lifecycle*; it has the same lifecycle with different materials and a different verification model. |

### 5.1 What the scope would have bought — categorization — and the better mechanism

The strongest remaining argument for Option C is not lifecycle, it is **classification**: a `promptware/` folder answers "which skills build promptware, and which build code?" at a glance. That motive is legitimate and needs an answer.

It has a better one, and the framework has already committed to it twice. ADR-009: *"Layer encoding via metadata, not directories"* and *"folders are the human-visible shadow of `kind` only."* The framework chose a frontmatter contract over a folder for `layer:`, then again for `kind`/`exec`. Taking that trade a third time is consistency, not novelty.

More decisively: **promptware-vs-code is a special case of a gap that already exists and is unowned.** Does `dev/emit-ui` apply to an embedded MISRA firmware project? Do the `ux/*` skills apply to a headless library? Today nothing declares it — planners improvise from the manifest's one-line descriptions. The `ASPECT_REGISTRY` already carries a `none: ""` sentinel per aspect ([`load-profile.ts`](../../specorigin/scripts/load-profile.ts) §ASPECT_REGISTRY), i.e. the *profile* side can say "not applicable" while the *skill* side cannot. A `promptware/` scope would solve this once, for one domain, in a way that generalizes to nothing.

**Mechanism: one optional frontmatter field, `requires_aspects:`** — the tech-profile aspects a skill needs before it is applicable.

```yaml
name: qa/eval-design
requires_aspects: [agent_runtime]     # applicable only when the project pins an agent runtime
```

Semantics: the skill applies iff every listed aspect is declared in the project description **and** resolves to a value other than `none`. Array shape follows its sibling declaration fields (`consumes:`, `produces:`, `security_gates:`), not speculation about multi-aspect need.

| Concern | How it is served |
| --- | --- |
| "Which skills are the promptware skills?" | `spor:list --aspect agent_runtime` — the categorized view, without the folder |
| Planner routing | The MANIFEST carries the field, so `<scope>/plan` filters inapplicable skills without opening any `SKILL.md` — the discovery pattern `kind`/`exec` established (ADR-009 §Manifest-and-discovery) |
| Generalization | `dev/emit-ui` gets `requires_aspects: [frontend]`; the embedded and headless cases are covered by the same field |
| Validation | CI checks each named aspect exists in `ASPECT_REGISTRY` — reuses the existing frontmatter-validation pass |

Cost, stated honestly: the folder-level glance is lost, exactly as ADR-009 accepted for `kind`. The field is authoritative; the folder stays the shadow of discipline.

## 6. The one thing that is not just skills — statistical gates

Option B is otherwise additive, with one exception worth flagging before implementation:

The gate machinery (`ArtifactGatesConfig.schema.yaml`, `per-artifact-security-gate.ts`, `pm/gate-policy`) assumes a gate is a **deterministic predicate over an artifact** — block or warn, reproducible on re-run. An eval gate is a **threshold over a sampled score**, with three properties the current contract does not express:

1. **Non-idempotent re-runs** — running the gate twice can legitimately yield different verdicts.
2. **Confidence** — "82 % pass rate over n=50" needs an interval, not just a number, to support block/warn.
3. **Cost** — a gate that costs tokens to evaluate cannot fire on every artifact emission the way a JSONPath check does.

This is not a blocker for the skill delta (evals can be produced and read by humans first), but wiring evals into the governance envelope as *enforced* gates needs a decision. **Recommendation: a short ADR ("statistical gates") once wave 2 lands**, rather than stretching the existing gate schema silently.

## 7. The dogfood argument

SpecOrigin is itself promptware: 157 `SKILL.md` files, an orchestrator prompt, 8 planning skills, a cache strategy, a doctrine test suite, a tamper-evident lock chain, and a build system emitting one canonical source into three runtime forms. Its runtime-neutrality solution (ADR-001) is a solved promptware portability problem; ADR-005 is a context-architecture artifact; `docs/reference/skill-authoring.md` is a prompt standard; the `tests/*.test.ts` doctrine suite is an eval suite for deterministic properties.

**Every proposed skill has a validation fixture already on disk, at realistic scale, for free.** The natural milestone: *author SpecOrigin's next skill through SpecOrigin* — `re/` on the capability request, `arch/context-architecture` on its context budget, `dev/emit-skill` on the SKILL.md, `qa/eval-design` on whether it behaves. That closes the loop the framework claims for ordinary software, on the framework itself.

## 8. Proposed delta

### Skills — three waves (~16)

**Wave 1 — makes promptware buildable at all (HIGH, 7):**

| Skill | Layer | Why first |
| --- | --- | --- |
| `arch/context-architecture` | spec | §4.2 — no counterpart exists; everything downstream budgets against it |
| `arch/agent-topology` | spec | §3 — the unit of decomposition (agent with authority) has no analogue in component-design |
| `sec/agentic-threat-model` | spec | §4.3 — STRIDE gap; consulted by `arch/plan` on tool-grant triggers |
| `qa/eval-design` | spec | §4.1 — the verification model; prerequisite of the other two qa/ skills |
| `qa/eval-dataset` | spec | cases + expected behavior + adversarial slices |
| `dev/prompt-standard` | spec | the `coding-standard` analogue; steers every emission |
| `dev/emit-skill` | bridge | the first emission proof (mirrors `arch/render-component-diagram` as Wave A proof) |

**Wave 2 — closes the loop to a running, measured agent (5):**
`qa/emit-evals` (bridge, executable suite in the profile's runner) · `qa/adversarial-suite` (the qa↔sec seam: injection, jailbreak, tool-misuse cases) · `dev/emit-agent-definition` · `dev/emit-harness-config` (hooks, permissions, MCP wiring, dispatch caps) · `dev/emit-prompt` (standalone prompts outside a skill package).

**Wave 3 — MODERATE, demand-ordered (4):**
`ux/conversation-design` · `arch/tool-authority-matrix` (fold into `arch/interface-contract` via profile if pressure stays low) · `re/refusal-boundaries` (what the agent must decline or escalate — could be `sec/` instead; decide on authoring) · `qa/eval-regression` (threshold-drift over runs; may fold into `qa/regression-set` with a profile overlay).

Existing skills that need a **profile overlay only, no new skill**: `arch/quality-attributes` (cost/latency mandatory), `qa/regression-set` (variance budget), `sec/access-control-model` (tool grants), `pm/gate-policy` (eval thresholds), `dev/decompose-tasks`, `re/acceptance-criteria` path via `qa/acceptance-criteria` (rubric-shaped rather than binary).

### Profiles

Per ADR-004 §Authoring-guidance, prefer fragments + project-description composition over curated umbrellas:

- **Fragments:** `tech/_fragments/agentic-tool-use`, `agentic-multi-agent`, `agentic-rag-retrieval`, `eval-harness-<runner>`, `runtime-claude-code` / `runtime-mcp`.
- **One curated umbrella** for the vetted demo combination (`tech/agentic-claude-code`), following the `web-spa-node-ts` precedent.
- **Resolver:** new `ASPECT_REGISTRY` aspects — `agent_runtime`, `eval_runner`, `retrieval` — plus `ProjectConfig.schema.yaml` values and the ADR-004 amendment entry the registry protocol requires.
- **Industry side:** an EU AI Act / NIST AI RMF fragment composes into the existing regulated-industry profiles via `includes`; it is not promptware-specific and benefits any AI-touching project.

### Methodology grounding — state the gap honestly

There is no IREB/iSAQB/ISTQB-equivalent for promptware. Grounding must follow the **aggregate pattern already used by `dev/` and `sec/`**, not pretend to a Foundation-Level anchor: OWASP LLM Top 10 + OWASP Agentic Security Initiative + MITRE ATLAS + NIST AI RMF (Generative AI profile) + ISO/IEC 42001 / 23894, with practice literature for eval and context design. A `docs/methodology/promptware-overlay.md` — an *overlay across scopes*, not a `<scope>-scope.md` — is the right container, and the absence of a single primary body gets recorded explicitly, as `dev-scope.md` and `sec-scope.md` already do.

## 9. Recommendation

1. **No separate framework.** The lifecycle is identical; the envelope is domain-independent and is the differentiator (§2).
2. **No `promptware/` scope.** Scope = discipline, material = profile. Recorded — with the §1 three-part test and the §5.1 `requires_aspects:` mechanism — in [**ADR-012**](../decisions/ADR-012-promptware-as-tech-profile-domain.md), so the question is settled for mobile/data/ML when it recurs.
3. **Land the applicability mechanism first** (§5.1). It is what replaces the categorization the scope would have provided, it generalizes beyond promptware, and every later wave declares against it.
4. **Ship the wave-1 skill delta** (7 skills), profile fragments, and the methodology overlay. Wave 2 closes the loop to a measured agent; wave 3 on demand. Dependency-ordered work packages: [promptware execution plan](../design/2026-07-25-promptware-execution-plan.md).
5. **Defer the statistical-gate decision** to its own ADR after wave 2 (§6) — do not stretch `ArtifactGatesConfig` silently.
6. **Use SpecOrigin itself as the fixture** (§7); the milestone is authoring the next SpecOrigin skill through SpecOrigin end to end.

## 10. Resolutions (author review, 2026-07-25)

All four open questions closed the same day. These are now load-bearing for [ADR-012](../decisions/ADR-012-promptware-as-tech-profile-domain.md) and the [execution plan](../design/2026-07-25-promptware-execution-plan.md).

1. **`refusal-boundaries` → `re/`.** Decided on traceability, not topic: requirements are the root of the `re/ → qa/` chain that `re/render-traceability-matrix` and `re/governance-check` operate on. Placed in `sec/`, every eval case tracing to "the agent must decline X" would have no requirement to trace *to*, and the matrix gains a hole. The two artifacts being conflated separate cleanly — **product-level refusals** (out-of-scope tasks, human escalation, legal/ethical bounds) are constraint requirements, the class `re/extract-requirements` already emits as `kind: constraint`; **authority-derived denials** stay with `sec/access-control-model` + the tool-authority matrix. `re/refusal-boundaries` carries a `sec/plan` consultation trigger, the routing data-sensitivity already uses. Authoring note: these are typically *derived*, not stated in sources — which is why extract-requirements alone will not produce them.

2. **Eval runner → fragment-selected, one vetted default.** Concretely: a new `eval_runner` aspect in `ASPECT_REGISTRY` (`promptfoo` / `inspect` / `none: ""`, following the established sentinel pattern); each fragment declares its runner's file layout, config shape, and assertion vocabulary; `qa/emit-evals` reads `parameters.tech_profile_effective_path` and emits against whatever resolved. This is exactly the mechanism `dev/emit-api` already uses to pick Spring Boot vs FastAPI — the skill body stays runner-neutral, the fragment carries the specifics. Pinning a runner into the skill body was the alternative; it is simpler and is the first place the framework would break its own tech-neutrality.

3. **`arch/agent-topology` runs alongside `arch/component-design`, not instead of it.** A promptware system generally has ordinary components too (retrieval service, storage, API) that component-design already handles correctly. Both sit in the DAG; `arch/plan` emits topology conditionally on the `agent_runtime` aspect and component-design as it does today.

4. **Sequencing → interleave with the E2E milestone.** Wave-1 *spec* skills plus the profile and applicability work are additive catalog/config changes that do not touch the run path, so they land in parallel with the green-E2E work. Anything that exercises dispatch — `dev/emit-skill` onward — follows the green E2E run. The execution plan encodes this split as the WP-P4 / WP-P5 boundary.

---

*Method note: assessed against the catalog as of `develop` @ 17c6b0e (157 skills / 210 DAG edges). Gap ratings follow the 2026-07-25 capability-gap-analysis convention — HIGH blocks a standard workflow, MODERATE means the workflow leans on improvisation.*
