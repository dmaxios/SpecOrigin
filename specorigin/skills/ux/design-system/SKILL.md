---
name: ux/design-system
description: Specify the visual design system — design tokens (color, typography, spacing), component inventory with usage rules, responsive breakpoints, and error/empty/loading state styling. The wireframe-to-implementation bridge dev/emit-ui consumes.
kind: capability
exec: llm
standalone: true
consumes:
  - ux/wireframe-spec/wireframes.json
  - ux/interaction-design/interactions.json
produces:
  - ux/design-system/design-system.json
promotes_to: design-system
---
# `ux/design-system`

<!-- include: path-discipline.md -->

## When to Use

Bridge the gap between low-fidelity wireframes and implementation: specify what the UI actually *looks like* — token set (color, typography, spacing, elevation), component inventory with usage rules and variants, responsive breakpoints, and state styling (error/empty/loading/disabled). Without this, an emit-ui subagent invents visual identity on the fly. Not layout (wireframe-spec), not behavior (interaction-design), not copy (content-strategy) — appearance and its rules.

## Prerequisites

- `parameters.output_dir`; wireframes + interactions per declared consumes.
- Optional: `parameters.brand_constraints[]` (existing brand assets, mandated palettes), `parameters.accessibility_spec_path` (contrast targets fold into tokens).

## Skill Execution

1. Derive the token set; every token carries rationale (incl. WCAG contrast where accessibility spec is supplied).
2. Component inventory from wireframes + interactions: for each component, variants, states, token usage, and do/don't rules.
3. Breakpoint set with layout-adaptation rules per wireframe page class.
4. State styling: error/empty/loading/disabled as first-class specifications.

## Outputs

| Artifact | Path |
|---|---|
| `DesignSystem` (tokens, components, breakpoints, state styling) | `<run-dir>/ux/design-system/design-system.json` |

## Error Handling

Missing wireframes/interactions → structured error naming prerequisites. Brand constraints that conflict with accessibility targets surface as open items — never silently traded.

## Definition of Done

Every wireframe component appears in the inventory; every token carries rationale; breakpoints cover all page classes; state styling present for all four baseline states.

## Standalone

Invoked without a plan: elicit brand constraints and the component list interactively (screenshots or pasted wireframe notes suffice), emit directly; advisory outside the envelope.

<!-- include: standalone-substitution.md -->
