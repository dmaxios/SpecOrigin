---
name: ux-wireframe-spec
description: Specify low-fidelity wireframes (page-level layout, content blocking, navigation placement) per IA entry point and interaction.
metadata:
  canonical_name: ux/wireframe-spec
  produces:
  - ux/wireframe-spec/coverage.json
  - ux/wireframe-spec/wireframes.json
  kind: capability
  exec: llm
---
# `ux/wireframe-spec`

## When to Use

Use this skill to author the project's `WireframeSpecs`: structured *specifications* for low-fidelity wireframes — page-level content blocking, hierarchy, navigation placement, and content-area definitions per IA entry point. The output is a *specification* a designer or UI-generation tool consumes; the rendered wireframe (Figma / Balsamiq / Sketch / generated SVG) is downstream.

Typical position: after `ux/interaction-design`, before `ux/clickdummy-spec` and `ux/usability-test-plan`.

Do **not** use this skill to:
- Author pixel-perfect mockups (those are visual-design / design-system work).
- Generate wireframe images directly — the skill produces structured specs that downstream tools render.
- Author screen-by-screen high-fidelity flows — that's clickdummy territory.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.ia_path` — `InformationArchitecture` from `ux/information-architecture`.
- `parameters.interactions_path` — `InteractionDesigns` from `ux/interaction-design`.
- `parameters.bucs_path` — `BUCSet`. Wireframes anchor on BUC primary flows.
- `parameters.scope[]` (optional) — list of IA entry points to wireframe. Default: all primary-nav entries + any IA entry points referenced by `must`-priority BUC primary flows.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §5 (Producing prototypes — low-fi). Full catalog + supplementary references (Garrett *The Elements of User Experience*; content-first design / GOV.UK content design patterns; progressive disclosure principles): `docs/methodology/ux-scope.md`.

Procedure:

1. **Per scope entry point**, produce a wireframe specification:
   - `id` — `WF-<NNNN>`.
   - `linked_ia_node` — IA entry point.
   - `linked_buc_flows[]` — BUC primary or alternative flows this page supports.
   - `viewport_breakpoints[]` — `mobile (≤ 480px) | tablet (≤ 1024px) | desktop (> 1024px) | print`. Default: `[mobile, desktop]`.
2. **Per breakpoint**, define the layout as ordered content regions:
   - `regions[]` — top-to-bottom content blocking. Each region:
     - `id` — within-page (`R-1`, `R-2`, …).
     - `purpose` — `header | navigation | hero | content-primary | content-secondary | sidebar | actions | footer | dialog | overlay`.
     - `content_summary` — what fills this region (in plain text; a designer or generator turns this into pixels).
     - `interactions_referenced[]` — `IXN-<NNNN>` ids that surface in this region.
     - `priority` — `must-display | should-display | could-display`. Drives responsive collapse rules.
3. **Responsive behavior:** for each breakpoint transition, declare collapse / reorder rules:
   - `must-display` regions persist across breakpoints.
   - `should-display` regions may collapse into accordions / drawers / overlays at narrower widths.
   - `could-display` regions may be hidden entirely on narrow viewports.
4. **Content priority order.** First-paint priority list: which regions must be in the initial render to support the BUC's primary flow. Anything not in the priority list can be lazy-loaded.
5. **Accessibility hints.** Per region, declare semantic role (header / nav / main / aside / footer per HTML5 landmarks) so the downstream renderer / designer knows the semantic structure. Cross-reference `ux/accessibility-spec` requirements that apply per region.
6. **Anti-padding guard.** Page count typically = IA primary-nav entries + a small fan-out (usually ≤ 2× the entry point count). Producing > 30 wireframes for a 5-component IA is over-specification; surface as a clarification.

**Dispatch mode hint:** *heavy* on multi-page specs. Parallel replicas (one per IA entry point) pay off when entries > 10.

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Wireframe specs       | `<run-dir>/ux/wireframe-spec/wireframes.json`            |
| Coverage map (IA → WF)| `<run-dir>/ux/wireframe-spec/coverage.json`              |
| Summary               | `<run-dir>/ux/wireframe-spec/summary.md`                 |

`wireframes.json` shape: `{ run_id, generated_at, wireframes: [WireframeSpec...] }`.

## Error Handling

- **IA or interactions missing** — fail.
- **Wireframe with no `linked_buc_flows[]`** — emit but flag (wireframe without a flow it serves is suspect).
- **Region with `purpose: actions` but no `interactions_referenced[]`** — fail (action regions must reference interactions).
- **Priority order omits a `must-display` region** — fail.

## Definition of Done

1. Every IA entry point in scope has at least one wireframe.
2. Every wireframe has at least one breakpoint specified.
3. Every region has `purpose` and `priority` populated.
4. Responsive behavior is specified for breakpoint transitions.
5. `summary.md` is ≤ 200 words; wireframe count + breakpoint coverage + priority distribution.
