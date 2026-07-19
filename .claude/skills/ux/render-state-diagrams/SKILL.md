---
name: ux/render-state-diagrams
description: Render Mermaid stateDiagram from ux/interaction-design (UI states + transitions + guards). Inline.
metadata:
  layer: bridge
  consumes:
  - ux/interaction-design/interactions.json
  - ux/wireframe-spec/wireframes.json
---
# `ux/render-state-diagrams`

## When to Use

Use this skill to render **UI state diagrams** — Mermaid `stateDiagram-v2` per interactive component / flow showing states, transitions, guards, and entry/exit actions. Inline (no subagent).

Distinct from `arch/render-state-diagrams` (when authored — entity lifecycle state machines for backend domain) and `ux/render-journey-maps` (cross-touchpoint emotional journey). This skill is the **UI interaction state machine**: what the user sees + does.

Position: after `ux/interaction-design`. Companion to `ux/render-wireframes` (the wireframes show snapshots; this skill shows the transitions between them).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated `spor/artifacts/` / `spor/runs/` paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

## Brief sections

1. **Source interactions** — `ux/interaction-design/interactions.json` entries: components / flows with `states[]`, `transitions[]` (`from`, `to`, `trigger`, `guard?`, `action?`)
2. **Source wireframes** — `ux/wireframe-spec/wireframes.json` for cross-reference: which wireframe represents each state visually
3. **Diagram strategy** — one `stateDiagram-v2` per flow / component; `[*]` for initial / terminal pseudostates; `-->` for transitions; transition labels = `trigger / action [guard]` (UML-canonical)
4. **Accompanying narrative** — every diagram followed by a state-by-state markdown listing for accessibility (screen readers can't parse Mermaid)

## Emission procedure

1. **Per flow / component in `interactions.json`**, emit `<flow-slug>-states.mmd` containing a `stateDiagram-v2` block.
2. **States** — one node per `states[]` entry; nest composite states with `state ParentName { ... }`.
3. **Initial state** — `[*] --> InitialState` line; **terminal state** — `FinalState --> [*]`.
4. **Transitions** — `State1 --> State2 : trigger / action [guard]` (omit empty parts; UML syntax allows `trigger`, `trigger / action`, `trigger [guard]`, or all three).
5. **Entry / exit actions** — `state StateName : entry / fn(); exit / fn();` for entry/exit-bearing states.
6. **Cross-reference to wireframes** — emit `<flow-slug>-states.md` companion listing each state + the wireframe id rendering it visually + plain-language transition description.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `spor/runs/<run-id>/ux/render-state-diagrams/brief.md`            |
| Bridge manifest    | `spor/runs/<run-id>/ux/render-state-diagrams/manifest.json`       |
| Summary            | `spor/runs/<run-id>/ux/render-state-diagrams/summary.md`          |
| Mermaid diagrams   | `spor/runs/<run-id>/ux/render-state-diagrams/*.mmd`               |
| Markdown narratives | `spor/runs/<run-id>/ux/render-state-diagrams/*.md`               |

Manifest follows inline Wave A contract.

## Quality gates

- **brief_completeness_check** — 4 brief sections; interactions + wireframes resolvable
- **emission_consistency_check** — every flow / component in `interactions.json` has a diagram; every state appears in exactly one diagram (composite or top-level); every transition rendered; wireframe cross-references resolve

## Definition of Done

1. `brief.md` populated
2. Per-flow `.mmd` + accompanying `.md` emitted
3. All states + transitions rendered
4. Wireframe cross-references present
5. Quality gates ran
