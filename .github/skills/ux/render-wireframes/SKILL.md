---
name: ux-render-wireframes
description: Render low-fidelity HTML+CSS wireframe pages from the wireframe specifications, one viewable page per wireframe spec, with responsive breakpoints honored.
metadata:
  canonical_name: ux/render-wireframes
  layer: bridge
  consumes:
  - ux/wireframe-spec/wireframes.json
  - ux/wireframe-spec/coverage.json
  - ux/accessibility-spec/spec.json
  produces:
  - ux/render-wireframes/index.html
  - ux/render-wireframes/manifest.json
  - ux/render-wireframes/wireframe.css
  kind: capability
  exec: llm
---
# `ux/render-wireframes`

## When to Use

Use this skill to produce **viewable HTML+CSS wireframe pages** from the structured `wireframes.json` spec. Each wireframe spec becomes a self-contained `.html` file showing the page-level content blocking, navigation placement, region hierarchy, and responsive breakpoint behavior. Open in any browser to view.

These are **low-fidelity** renderings — boxes with placeholder text, semantic landmark structure, basic visual hierarchy. They are *not* visual designs (no brand colors, no typography choices beyond defaults, no imagery). The point is to see the *information architecture* and *layout structure* on a real browser viewport before committing pixels.

This is a *bridge-layer* skill: it consumes `ux/wireframe-spec` output and renders it; it does not change the underlying spec.

Position: after `ux/wireframe-spec` has produced `wireframes.json`. The pages are derived, not authored.

Do **not** use this skill to make wireframe-design decisions. If the rendered page reveals layout issues (missing region, wrong priority, broken responsive behavior), update the upstream spec via `ux/clarification-handler` and re-render.

## Prerequisites

- `parameters.wireframes_path` — path to `ux/wireframe-spec/wireframes.json`.
- `parameters.coverage_path` (optional) — path to `ux/wireframe-spec/coverage.json` (used to validate IA-coverage in the rendered index).
- `parameters.accessibility_path` (optional) — path to `ux/accessibility-spec/spec.json` (used to apply WCAG-aligned default semantic markup).
- `parameters.run_id` — active run id.
- `parameters.style` (optional) — `boxes | sketch | typed-skeleton`. Default `boxes`.
  - `boxes` — gray rectangles with region label + content summary in the box
  - `sketch` — slightly more illustrative; rounded corners, dashed borders, sketch-style typography
  - `typed-skeleton` — uses real HTML5 form fields / buttons / lists for action regions (closest to a real page)

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: UXQB CPUX-F (information architecture + visual hierarchy patterns) + WCAG 2.1 AA semantic-landmark conventions (every wireframe uses proper HTML5 landmarks per `ux/accessibility-spec`). The rendered output is low-fidelity by design; it answers "what's on the page and how is it arranged," not "what does it look like." Full catalog: [`docs/methodology/ux-scope.md`](../../../../docs/methodology/ux-scope.md).

Procedure:

1. **Per wireframe in `wireframes.json#wireframes[]`**:
   - Generate `<wireframe-id>.html` with one HTML page per wireframe ID
   - For each `viewport_breakpoint` in the spec, emit a CSS `@media` query block adjusting the region layout
2. **Region rendering — HTML structure:**
   - Map `region.purpose` to HTML5 landmark elements:
     - `header` → `<header role="banner">`
     - `navigation` → `<nav role="navigation">`
     - `hero` → `<section class="hero">`
     - `content-primary` → `<main role="main">`
     - `content-secondary` / `sidebar` → `<aside role="complementary">`
     - `actions` → `<section class="actions">` containing actual `<button>`/`<a>` elements derived from `interactions_referenced[]`
     - `footer` → `<footer role="contentinfo">`
     - `dialog` / `overlay` → `<dialog>` or `<div role="dialog" aria-modal="true">`
3. **Region rendering — visual style:**
   - Each region is a box with a 1px solid border, a region-label header (showing the region purpose + priority), and the `content_summary` rendered as placeholder text below
   - Color-code by priority: `must-display` solid border, `should-display` dashed, `could-display` dotted
   - Layout: vertical stack at narrow breakpoints; CSS Grid or Flexbox at wider breakpoints per the region's declared `purpose`-driven default
4. **Responsive behavior:**
   - For each breakpoint specified in the wireframe, emit a `@media` query
   - Apply collapse rules: `must-display` regions persist; `should-display` regions become collapsible (rendered as `<details>` elements at narrow widths); `could-display` regions get `display: none` at narrow widths
5. **Per-interaction button rendering** (when region.purpose = `actions`):
   - For each `IXN-XXXX` in `interactions_referenced[]`, emit a `<button>` with the interaction's label (from `interactions.json` if available; otherwise the IXN id as a placeholder)
   - Add `data-interaction-id="IXN-XXXX"` so the rendered HTML traces back to the spec
6. **Index page:**
   - Emit `index.html` listing all wireframes with thumbnails (or just file links if no thumbnail generation is available) and one-sentence summaries
   - Include the IA-coverage check from `coverage.json`: which IA nodes are covered, which are missing
7. **Shared CSS:**
   - One `wireframe.css` shared across all rendered pages — basic resets, region styles, breakpoint rules, color-coding by priority
8. **Accessibility annotations:**
   - When `ux/accessibility-spec` is available, every landmark element gets the required ARIA attributes from the spec
   - WCAG 2.1 AA: every interactive element has a visible focus indicator; color is not the sole carrier of meaning (priority is also encoded via border-style + label)

**Dispatch mode hint:** *inline*. Pure transformation. Wireframe count > 30 may justify parallel emission (one subagent per IA section); for typical wireframe counts (< 30), inline is fine.

## Outputs

| Output                | Path                                                                          |
| --------------------- | ----------------------------------------------------------------------------- |
| Wireframe pages       | `<run-dir>/ux/render-wireframes/<WF-id>.html` (one per wireframe)    |
| Shared stylesheet     | `<run-dir>/ux/render-wireframes/wireframe.css`                       |
| Index page            | `<run-dir>/ux/render-wireframes/index.html`                          |
| Bridge manifest       | `<run-dir>/ux/render-wireframes/manifest.json`                       |
| Summary               | `<run-dir>/ux/render-wireframes/summary.md`                          |

`index.html` is the entry point: open it in a browser and click through to individual wireframes.

`manifest.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "ux/render-wireframes",
  "style": "boxes",
  "inputs": {
    "wireframes": "<run-dir>/.../wireframes.json",
    "coverage": "<run-dir>/.../coverage.json",
    "accessibility": "<run-dir>/.../accessibility-spec.json"
  },
  "outputs": [
    { "path": "WF-0001.html", "format": "html5", "canonical": true, "wireframe_id": "WF-0001" },
    { "path": "wireframe.css", "format": "css", "canonical": true },
    { "path": "index.html", "format": "html5", "canonical": true }
  ],
  "stats": {
    "wireframe_count": 12,
    "breakpoint_coverage": { "mobile": 12, "tablet": 8, "desktop": 12 },
    "interactions_rendered": 47
  }
}
```

`summary.md` is ≤ 100 words: wireframe count, breakpoint coverage, interaction count rendered, IA-coverage gaps if any.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Wireframe references unknown interaction** — emit the page with a TODO placeholder and flag in manifest: `{ warning: "missing_interaction", wireframe_id, interaction_id }`. Don't block rendering on a downstream-spec gap.
- **Empty wireframes** — emit empty `index.html` + summary noting "no wireframes defined".

## Definition of Done

1. Each `.html` file is valid HTML5 (renders in any modern browser without errors).
2. Every wireframe in `wireframes.json` has a corresponding `.html` file.
3. Every breakpoint declared in a wireframe spec has a corresponding `@media` rule.
4. HTML5 landmark elements (`<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`) are used per region purpose.
5. Priority is visually encoded via border style (solid/dashed/dotted) and labeled.
6. Action regions contain real `<button>` elements with `data-interaction-id` traceability.
7. `index.html` links to every rendered wireframe + reports IA coverage.
8. Quality gate (`ux/governance-check`) can verify: every wireframe ID in `wireframes.json` has a rendered file; every IA entry point in `coverage.json` has at least one wireframe; every interaction referenced in a region has a corresponding button.

## Wave A bridge skill — ux/ kickoff

First of 4 ux/ Wave A bridge skills (the others: `render-clickdummy`, `render-journey-maps`, `render-ia-tree`). The ux/ skills together close the "UX is invisible" gap that motivated the bridge layer (per author's 2026-05-11 framing) — running this run produces browser-openable HTML wireframes from the JSON spec, not just specs that designers must mentally translate.

The downstream `ux/render-clickdummy` builds on these: it consumes the same wireframes and adds hash-route navigation between them, producing a clickable prototype.
