---
name: dev-emit-state
description: Emit FE state-management code (Redux / Zustand / Pinia / Signals / Compose state holders / SwiftUI ObservableObjects) from state-models + interactions + IA. Subagent-delegated.
metadata:
  canonical_name: dev/emit-state
  requires_aspects:
  - frontend
  layer: bridge
  consumes:
  - dev/decompose-tasks/tasks.json
  - arch/state-model/state-models.json
  - ux/interaction-design/interactions.json
  - ux/information-architecture/ia.json
  - arch/error-catalog/error-catalog.json
  - dev/coding-standard/standard.json
  delegation: subagent
  max_iterations: 5
  produces:
  - dev/emit-state/<task-id>/brief.md
  kind: capability
  exec: llm
---
# `dev/emit-state`

## When to Use

Use this skill to emit **FE state-management code** — stores, reducers, slices, signals, observables. Dispatched per task in `tasks.json` whose `target_type` is `state`.

FE state mirrors BE state machines where shared (e.g. an order's `state` field on the FE matches the BE order's state machine). FE-only state (UI ephemera: modal-open, dropdown-expanded, form-dirty) lives here too but is not derived from BE state-models — it's derived from interactions + view requirements.

Subagent-delegated. Wave B subagent contract from [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) applies.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections (state-specific)

1. **Task metadata** — `target_metadata` distinguishes BE-mirrored state (cite the state-model entity) vs FE-only state (cite the view/interaction)
2. **Source state model** — when BE-mirrored: the `state-models.json` entry. The FE state mirrors BE states + transitions; transition triggers may come from user actions OR from server-pushed events
3. **Interactions** — when FE-only: IXN-XXXX entries that drive state transitions (form-submit, modal-open, dropdown-toggle)
4. **IA context** — which view(s) consume this state; whether it's local-to-component, scoped-to-route, or global
5. **Error catalog** — errors the state holder must surface (e.g. failed API call → error-state)
6. **Coding-standard guardrails** — state-management library choice per tech profile; immutability conventions; selector patterns
7. **Tech-stack context** — Redux Toolkit / Zustand / Pinia / Jotai / Signals (Preact/Solid) / SwiftUI `@State` + `@Observable` / Jetpack Compose `mutableStateOf` / etc.
8. **Existing-code context** — sibling state stores; shared types from `dev/emit-lib`

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-state/<task-id>/brief.md`                     |
| Bridge manifest    | `<run-dir>/dev/emit-state/<task-id>/manifest.json`                |
| Summary            | `<run-dir>/dev/emit-state/<task-id>/summary.md`                   |
| Subagent transcript | `<run-dir>/dev/emit-state/<task-id>/subagent-transcript.jsonl`   |
| Emitted source     | `<scaffold-project>/<state-or-stores-dir>/...` (downstream-derived)        |

## Quality gates

- **brief_completeness_check** — all 8 sections; state-model citation present (when BE-mirrored) or interactions present (when FE-only); IA scope declared
- **code_consistency_check** — emitted state shape matches state-model entity (when BE-mirrored); transitions allowed match state-model graph; selectors are typed; no business logic in reducers (kept pure)

## Definition of Done

1. `brief.md` includes all 8 sections
2. Subagent dispatched (within `max_iterations=5` cap)
3. State holder emitted in the framework-conventional location
4. Transitions match state-model (when BE-mirrored)
5. Quality gates ran

See [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) for shared Wave B subagent contract.
