---
name: ux-accessibility-spec
description: Specify WCAG-aligned accessibility requirements per component / interaction.
metadata:
  canonical_name: ux/accessibility-spec
  produces:
  - ux/accessibility-spec/spec.json
  - ux/accessibility-spec/wcag-coverage.json
  kind: capability
  exec: llm
---
# `ux/accessibility-spec`

## When to Use

Use this skill to author the project's `AccessibilitySpec`: which WCAG success criteria apply, at what conformance level, per component or interaction. Typical position: after `ux/interaction-design` (and after wireframe/clickdummy specs if present), before `ux/usability-test-plan`.

Do **not** use this skill to audit a running system — that's an operational accessibility audit, distinct from the spec. Don't use it to author screen-reader testing scripts — that's per-test detail.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.interactions_path` — `InteractionDesigns` from `ux/interaction-design`.
- `parameters.ia_path` — `InformationArchitecture`.
- `parameters.target_conformance_level` (optional) — `A | AA | AAA`. Default `AA`. AAA is rare; A is below most regulatory floors.
- `parameters.regulatory_context[]` (optional) — `[adaa-section-508, en-301-549, gdpr-art-25, ...]`. Influences which WCAG criteria are mandatory.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §3 (Specifying user requirements with accessibility) + WCAG 2.x success criteria (W3C). Full catalog + supplementary references (ATAG, WAI-ARIA, EAA): `docs/methodology/ux-scope.md`.

Procedure:

1. **Filter WCAG criteria by target conformance level.** AA includes all A criteria + the AA delta (≈ 50 criteria total at AA). AAA adds another ~28.
2. **Map criteria to interactions/components.** For each criterion:
   - Universal criteria (e.g. 1.4.3 Contrast Minimum) apply to every component.
   - Component-specific criteria (e.g. 2.4.6 Headings and Labels) apply where the component type matches.
   - Interaction-specific criteria (e.g. 2.1.1 Keyboard) apply to every interactive element.
3. **For each (criterion × component/interaction):**
   - `id` — `AS-<NNNN>`.
   - `criterion` — WCAG criterion id (`1.4.3`).
   - `level` — `A | AA | AAA`.
   - `target` — `interaction:IXN-<NNNN>` or `component:CMP-<NNNN>` or `system-wide`.
   - `requirement` — concrete, testable acceptance criterion (e.g. "Foreground contrast ratio ≥ 4.5:1 against the background for body text; ≥ 3:1 for large text and UI components").
   - `verification_method` — `automated-tool` (axe / WAVE / pa11y) | `manual-keyboard` | `screen-reader-test` | `expert-review`.
   - `regulatory_anchor[]` — when a criterion is also required by a named regulatory framework, list the references.
4. **Cross-reference fitness functions.** Accessibility-aligned fitness functions in `arch/fitness-spec` (when they exist) tie back here. Promote untied accessibility requirements to fitness functions when measurement is needed.
5. **Component-state coverage.** Each interactive component's state coverage (from `ux/interaction-design`'s state machine) needs accessibility coverage per state — `loading`, `error`, `success` states each have their own ARIA semantics requirements.

**Dispatch mode hint:** *heavy* — many criteria × many targets.

## Outputs

| Output                    | Path                                                              |
| ------------------------- | ----------------------------------------------------------------- |
| Accessibility spec        | `<run-dir>/ux/accessibility-spec/spec.json`              |
| WCAG-criterion coverage   | `<run-dir>/ux/accessibility-spec/wcag-coverage.json`     |
| Summary                   | `<run-dir>/ux/accessibility-spec/summary.md`             |

`spec.json` shape: `{ run_id, generated_at, target_conformance_level, regulatory_context, requirements: [AccessibilityReq...] }`.

## Error Handling

- **Interactions missing** — fail; spec anchors on interactions.
- **Conformance level out of range** — fail.
- **Regulatory context names a framework whose required criteria conflict with the target conformance level** — emit the spec but flag in summary.

## Definition of Done

1. Every interaction has at least one accessibility requirement (typically multiple).
2. Every required criterion at the target level has at least one applied requirement.
3. Every requirement has `verification_method` populated.
4. Component-state coverage is documented per interaction (loading / error / success / empty).
5. `summary.md` is ≤ 200 words; criterion coverage stats + verification-method breakdown.
