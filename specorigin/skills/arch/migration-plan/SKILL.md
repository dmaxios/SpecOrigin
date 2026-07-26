---
name: arch/migration-plan
description: As-found to to-be transition plan — strangler-style increments from architecture-recovery toward the selected target stack, each independently shippable with coexistence strategy and rollback. The bridge from discovery to transformation.
kind: capability
exec: llm
standalone: true
consumes:
  - arch/architecture-recovery/architecture-recovery.json
  - arch/tech-selection/tech-selection.json
produces:
  - arch/migration-plan/migration-plan.json
promotes_to: migration
---
# `arch/migration-plan`

<!-- include: path-discipline.md -->

## When to Use

When the as-found architecture (recovery) and a target direction (tech-selection, or a supplied to-be sketch) both exist: plan the transition as increments — strangler seams, coexistence mechanisms (routing, dual-write, adapters), cutover and rollback per increment. Code-level improvement within the current architecture is `dev/refactoring-plan`; this plans the architecture-level transformation.

## Prerequisites

- `parameters.output_dir`; recovery + tech-selection per declared consumes (a to-be sketch may substitute for tech-selection via `parameters.target_architecture_path`).

## Skill Execution

1. Diff as-found vs to-be: what transforms, what survives, what retires.
2. Identify seams (from recovery's boundaries + specialities); choose the coexistence mechanism per seam with rationale.
3. Sequence increments: each independently shippable, value-bearing where possible, with cutover condition + rollback; call out the point of no return explicitly if one exists.
4. Risk register entries for the top transition risks (feeds pm/risk-register).

## Outputs

| Artifact | Path |
|---|---|
| `MigrationPlan` (diff, seams, coexistence, increments, risks) | `<run-dir>/arch/migration-plan/migration-plan.json` |
| Transition brief (rendered) | `<run-dir>/arch/migration-plan/migration.md` |

## Error Handling

Missing recovery → structured error (migrating from an unknown as-found is guessing). No-seam monolith findings are stated honestly with the enabling-work increment, not papered over.

## Definition of Done

Every to-be delta assigned to an increment or explicitly deferred; every increment has coexistence + rollback; point-of-no-return named or declared absent.

## Standalone

Invoked without a plan: accept as-found/to-be descriptions interactively; emit an advisory transition sketch.

<!-- include: standalone-substitution.md -->
