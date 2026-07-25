# Project concept

> **Shared mental model for author + assistant.** This document records the project's *objective* so future work proceeds against a single, confirmed understanding. It deliberately captures intent, not architecture — for architecture, see [`decisions/ADR-001-specorigin-architecture.md`](decisions/ADR-001-specorigin-architecture.md) and [`decisions/ADR-006-implementation-bridge.md`](decisions/ADR-006-implementation-bridge.md). Author confirmed positions on the open questions on 2026-05-11; one question (delegation policy) remains open and is captured in [Delegation policy](#delegation-policy) below.

## One-sentence objective

**SpecOrigin is an AI-collaborator framework for the full software development lifecycle — taking a project from a few basic input documents (requirements, vision) all the way to a working software product, with every SDLC phase's artifacts produced, rendered, and mutually consistent along the way.**

## The problem this solves

Software teams routinely under-invest in the upstream SDLC artifacts that decide whether a project succeeds: requirements that are testable, architectures that are coherent, threat models that are honest, test strategies that match the code's reality, UX research that's grounded in users, project plans that are realistic. When these artifacts exist at all, they're often inconsistent with each other and disconnected from what gets built.

AI coding assistants (Claude Code, Cursor, Copilot) are excellent at the *downstream* half — generating code from a clear brief. They are weaker at the *upstream* half — producing the brief itself with methodology rigor and cross-scope consistency. And neither side handles the *whole* journey from initial vision to running app.

SpecOrigin operates the **end-to-end source-to-app path** as one coherent, methodology-grounded flow:

```
  Vision + requirements   ►   Methodology-grounded   ►   Implementation         ►   Running software
  documents                   specifications             artifacts                   product
  (user input)                (re/, arch/, sec/,         (rendered diagrams,        (App, service,
                               dev/, qa/, ux/, pm/)       source code, tests,        library, etc.)
                                                          mockups, clickdummy)
```

Each transition is auditable; each downstream artifact is consistent with the upstream specs that generated it; profile-driven configuration steers the same flow across different industries, tech stacks, delivery styles, and team sizes.

## End-to-end deliverables, per scope

What the framework produces from one run on a project's source documents (**this table is illustrative — a full audit of existing skills against bridge-deliverable candidates is part of next actions**):

| Scope | Spec deliverable (current) | Implementation deliverable (per ADR-006) |
| --- | --- | --- |
| **re/** (Requirements) | Requirements, BUCs, quality scores, defects | — (specs are the deliverable; possibly: requirements docs in user-friendly formats) |
| **arch/** (Architecture) | Component set, data model, interfaces, dep graph, fitness specs | **Rendered diagrams** (entity, component, dependency views — Mermaid; possibly C4 views) |
| **sec/** (Security) | Threat model (STRIDE), compliance check (GDPR/…), policy violations | Possibly: rendered threat-model diagrams; policy-as-code outputs (e.g. OPA Rego) |
| **dev/** (Development) | Coding standard, tasks, dependency policy, observability design | **Source code** (per task, in the tech profile's language/framework) + project scaffolding + build config |
| **qa/** (Quality) | Test plan, acceptance criteria, test cases, regression set | **Test code** (executable tests in the target framework) + test fixtures + test data |
| **ux/** (User Experience) | Personas, journey maps, IA, interaction design, wireframe specs, clickdummy specs, accessibility spec | **Rendered wireframes** (HTML+CSS) + **clickdummy** (static site) + possibly: design tokens, style guide |
| **pm/** (Project Management) | Charter, stakeholder map, risk register, schedule, decision log, status template | Already renders to markdown (Gantt, RACI); possibly: richer Gantt formats |

When a developer or designer opens `.specorigin/state/runs/<run-id>/` they should be able to **see, run, or compile** the artifacts — not just read JSON specs.

### Layer model

Three layers, each consuming the one above:

| Layer | What it produces | Where skills live | Planner | Status |
| --- | --- | --- | --- | --- |
| **Specification layer** | Methodology-grounded JSON specs + summaries | `skills/<scope>/<skill>/` (flat) with `layer: spec` in frontmatter | per-scope planner (`re.planner`, `arch.planner`, …) | ✓ Built |
| **Bridge layer** | Real artifacts derived from specs: diagrams, code (briefs), test code (briefs), mockups | `skills/<scope>/<skill>/` (flat, same dir as spec) with `layer: bridge` in frontmatter | same per-scope planner (uses `layer:` metadata to sequence bridge after spec) | ○ Planned (ADR-006) |
| **Integration layer** | Pushes framework artifacts into external systems — Jira, GitHub, Figma, Confluence, etc. | `skills/integration/<target-system>/<skill>/` with per-target shared helpers as siblings | new `integration.planner` (cross-scope; reads its own MANIFEST) | ○ Future (ADR-007 to be authored) |

Architectural commitments locked 2026-05-11:

- **Directory placement.** Spec + bridge skills share each scope's directory (flat); integration skills get a separate top-level directory organized by target system (rationale: integrations are cross-cutting, not scope-bound).
- **Layer encoding via metadata, not directories.** A `layer:` field in each skill's frontmatter declares which layer it belongs to; tooling, planners, and humans filter by metadata, not by directory structure.
- **Planner model.** 7 scope-planners (spec + bridge within scope) + 1 integration.planner (cross-scope) = 8 planners total. Orchestrator sequences them as it does today. Scope-planners gain layer-aware sequencing (bridge after spec); integration.planner gains cross-scope artifact reasoning (which scope's artifacts to push to which target system).

External-system integration (Jira, Linear, GitHub, Confluence, Figma) is **in scope as integration skills** — wrappers that consume framework artifacts and push them into the team's existing tools. It is **out of scope as replacement** — the framework does not replace those tools' core functionality.

## What "spec-driven" means here

The "Spec" in the project name refers to the framework's *starting point*, not its terminus. The full flow is `source → spec → implementation → product`. Specs are durable — they're the *contract* between intent and execution — and the implementation is derived from them and stays consistent with them through the framework's governance checks.

This is the same intent as the broader "Spec-Driven Development" practice (cf. github/spec-kit and the wider SDD discourse), with SpecOrigin's specific contribution being the methodology-grounded structure across all 7 SDLC scopes plus the bridge layer that closes the loop to working software.

## Key constraints

1. **Methodology-grounded.** Each scope is anchored in a recognized methodology: IREB CPRE-FL (re/), iSAQB CPSA-F (arch/), ISTQB CTFL (qa/), UXQB CPUX-F (ux/), IPMA ICB 4.0 (pm/). dev/ and sec/ use aggregate methodologies. The methodology is the source of *what good looks like*; the framework is the *operationalization*. Additional domain-specific methodologies (e.g. C4 model for diagrams, OWASP for security, DDD for architecture) are added via profiles — not the core.
2. **Independent original work.** No proprietary terminology, no artifact copying, fresh decision sequence (ADR-001+). The framework is independently authored from publicly-published methodologies and the author's own ideas.
3. **Runtime-neutral.** The same skills, planners, and orchestrators work under Claude Code, Cursor, Copilot Agent Mode, or any agentic harness that respects the runtime contract (ADR-002). No single AI provider is load-bearing.
4. **Configuration-driven.** Project conventions are pinned via profiles across four axes: **industry × technology × delivery style × audience**. Switching any axis re-derives both the specs and the implementation artifacts consistently. (Audience axis covers solo developer → small team → mid-size team, adjusting artifact verbosity, role coverage, and integration expectations.)
5. **Human-in-the-loop.** The author approves plans before execution (PLAN & APPROVE); the framework does not auto-execute irreversible work.

## What this project IS NOT

Explicit non-goals — flagged here because they're the boundaries where misunderstandings have lived:

- **Not a replacement for AI coding assistants.** Bridge skills that emit code may *delegate* to a subagent (Claude Agent SDK, etc.) rather than reinvent code-generation tooling.
- **Not an IDE.** No interactive editor, no real-time linting, no in-place refactoring. The framework produces durable artifacts; editing them is the user's job in their tool of choice.
- **Not a CI/CD platform.** The framework emits code + tests, but does not run pipelines, deploy services, or manage environments. (CI/CD integration skills are possible in the integration layer — they would *push* artifacts to existing CI/CD systems, not become one.)
- **Not a replacement for Jira / Linear / Asana / Confluence / Figma / GitHub.** pm/ skills produce charter / risk / schedule artifacts; ux/ skills produce wireframes + mockups; dev/ skills produce code. *Integration with* these tools — pushing artifacts into them via dedicated integration skills — is in scope (e.g. a `pm/jira-push` skill). *Replacing* them is not.
- **Not an exhaustive spec generator.** Not every artifact a thorough team would produce is in scope. The framework covers the *load-bearing* artifacts each methodology identifies; teams extend it via additional skills as needed.
- **Not a no-code platform.** The framework's outputs require a human (or downstream AI) to integrate, deploy, and operate. SpecOrigin shortens the source → product loop; it does not eliminate the loop.

## Success criteria

The framework succeeds when:

1. **The end-to-end path delivers a working software product.** A run that starts from vision + requirements docs produces — across all 7 scopes — artifacts that culminate in something a user can install, open, and use (e.g. an App). Not every run needs to ship to production, but the *path* from source to product must be operable.
2. **A developer opens `.specorigin/state/runs/<run-id>/` and finds artifacts they can use immediately** — diagrams render, mockups open in a browser, source code compiles, tests run.
3. **The artifacts are mutually consistent** — emitted code matches the interface contracts in arch/; emitted tests match the acceptance criteria in qa/; rendered diagrams match the data model in arch/.
4. **A team switches any profile axis (industry/tech/delivery/audience) and re-runs; both specs and implementation re-derive coherently** — no orphaned spec layer, no orphaned implementation layer.
5. **The framework works across the audience spectrum** — solo developer through mid-size team — with audience profiles adjusting artifact verbosity, role coverage, and integration expectations.
6. **The methodology is visible in the output** — an audit by an IREB/iSAQB/ISTQB/UXQB/IPMA-trained reviewer can trace each artifact to its methodology source.
7. **Token cost is competitive** — the structured approach is measurably cheaper than ad-hoc walks of the same work (Phase 1 measurement gate; revisited as Phase 2 for end-to-end cost).

## Confirmed positions (author review, 2026-05-11)

The author reviewed an earlier draft of this concept and confirmed the following positions. They are now load-bearing for next-step planning.

1. **End-to-end deliverable scope.** The bridge deliverables table is *illustrative*, not exhaustive. A **full skill audit** is required: walk every existing skill and identify whether a bridge counterpart is missing (e.g. does `arch/data-architecture` need a render-ER-diagram bridge? does `dev/observability-design` need a config-emission bridge?). The audit's output drives the bridge-layer skill list. Status: tracked in next actions.
2. **Delegation policy.** Author selected **Option B** (2026-05-11): the framework owns the *brief* (methodology + structured prompt); delegates code/test emission to a downstream code-gen agent via Claude Agent SDK subagent or analogous mechanism. The brief is the canonical bridge artifact; emitted code is captured for inspection but is downstream-derived. See [Delegation policy](#delegation-policy) below for the trade-off analysis.
3. **Methodology grounding.** Current five-methodology anchor is the baseline; additional methodologies (e.g. C4 model, OWASP, DDD, PCI-DSS, HIPAA) are added via profiles — not the core. Author is open to suggestions; concrete recommendations are tracked in next actions.
4. **External-system integration.** Tools like Jira, Linear, GitHub, Figma, Confluence are **integration targets**, not replacement targets. Integration skills (e.g. `pm/jira-push`, `dev/github-pr`, `ux/figma-export`) form a future *integration layer* on top of the bridge layer. The current architecture's three layers are: Specification → Bridge → Integration.
5. **Audience.** Primary user range: **solo developer → small/medium teams**, covering all SDLC roles (PM, architect, dev, QA, designer, security). Audience adaptation works the same way industry/tech/delivery adaptation works today: via profiles. This adds a **fourth profile axis** (audience), with values like `solo`, `small-team`, `mid-team`.

## Delegation policy

For bridge skills that emit code (like `dev/emit-code` or `qa/emit-tests`), there are two architectural approaches. This section explains both so the author can decide.

### The question

When a bridge skill needs to generate actual source code that compiles, follows the coding standard, fits the component design, and passes the tests — should the framework own that whole emission loop, or should it produce a *brief* and delegate execution to a specialized code-gen agent (Claude Agent SDK, or a downstream tool like Cursor)?

### Option A — Framework owns code emission end-to-end

The bridge skill itself contains all the logic to:
- Read the source spec (task, standard, component design, interfaces)
- Decide on file targeting (where do new files go in the project)
- Emit source code in the target language
- Iterate on compile errors (parse error output, fix the code, re-emit)
- Iterate on test failures (run tests, identify failures, fix the code)
- Handle language-specific idioms per tech profile

**Implications**: The framework grows to include language-specific code-gen modules, compiler/test-runner integration, iterative refinement loops. Effort: weeks per language. Maintenance: ongoing as language ecosystems evolve. Result: framework competes with Cursor/Claude Code/Copilot on terrain those tools are already excellent at.

### Option B — Framework owns the brief; delegates execution

The bridge skill produces a structured *brief* (a complete, methodology-grounded prompt that includes the spec + standard + component design + interface contracts + acceptance criteria + file targets). It then dispatches that brief to a code-gen agent (via Claude Agent SDK subagent, or a downstream invocation of Cursor/Claude Code), and captures the agent's output.

The framework owns:
- The methodology (what good code looks like for this scope)
- The brief shape (what context the code-gen agent needs)
- The consistency check (does the emitted code match the upstream specs?)

The downstream agent owns:
- Language-specific code emission
- Compile-fix loops
- Test-fix loops
- IDE-flavored conventions

**Implications**: The framework stays focused on its differentiator (methodology + cross-scope consistency). Language support is acquired *for free* from whatever code-gen tool is downstream. Failure mode: if the downstream agent doesn't follow the brief well, the framework's quality suffers — but the brief itself remains a durable, auditable artifact.

### Recommendation

**Option B**, for these reasons:
- The framework's unique value is *upstream methodology*, not code generation. Owning code generation duplicates existing tools without differentiated value.
- A brief is a *better deliverable* than emitted code in many cases — it captures intent durably; the code can be regenerated from it.
- Different teams use different code-gen tools; a brief-shaped output is tool-agnostic.

The brief becomes the canonical bridge artifact; emitted code is downstream output, captured into the run directory for inspection but not the framework's primary deliverable.

### Decision

**Option B, locked 2026-05-11.** The framework dispatches briefs to downstream code-gen agents. The brief — methodology-grounded, spec-derived, includes all context the downstream agent needs — is the durable, auditable artifact. Implications:

- Bridge skills like `dev/emit-code` and `qa/emit-tests` produce `brief.md` as their canonical output, plus a manifest describing the dispatch.
- A subagent (Claude Agent SDK on the Anthropic runtime; analogous mechanism on others) executes the brief. Its emitted source files land under the same run directory but are flagged as downstream-derived.
- Quality gates check (a) the brief's completeness against the upstream specs and (b) the emitted code's consistency with the brief.
- ADR-006's adoption plan and skill-level docs are updated to reflect this.

## Next actions

These are the concrete actions that fall out of the confirmed positions above. Author to prioritize/approve before any execution.

1. **Audit existing skills against bridge-deliverable candidates** (relates to confirmed position #1). Walk every existing skill across all 7 scopes, identify which ones should have a bridge counterpart, propose the bridge skill's name + output format. Output: an annotated skill inventory.
2. ~~**Decide delegation policy**~~ ✓ Done 2026-05-11 (Option B). ADR-006 updated.
3. ~~**Methodology recommendations**~~ ✓ Done 2026-05-11. See [`design/methodology-recommendations.md`](design/methodology-recommendations.md) — ranked candidates per scope, top-3 fragments to author first (C4 baseline adoption, DDD tech-fragment, NIST SSDF industry-fragment), open questions for author confirmation.
4. ~~**Audience profile axis design**~~ ✓ Done 2026-05-11. ADR-004 amended with 4th axis; three profiles authored (solo, small-team, mid-team); schemas updated. Resolver wiring ✓ shipped 2026-05-11 (`a90dc1e`): `resolve-project-profiles.ts` reads + merges the audience profile, emits `audience-profile-effective.json`, includes it in `cache_boundaries.tier_1`; resolver test suite extended from 9 → 12 cases (all green).
5. ~~**Integration layer ADR**~~ ✓ Done 2026-05-11 ([ADR-007](decisions/ADR-007-integration-layer.md), **Accepted** status — promoted same day after Phase A keystones + Phase B prerequisites + orchestrator wiring landed). Defines integration-skill contract, per-target dir + shared-helper pattern, idempotency + audit trail, auth + rate limiting, partial-success semantics, governance integration, planner architecture, initial target catalog (GitHub / Jira / Linear / Confluence / Figma), 3-phase adoption plan. Phase B per-target follow-ons + Phase C catalog expansion deferred to demand-driven authoring.
6. **First bridge skill** — start Wave A per ADR-006 (`arch/render-diagrams` recommended as the first proof).

Author can sequence these or approve them in parallel. The current `M` measurement work remains paused per ADR-006's scope decision.

