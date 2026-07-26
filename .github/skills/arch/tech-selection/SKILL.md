---
name: arch-tech-selection
description: Greenfield stack decision support — evaluate candidate technologies against requirements, quality attributes, and constraints; emit a reasoned recommendation + suggested project_description pinning + decision-record input. Proposes; the human pins.
metadata:
  canonical_name: arch/tech-selection
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - re/extract-requirements/requirements.json
  - arch/quality-attributes/quality.json
  produces:
  - arch/tech-selection/tech-selection.json
  promotes_to: tech-selection
---
# `arch/tech-selection`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Greenfield mirror of `arch/tech-inventory`: where brownfield *detects* the stack, greenfield must *decide* it. Evaluate candidate stacks against the extracted requirements, quality attributes, stated constraints (team skills, hosting, budget, compliance), and the available tech profiles; recommend with reasoning. Not for detection (inventory) and not the decision itself — the recommendation feeds `arch/decision-record` and the user pins.

## Prerequisites

- `parameters.output_dir`; `parameters.requirements_path`, `parameters.quality_attributes_path` (declared consumes).
- Optional: `parameters.constraints[]` (team skills, hosting mandates, compliance), `parameters.candidates[]` (shortlist to evaluate; else derive a sensible one).

## Skill Execution

1. Derive the decision drivers: which requirements/quality attributes actually discriminate between stacks (most do not — say so).
2. Evaluate each candidate against the drivers + constraints; score with explicit reasoning per driver, no fake precision.
3. Recommend: primary + runner-up with the switch-conditions ("choose runner-up if X"). Map the recommendation onto `suggested_project_description` aspects and name matching tech profiles where they exist.
4. Emit decision-record input (context, options, drivers, decision, consequences) so `arch/decision-record` can mint the ADR on confirmation.

## Outputs

| Artifact | Path |
|---|---|
| `TechSelection` (drivers, evaluation, recommendation, suggested pinning, ADR input) | `<run-dir>/arch/tech-selection/tech-selection.json` |
| Selection brief (rendered) | `<run-dir>/arch/tech-selection/selection.md` |

## Error Handling

No requirements/quality attributes → structured error naming the prerequisites (a stack chosen without drivers is fashion, not architecture). Constraint conflicts (e.g. mandated host vs. required capability) surface as open items, never silently traded away.

## Definition of Done

Drivers explicit and traced to requirements; every candidate evaluated against every driver; recommendation carries switch-conditions; suggested pinning + ADR input emitted.

## Standalone

Invoked without a plan: elicit drivers and constraints interactively (pasted requirements suffice), evaluate, and emit the recommendation directly; pinning and the ADR remain the user's acts.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
