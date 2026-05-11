# Project concept

> **For author review.** This document records the *objective* of the project so author and assistant share one mental model going forward. It deliberately captures intent, not architecture — for architecture, see [`decisions/ADR-001-specorigin-architecture.md`](decisions/ADR-001-specorigin-architecture.md) and [`decisions/ADR-006-implementation-bridge.md`](decisions/ADR-006-implementation-bridge.md). The implementation-bridge expansion (ADR-006) was decided after observing that the current artifacts felt "too abstracted" and stopped short of what a developer or designer can use directly.

## One-sentence objective

**SpecOrigin is an AI-collaborator framework for the full software development lifecycle — it produces both the structured specifications that describe what to build *and* the implementation artifacts (diagrams, code, tests, mockups) that follow from them.**

## The problem this solves

Software teams routinely under-invest in the upstream SDLC artifacts that decide whether a project succeeds: requirements that are testable, architectures that are coherent, threat models that are honest, test strategies that match the code's reality, UX research that's grounded in users, project plans that are realistic. When these artifacts exist at all, they're often inconsistent with each other and disconnected from what gets built.

AI coding assistants (Claude Code, Cursor, Copilot) are excellent at the *downstream* half — generating code from a clear brief. They are weaker at the *upstream* half — producing the brief itself with methodology rigor and cross-scope consistency.

SpecOrigin's role is to systematize the upstream layer *and* trigger the downstream layer, so the path from source documents (PRD, stakeholder notes, regulatory constraints) to working software is one coherent, methodology-grounded flow.

## End-to-end deliverables, per scope

What the framework produces from one run on a project's source documents:

| Scope | Spec deliverable (current) | Implementation deliverable (planned per ADR-006) |
| --- | --- | --- |
| **re/** (Requirements) | Requirements, BUCs, quality scores, defects | — (specs are the deliverable) |
| **arch/** (Architecture) | Component set, data model, interfaces, dep graph, fitness specs | **Rendered diagrams** (entity, component, dependency views — viewable in VS Code via Mermaid) |
| **sec/** (Security) | Threat model (STRIDE), compliance check (GDPR/…), policy violations | — (specs are the deliverable) |
| **dev/** (Development) | Coding standard, tasks, dependency policy, observability design | **Source code** (per task, in the tech profile's language/framework) + project scaffolding |
| **qa/** (Quality) | Test plan, acceptance criteria, test cases, regression set | **Test code** (executable tests in the target framework) + test fixtures |
| **ux/** (User Experience) | Personas, journey maps, IA, interaction design, wireframe specs, clickdummy specs, accessibility spec | **Rendered wireframes** (HTML+CSS pages) + **clickdummy** (static site, browser-openable) |
| **pm/** (Project Management) | Charter, stakeholder map, risk register, schedule, decision log, status template | Already renders to markdown (Gantt, RACI); richer formats optional |

When a developer or designer opens `spor/runs/<run-id>/` they should be able to **see, run, or compile** the artifacts — not just read JSON specs.

## What "spec-driven" means here

The "Spec" in the project name refers to the framework's *starting point*, not its terminus:

```
  Source documents
  (PRDs, notes, regs)
         │
         ▼
  Methodology-grounded
  specifications        ◄── this is what the framework currently produces
         │
         ▼
  Implementation
  artifacts             ◄── this is what the framework MUST also produce
  (diagrams, code,         (added per ADR-006, currently being built)
   tests, mockups)
```

Specs are durable; they're the *contract* between intent and execution. Implementation is derived from specs and stays consistent with them through the framework's governance checks.

## Key constraints

1. **Methodology-grounded.** Each scope is anchored in a recognized methodology: IREB CPRE-FL (re/), iSAQB CPSA-F (arch/), ISTQB CTFL (qa/), UXQB CPUX-F (ux/), IPMA ICB 4.0 (pm/). dev/ and sec/ use aggregate methodologies. The methodology is the source of *what good looks like*; the framework is the *operationalization*.
2. **Clean-room IP boundary.** No proprietary terminology, no artifact copying, fresh decision sequence (ADR-001+). The framework is independently authored.
3. **Runtime-neutral.** The same skills, planners, and orchestrators work under Claude Code, Cursor, Copilot Agent Mode, or any agentic harness that respects the runtime contract (ADR-002). No single AI provider is load-bearing.
4. **Configuration-driven.** Project conventions are pinned via profiles (industry × technology × delivery style). Switching a profile re-derives both the specs and the implementation artifacts consistently.
5. **Human-in-the-loop.** The author approves plans before execution (PLAN & APPROVE); the framework does not auto-execute irreversible work.

## What this project IS NOT

Explicit non-goals — flagged here because they're the boundaries where misunderstandings have lived:

- **Not a replacement for AI coding assistants.** Bridge skills that emit code may *delegate* to a subagent (Claude Agent SDK, etc.) rather than reinvent code-generation tooling.
- **Not an IDE.** No interactive editor, no real-time linting, no in-place refactoring. The framework produces durable artifacts; editing them is the user's job in their tool of choice.
- **Not a CI/CD platform.** The framework emits code + tests, but does not run pipelines, deploy services, or manage environments.
- **Not a project-management SaaS.** pm/ skills produce charter / risk / schedule artifacts; they do not replace Jira, Linear, or Asana.
- **Not an exhaustive spec generator.** Not every artifact a thorough team would produce is in scope. The framework covers the *load-bearing* artifacts each methodology identifies; teams extend it as needed.
- **Not a no-code platform.** The framework's outputs require a human (or downstream AI) to integrate, deploy, and operate. SpecOrigin shortens the upstream → downstream loop; it does not eliminate the loop.

## Success criteria

The framework succeeds when:

1. **A developer opens `spor/runs/<run-id>/` and finds artifacts they can use immediately** — diagrams render, mockups open in a browser, source code compiles, tests run.
2. **The artifacts are mutually consistent** — emitted code matches the interface contracts in arch/; emitted tests match the acceptance criteria in qa/; rendered diagrams match the data model in arch/.
3. **A team switches tech profile and re-runs; both specs and implementation re-derive coherently** — no orphaned spec layer, no orphaned implementation layer.
4. **The methodology is visible in the output** — an audit by an IREB/iSAQB/ISTQB/UXQB/IPMA-trained reviewer can trace each artifact to its methodology source.
5. **Token cost is competitive** — the structured approach is measurably cheaper than ad-hoc walks of the same work (Phase 1 measurement gate; revisited as Phase 2 for end-to-end cost).

## Open questions for author confirmation

If any of the below misrepresents your intent, flag it and we adjust before continuing:

1. **End-to-end deliverable scope.** Is the per-scope table above (rendered diagrams in arch, source code in dev, executable tests in qa, rendered wireframes + clickdummy in ux) the right scope? Anything missing? Anything you'd remove?
2. **Delegation policy.** When bridge skills emit code, is it acceptable that they delegate to a downstream code-gen agent (Claude Agent SDK or analogous) rather than emit every byte themselves? Or do you want the framework to own the code-emission loop end-to-end?
3. **Methodology grounding.** Is the five-methodology anchor (IREB/iSAQB/ISTQB/UXQB/IPMA + aggregate for dev/sec) the right foundation, or do you want additional methodology pins (e.g. C4 model explicitly for arch, ITIL for ops, SAFe for delivery)?
4. **Out-of-scope items.** Are the non-goals above all correctly out of scope? Or would you want any of them brought back in (e.g. should pm/ integrate with Jira/Linear, or stay purely artifact-emitting)?
5. **Audience.** Who's the primary user? Solo developer / small team / enterprise architect / methodology auditor? Different audiences imply different polish levels on different artifacts.

Once these are confirmed, the next-step discussion has a stable foundation.
