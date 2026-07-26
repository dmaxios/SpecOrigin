---
name: dev-refactoring-plan
description: Risk-ordered brownfield refactoring backlog — hotspot-driven increments, each gated on characterization coverage, with explicit safety preconditions and rollback notes. Plans the safe change the opening chain discovered.
metadata:
  canonical_name: dev/refactoring-plan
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

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
