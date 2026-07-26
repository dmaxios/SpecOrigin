---
name: arch/tech-selection
description: Greenfield stack decision support — evaluate candidate technologies against requirements, quality attributes, and constraints; emit a reasoned recommendation + suggested project_description pinning + decision-record input. Proposes; the human pins.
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

<!-- include: path-discipline.md -->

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

<!-- include: standalone-substitution.md -->
