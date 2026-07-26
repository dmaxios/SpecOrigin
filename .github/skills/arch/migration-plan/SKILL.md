---
name: arch-migration-plan
description: As-found to to-be transition plan — strangler-style increments from architecture-recovery toward the selected target stack, each independently shippable with coexistence strategy and rollback. The bridge from discovery to transformation.
metadata:
  canonical_name: arch/migration-plan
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

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
