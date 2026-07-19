---
name: ux-interaction-design
description: Specify interaction patterns and component states for user-facing components.
metadata:
  canonical_name: ux/interaction-design
  produces:
  - ux/interaction-design/interactions.json
  - ux/interaction-design/state-coverage.json
  kind: capability
  exec: llm
---
# `ux/interaction-design`

## When to Use

Use this skill to author the project's `InteractionDesign`: behavioral specifications for user-facing components — what happens when users interact, what states components transition through, what feedback is given. Typical position: after `ux/information-architecture`, before `ux/accessibility-spec` and `ux/usability-test-plan`.

Do **not** use this skill to author visual designs (colors, typography, exact spacing) — those are downstream of the design system, not part of interaction specification. Don't author code.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.bucs_path` — `BUCSet`.
- `parameters.personas_path` — `PersonaSet`.
- `parameters.ia_path` — `InformationArchitecture` from `ux/information-architecture`.
- `parameters.interfaces_path` (optional) — `InterfaceContracts`. Each user-facing interface has at least one interaction.
- `parameters.fitness_specs_path` (optional) — `FitnessSpecs` related to performance / response-time anchor interaction-design feedback timings.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §4 (Designing the user interaction). Full catalog + supplementary references (Nielsen's 10 usability heuristics; Norman *The Design of Everyday Things* — affordance/signifier/feedback model): `docs/methodology/ux-scope.md`.

Procedure:

1. **Identify interaction surfaces.** For each BUC primary + alternative flow, list the user-facing interactions:
   - `id` — `IXN-<NNNN>`.
   - `linked_to` — `buc_id` + `flow_ref`.
   - `surface_type` — `form | list | detail | wizard | dashboard | dialog | command-palette | …`.
   - `trigger` — what initiates the interaction (button, link, keyboard shortcut, scheduled event).
2. **For each interaction, specify:**
   - **Affordances** — what the UI offers (buttons, links, inputs).
   - **Signifiers** — visual / textual cues that communicate the affordance.
   - **State machine** — `idle → in-progress → success | error | empty`.
   - **Feedback timing** per state (per Nielsen's response-time guidelines, anchored on relevant fitness functions):
     - < 100ms: feels instantaneous; no progress indicator needed.
     - 100ms–1s: minimal feedback (cursor change, subtle indicator).
     - 1–10s: progress indicator required; tell user what's happening.
     - \> 10s: long-running indicator + cancellation + estimated time.
   - **Error recovery** — what users can do when things go wrong; never dead-end users.
   - **Confirmation policy** — destructive actions require confirmation; reversible actions don't (per *recognition over recall* + *error prevention*).
3. **Cross-reference fitness functions.** Performance NFRs that constrain feedback timing surface as `slo_ref[]` per interaction.
4. **State coverage.** For every interaction, verify the empty / success / error / loading / partial states are all addressed. Interactions that don't have all five states defined surface as gaps.

**Dispatch mode hint:** *heavy* — many interactions across BUCs with detailed state work each.

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Interaction designs   | `<run-dir>/ux/interaction-design/interactions.json`      |
| State coverage map    | `<run-dir>/ux/interaction-design/state-coverage.json`    |
| Summary               | `<run-dir>/ux/interaction-design/summary.md`             |

`interactions.json` shape: `{ run_id, generated_at, interactions: [Interaction...] }`.

## Error Handling

- **Required input missing** — fail.
- **Interaction with incomplete state coverage** — emit but flag in `state-coverage.json` as `gap: true`.
- **Performance fitness function with no corresponding `slo_ref` on interactions** — emit but flag.

## Definition of Done

1. Every BUC primary flow has at least one interaction specified.
2. Every interaction has all five core states (empty / loading / success / error / partial) addressed.
3. Every destructive action has a confirmation policy.
4. Performance-fitness-relevant interactions have `slo_ref[]`.
5. `summary.md` is ≤ 200 words; interaction count + state-coverage stats.
