---
name: ux-clickdummy-spec
description: Specify clickable prototype scenarios (click paths, transitions, state changes) per journey for usability testing.
metadata:
  canonical_name: ux/clickdummy-spec
  produces:
  - ux/clickdummy-spec/clickdummies.json
  - ux/clickdummy-spec/coverage.json
  kind: capability
  exec: llm
---
# `ux/clickdummy-spec`

## When to Use

Use this skill to author the project's `ClickdummySpecs`: structured *specifications* for clickable prototypes — page-to-page click paths, transitions, hover/focus/active states, and stub data per scenario. The output is a *specification* that drives a downstream prototyping tool (Figma prototype, Axure, Marvel, Proto.io, code-generated prototype); the working clickdummy itself is downstream.

Typical position: after `ux/wireframe-spec`, before `ux/usability-test-plan` (which targets clickdummies in test_artifact: clickdummy mode).

Do **not** use this skill to:
- Build the actual interactive prototype — downstream tooling produces the working clickable.
- Author production code — the clickdummy is throwaway, not implementation.
- Specify backend behavior — clickdummies use stub data, not real persistence.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.wireframe_specs_path` — `WireframeSpecs` from `ux/wireframe-spec`.
- `parameters.interactions_path` — `InteractionDesigns` from `ux/interaction-design`.
- `parameters.journey_maps_path` — `JourneyMaps`.
- `parameters.scope_journeys[]` (optional) — journey ids to clickdummy. Default: critical-path journeys (those with `must`-priority linked acceptance criteria).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §5 (Producing prototypes — interactive). Full catalog + supplementary references (Sketch-style storyboarding; user-flow diagramming; "happy path + 1 error case" minimum-viable-prototype principle): `docs/methodology/ux-scope.md`. The output drives downstream prototyping tools that consume structured flow + state specifications.

Procedure:

1. **Per scope journey**, produce a clickdummy scenario:
   - `id` — `CD-<NNNN>`.
   - `linked_journey` — journey id.
   - `entry_wireframe` — starting `WF-<NNNN>`.
   - `goal` — what the participant accomplishes when the path completes.
2. **Click path** — ordered steps:
   - Each step: `from_wireframe`, `interaction_id`, `user_action` (click / type / keyboard-shortcut / select), `target_element` (within-wireframe region id), `to_wireframe`.
   - Transition type: `instant | animated | slide | fade | progress-spinner-then-page` (per `ux/interaction-design` feedback timing).
3. **State variations.** For interactive components in the path, declare which states the clickdummy must demonstrate:
   - Default / hover / focus / active for buttons.
   - Empty / partial / full for forms.
   - Loading / success / error for async operations.
4. **Stub data.** What pre-filled data the clickdummy uses:
   - `stub_data_refs[]` — points at fixture data sources (e.g. "show 5 inventory items with mixed stock levels"; concrete fixtures live in `qa/test-data-strategy`).
   - Stub data must support the journey's branching (if the journey has an "out-of-stock" branch, stub data has an out-of-stock item ready).
5. **Branching.** Per journey alternative flow, define the branch trigger (input that diverts the path) and the alternative path through the wireframes.
6. **Anti-padding guard.** Clickdummies are scenario-focused, not exhaustive. Producing > 1 clickdummy per critical-path journey × persona is over-specification. Surface as a clarification.

**Dispatch mode hint:** *heavy* on multi-journey + multi-persona specs.

## Outputs

| Output                  | Path                                                              |
| ----------------------- | ----------------------------------------------------------------- |
| Clickdummy specs        | `<run-dir>/ux/clickdummy-spec/clickdummies.json`         |
| Coverage map (J → CD)   | `<run-dir>/ux/clickdummy-spec/coverage.json`             |
| Summary                 | `<run-dir>/ux/clickdummy-spec/summary.md`                |

`clickdummies.json` shape: `{ run_id, generated_at, clickdummies: [ClickdummySpec...] }`.

## Error Handling

- **Wireframes or interactions missing** — fail.
- **Click path step references unknown wireframe / interaction** — fail.
- **Branching trigger not in the linked journey's alternative_flows** — fail (orphan branch).
- **Stub data ref to a fixture that doesn't exist** — emit but flag for `qa/test-data-strategy` follow-up.

## Definition of Done

1. Every scope journey has at least one clickdummy scenario.
2. Every click path is a connected sequence with no orphan steps.
3. Every interactive component in the path declares its state variations.
4. Branching covers every alternative_flow of the linked journey.
5. `summary.md` is ≤ 200 words; clickdummy count + total path length + state variations covered.
