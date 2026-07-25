---
name: dev-emit-view
description: Emit top-level view / screen / page code (web pages, mobile screens, desktop windows) from wireframes + IA + content-strategy + interactions. Subagent-delegated.
metadata:
  canonical_name: dev/emit-view
  requires_aspects:
  - frontend
  layer: bridge
  consumes:
  - dev/decompose-tasks/tasks.json
  - ux/wireframe-spec/wireframes.json
  - ux/information-architecture/ia.json
  - ux/interaction-design/interactions.json
  - ux/design-system/design-system.json
  - ux/accessibility-spec/spec.json
  - ux/content-strategy/content-strategy.json
  - ux/content-strategy/microcopy.json
  - ux/content-strategy/terminology.json
  - dev/coding-standard/standard.json
  delegation: subagent
  max_iterations: 5
  produces:
  - dev/emit-view/<task-id>/brief.md
  kind: capability
  exec: llm
---
# `dev/emit-view`

## When to Use

Use this skill to emit **top-level view code** — a complete navigable destination (web page, mobile screen, desktop window). Dispatched per task in `tasks.json` whose `target_type` is `view`.

Distinct from `dev/emit-ui` (which emits reusable building-block components used *inside* views). emit-view produces routes/pages; emit-ui produces buttons/modals/cards.

Subagent-delegated. The Wave B subagent contract established by [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md#wave-b-subagent-contract-established) applies — `brief.md` is canonical, emitted source is downstream-derived, split quality gates.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections (view-specific)

The brief assembled by this skill includes the 8 generic Wave B sections plus view-specific content:

1. **Task metadata** — from `tasks.json` (incl. `target_metadata.wireframe_id` linking to the wireframe spec)
2. **Wireframe spec** — the WF-XXXX entry from `wireframes.json` with its regions, breakpoints, priority order
3. **IA context** — the IA node this view occupies (from `ia.json`); parent + siblings for breadcrumb context
4. **Interaction patterns** — IXN-XXXX entries from `interactions.json` referenced by the wireframe's action regions
5. **Accessibility requirements** — applicable WCAG rules from `accessibility-spec.json` + ARIA conventions
6. **Content** — voice + tone-register from `content-strategy.json`; microcopy patterns; terminology dictionary (the subagent uses canonical terms only)
7. **Coding-standard guardrails** — formatter / linter / framework conventions from `coding-standard.json`
8. **Tech-stack context** — language + framework (React / Vue / Svelte / SwiftUI / Compose / Qt / etc.); target dir per scaffold-project; routing convention (Next.js pages, React Router, Vue Router, mobile native nav)
9. **Existing-code context** — placeholders from scaffold-project; sibling views already emitted (for navigation linking)

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-view/<task-id>/brief.md`                      |
| Bridge manifest    | `<run-dir>/dev/emit-view/<task-id>/manifest.json`                 |
| Summary            | `<run-dir>/dev/emit-view/<task-id>/summary.md`                    |
| Subagent transcript | `<run-dir>/dev/emit-view/<task-id>/subagent-transcript.jsonl`    |
| Emitted source     | `<scaffold-project>/<framework-route-dir>/...` (downstream-derived)        |

Manifest follows the Wave B subagent contract: `delegation: "subagent"`, `brief_canonical: true`.

## Quality gates

- **brief_completeness_check** — all 9 sections populated; wireframe id resolves; IA node resolves; referenced interactions exist; content-strategy terms used only from terminology dictionary
- **code_consistency_check** — emitted view renders the wireframe's regions in declared priority; ARIA landmarks match wireframe region purposes; copy strings match microcopy patterns + terminology

## Definition of Done

1. `brief.md` includes all 9 sections
2. Subagent dispatched (within `max_iterations=5` cap)
3. Emitted source files registered with `downstream_derived: true`
4. Routing wired up: the view is reachable from its IA-parent navigation
5. Quality gates ran (both checks)

See [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) for shared Wave B subagent contract details (iteration caps, error handling, manifest shape, audit trail).
