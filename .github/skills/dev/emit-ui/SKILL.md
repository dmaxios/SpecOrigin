---
name: dev-emit-ui
description: Emit reusable UI component code (buttons, modals, cards, form fields) — the building blocks shared across views — from interactions + accessibility-spec + content-strategy. Subagent-delegated.
metadata:
  canonical_name: dev/emit-ui
  requires_aspects:
  - frontend
  layer: bridge
  consumes:
  - dev/decompose-tasks/tasks.json
  - ux/interaction-design/interactions.json
  - ux/design-system/design-system.json
  - ux/accessibility-spec/spec.json
  - ux/content-strategy/content-strategy.json
  - ux/content-strategy/microcopy.json
  - dev/coding-standard/standard.json
  delegation: subagent
  max_iterations: 5
  produces:
  - dev/emit-ui/<task-id>/brief.md
  kind: capability
  exec: llm
---
# `dev/emit-ui`

## When to Use

Use this skill to emit **reusable UI building blocks** — components that are not tied to a specific route but used across multiple views (Button, Modal, DataTable, FormField, etc.). Dispatched per task in `tasks.json` whose `target_type` is `ui`.

Distinct from `dev/emit-view` (which emits navigable top-level destinations). UI components live in a `components/` library; views compose them.

Subagent-delegated. Wave B subagent contract from [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) applies.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections (UI-component-specific)

1. **Task metadata** — `target_metadata` specifies the component name + variant set (e.g. `Button` with variants `primary | secondary | danger | ghost`)
2. **Interaction patterns** — IXN-XXXX entries from `interactions.json` this component implements (hover / focus / active / disabled / loading states)
3. **Accessibility requirements** — applicable WCAG rules for the component class (form inputs need labels; buttons need accessible names; dialogs need focus trapping)
4. **Microcopy patterns** — generic patterns from `content-strategy.microcopy.json` that apply to this component (button verb conventions; error-message wording for FormField)
5. **Coding-standard guardrails** — framework conventions (function component vs class; props typing; styling approach)
6. **Tech-stack context** — language + framework + styling approach (CSS modules / styled-components / tailwind / etc.)
7. **Variant matrix** — every state × variant combination the subagent must render (default × primary; hover × secondary; …) — drives test-case coverage too
8. **Existing-code context** — sibling components in the same library + the design tokens / theme config (from a future `dev/emit-styles` if available)

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-ui/<task-id>/brief.md`                        |
| Bridge manifest    | `<run-dir>/dev/emit-ui/<task-id>/manifest.json`                   |
| Summary            | `<run-dir>/dev/emit-ui/<task-id>/summary.md`                      |
| Subagent transcript | `<run-dir>/dev/emit-ui/<task-id>/subagent-transcript.jsonl`      |
| Emitted source     | `<scaffold-project>/components/<ComponentName>/...` (downstream-derived)   |

Per-component output typically includes: the component file, a styles file, a stories file (Storybook / Histoire) if applicable, a test file with variant coverage.

## Quality gates

- **brief_completeness_check** — all 8 sections; every state in `interactions.json` referenced; every variant declared; accessibility rules cited
- **code_consistency_check** — every variant × state in the brief has a code path; ARIA attributes match accessibility spec; component name matches task metadata; styles use design tokens (when present) not hardcoded values

## Definition of Done

1. `brief.md` includes all 8 sections
2. Subagent dispatched (within `max_iterations=5` cap)
3. Emitted component, styles, optional stories, test files registered with `downstream_derived: true`
4. Component exports match conventional name (default export or named export per coding-standard)
5. Quality gates ran

See [`dev/emit-api`](../../../../specorigin/skills/dev/emit-api/SKILL.md) for shared Wave B subagent contract.
