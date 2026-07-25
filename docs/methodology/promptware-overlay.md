# Promptware methodology overlay (cross-scope)

**This is an overlay, not a scope catalog.** Every other document in this directory maps one scope to its methodology body. This one maps a *target material* — promptware — across the seven scopes that already own it. Deliberately so: a `promptware-scope.md` would re-assert the scope [ADR-012](../decisions/ADR-012-promptware-as-tech-profile-domain.md) D1 declines to create.

Read it alongside the scope catalog of whichever scope you are authoring in. `re-scope.md` still governs `re/`; this overlay says what changes when the thing being specified is an agentic system.

## No primary body — and why that is stated rather than papered over

Five scopes anchor on an EU-origin Foundation-Level syllabus (IREB, iSAQB, ISTQB, UXQB, IPMA). Promptware has no equivalent. There is no certifying body, no syllabus, no agreed vocabulary with the stability of ISTQB's glossary.

The honest response is the **aggregate-citation approach already used by `dev/` and `sec/`** (see [dev-scope.md](dev-scope.md), [sec-scope.md](sec-scope.md)), not a pretence of foundation-level grounding. Consequence to state plainly: **an auditor reviewing promptware output has a weaker standard to audit against than one reviewing a requirements set.** That is a real limitation of the field, recorded here rather than hidden (ADR-012 §Negative).

Two of the aggregate's members are genuinely authoritative in their own domains — OWASP's LLM catalogs for the security frame, and the EU AI Act for regulated deployment. The weak spots are **evaluation** and **context engineering**, where the literature is practice-derived and moves faster than any standards body.

## The aggregate

### Security and threat framing — the strongest anchor

- **OWASP Top 10 for LLM Applications** — the closest thing to an industry baseline vocabulary for prompt injection, excessive agency, sensitive-information disclosure, and vector/embedding weaknesses. Primary for `sec/agentic-threat-model` the way the OWASP Top 10 is primary for `sec/threat-model`.
- **OWASP Agentic Security Initiative** — agent-specific threat and mitigation material (delegation, memory, tool misuse); supplements the LLM Top 10 where the unit of concern is an agent rather than an application.
- **MITRE ATLAS** — adversarial tactics and techniques for AI systems; the ATT&CK-shaped catalog, used for technique-level citation.
- **STRIDE** — still applies to the conventional parts of the system (the service, the store, the API). It does **not** decompose injection or excessive agency, which is precisely why `sec/agentic-threat-model` exists alongside `sec/threat-model` rather than replacing it.

### Risk and governance

- **NIST AI RMF 1.0** + **NIST AI 600-1 (Generative AI Profile)** — GOVERN / MAP / MEASURE / MANAGE. MAP is the practical anchor for context-of-use documentation; MEASURE for eval design.
- **ISO/IEC 42001:2023** — certifiable AI management system; the audit anchor when an organization claims systematic AI governance.
- **ISO/IEC 23894:2023** — AI risk-management guidance, operationalizing ISO 31000.
- **EU AI Act (Regulation (EU) 2024/1689)** — obligations by risk tier. Carried by the `industry/_fragments/ai-governance` fragment, not by this overlay: the obligations attach to *AI systems*, including conventional applications with an AI feature, so they sit on the industry axis.

### Evaluation — the weakest anchor, and the largest delta

No standards body. ISTQB CTFL remains the primary methodology for `qa/`; evaluation enters as a **technique family** the way performance testing does — with the difference that the underlying assumption of ISTQB's model (a test passes or fails, reproducibly) does not hold.

What the overlay asserts in the absence of a body:

- Correctness is a **score over a sample with declared variance**, never a single-run predicate.
- A metric family set is declared per system: task success, groundedness, refusal correctness, format adherence, cost/latency.
- **Deterministic checks run before model-graded ones** — a judge is never used where a schema check would settle the case.
- A **judge is itself promptware**: its rubric is version-controlled prompt text, and its own reliability is a measurable property.
- **Adversarial cases are a labelled slice**, reported separately — averaging them into task success hides regressions in the slice where a single failure matters most.

Practice literature (model-provider evaluation guidance, published eval harnesses, the LLM-as-judge reliability literature) is cited per-skill rather than canonized here; it moves faster than this document should.

### Context engineering — practice-derived, no body

Also without an anchor, and treated as an **architecture concern** rather than a prompt-authoring trick: what occupies the window, in what order, at what cost, evicted by what policy. The framework's own [ADR-005](../decisions/ADR-005-prompt-cache-strategy.md) is an instance of this artifact, written before a skill existed to produce it — which is the clearest evidence available that the artifact is real.

## Per-scope overlay

What changes in each scope when the target material is promptware. Scope methodology bodies are unchanged; the rows say what is *added*.

| Scope | Primary body (unchanged) | What the overlay adds | Skills |
| --- | --- | --- | --- |
| `re/` | IREB CPRE-FL | Behavioral requirements for a non-deterministic system; acceptance criteria become rubric-shaped rather than binary. Refusal and escalation are constraint requirements — the `kind: constraint` class IREB already covers, but *derived* rather than extracted, since sources rarely state them. | `re/refusal-boundaries` (wave 3) |
| `arch/` | iSAQB CPSA-F | Two views iSAQB does not have: the **context architecture** (budget, load order, cache prefixes, memory, eviction) and the **agent topology** (dispatch, delegation depth, isolation, authority). Both run *alongside* the classic views, never instead — a promptware system usually has ordinary components too. | `arch/context-architecture`, `arch/agent-topology`, later `arch/tool-authority-matrix` |
| `sec/` | OWASP-centered aggregate | The inverted trust boundary: instructions arrive inside data, and the blast radius is the union of tool grants. Adds the OWASP LLM / Agentic / ATLAS catalogs to the existing aggregate. | `sec/agentic-threat-model` |
| `dev/` | dev aggregate | The house style for prompt artifacts — the `coding-standard` analogue. Emission targets are prompts, skills, agent definitions, harness config. Prompt-shaped emissions default to `delegation: inline` because brief and output converge (ADR-012 D7). | `dev/prompt-standard`, later the `emit-*` set |
| `qa/` | ISTQB CTFL | Evaluation as a technique family, with the pass/fail assumption replaced by threshold-over-sample. See §Evaluation above for what stands in for a body. | `qa/eval-design`, `qa/eval-dataset`, later `qa/emit-evals`, `qa/adversarial-suite` |
| `ux/` | UXQB CPUX-F | Conversational and agentic interaction surfaces: turn design, progressive disclosure, communicating uncertainty, approval affordances. UXQB covers none of this directly; heuristics transfer, patterns do not. | `ux/conversation-design` (wave 3) |
| `pm/` | IPMA ICB 4.0 | Nothing new methodologically. `pm/gate-policy` is already the right artifact for eval thresholds — it gains a statistical-threshold vocabulary once the gate contract is decided (ADR-012 D8). | — |

## For skill authors — how to cite

A promptware skill cites its **scope's** body first, then this overlay:

```md
**Methodology** — primary: <scope body> §<section> (<purpose>) + <promptware anchor>.
Full catalog: `docs/methodology/<scope>-scope.md`; promptware overlay: `docs/methodology/promptware-overlay.md`
(no single Foundation-Level body — aggregate citation, as in dev-scope / sec-scope).
```

Pick the anchor honestly. `sec/agentic-threat-model` cites the OWASP LLM Top 10 as a real baseline. `qa/eval-design` cannot cite anything equivalent and should say so rather than dressing practice literature as a standard.

## Provenance compliance

All bodies cited here are public-domain or openly distributed, on the same terms as the rest of the catalog:

- **OWASP** (LLM Top 10, Agentic Security Initiative) — Creative Commons licensed.
- **MITRE ATLAS** — openly published.
- **NIST AI RMF / AI 600-1** — US-government publication, freely distributed.
- **ISO/IEC 42001, 23894** — paywalled in full; structure, clause names, and high-level content are widely published and public-domain referenceable, as with the other ISO citations in this catalog.
- **EU AI Act** — published in the Official Journal.
- **Practice literature** — cited for concept reference, not text reuse.

No proprietary or organization-internal methodology is referenced.

## Maintenance

- The OWASP LLM catalogs revise faster than any other body in this framework — review every 6 months, and treat the frame list in `tech/_fragments/agentic-tool-use` as the operational surface that must move with them.
- Evaluation is the section most likely to gain a real anchor; if a credible body emerges, this overlay's §Evaluation shrinks to a citation and the assertions move into `qa/eval-design` proper.
- EU AI Act obligations phase in on a staged timeline; the clause-level detail lives in `industry/_fragments/ai-governance`, not here, and is reviewed there.
