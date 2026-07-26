---
name: dev/refactoring-plan
description: Risk-ordered brownfield refactoring backlog — hotspot-driven increments, each gated on characterization coverage, with explicit safety preconditions and rollback notes. Plans the safe change the opening chain discovered.
kind: capability
exec: llm
standalone: true
consumes:
  - arch/change-hotspots/hotspots.json
  - arch/architecture-recovery/architecture-recovery.json
  - qa/characterization-tests/characterization-suite.json
produces:
  - dev/refactoring-plan/refactoring-plan.json
promotes_to: refactoring
---
# `dev/refactoring-plan`

<!-- include: path-discipline.md -->

## When to Use

After the brownfield opening and characterization: plan refactoring as **risk-ordered increments** — what to change, in what order, each step gated on pinned behavior and sized to be abandonable. Architecture-level transitions (strangler, replatform) are `arch/migration-plan`; this plans code-level improvement within the current architecture.

## Prerequisites

- `parameters.output_dir`; hotspots + recovery + characterization suite per declared consumes.

## Skill Execution

1. Derive candidates: hotspot rank × recovery findings (specialities, style contradictions) × characterization coverage.
2. Per increment: goal, files, safety precondition (which pinned behaviors must be green), estimated blast radius, rollback note. Increments without characterization coverage are marked `blocked-on-pinning`, never scheduled hopeful.
3. Order by risk-reduction per unit of effort; emit the backlog with the explicit not-now list (touched-but-deferred, with reason).

## Outputs

| Artifact | Path |
|---|---|
| `RefactoringPlan` (ordered increments, gates, blast radii, not-now list) | `<run-dir>/dev/refactoring-plan/refactoring-plan.json` |

## Error Handling

Missing inputs → structured error naming the opening-chain prerequisites. An increment whose precondition cannot be pinned is surfaced as a seam problem, not skipped silently.

## Definition of Done

Every increment gated + rollback-noted; ordering rationale explicit; blocked-on-pinning and not-now lists present.

## Standalone

Invoked without a plan: accept supplied hotspot/recovery summaries (or derive coarsely from a walkthrough), emit an advisory backlog.

<!-- include: standalone-substitution.md -->
