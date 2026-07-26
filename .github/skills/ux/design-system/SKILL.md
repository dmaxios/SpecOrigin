---
name: ux-design-system
description: Specify the visual design system — design tokens (color, typography, spacing), component inventory with usage rules, responsive breakpoints, and error/empty/loading state styling. The wireframe-to-implementation bridge dev/emit-ui consumes.
metadata:
  canonical_name: ux/design-system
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

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
