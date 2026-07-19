---
name: ux-render-clickdummy
description: Render a clickable static-site clickdummy from clickdummy-spec scenarios, with hash-route navigation through the rendered wireframes.
metadata:
  canonical_name: ux/render-clickdummy
  layer: bridge
  consumes:
  - ux/clickdummy-spec/clickdummies.json
  - ux/clickdummy-spec/coverage.json
  - ux/wireframe-spec/wireframes.json
  - ux/render-wireframes/manifest.json
  produces:
  - ux/render-clickdummy/clickdummy.css
  - ux/render-clickdummy/clickdummy.js
  - ux/render-clickdummy/index.html
  - ux/render-clickdummy/manifest.json
  kind: capability
  exec: llm
---
# `ux/render-clickdummy`

## When to Use

Use this skill to produce a **browser-openable clickable prototype** — a tiny static site where each clickdummy scenario from `clickdummies.json` becomes a navigable click-path through rendered wireframes. The site uses hash-route navigation (`#/<wireframe-id>`) so it works without a backend, runs from `file://` URLs, and requires no build step.

A team member opens `index.html`, picks a scenario from the menu, and walks through the journey by clicking the elements the spec declares. State variations (default / hover / focus / loading / error) are demonstrable via toggle buttons in the header.

This is a *bridge-layer* skill: it consumes clickdummy-spec + wireframe-spec + render-wireframes output and assembles them into a navigable artifact; it does not modify the underlying specs.

Position: after `ux/render-wireframes` has produced the wireframe pages (this skill stitches navigation between them).

Do **not** use this skill to design click paths. If the rendered clickdummy reveals path issues (missing transition, broken branch), update `ux/clickdummy-spec` via clarification-handler and re-render.

## Prerequisites

- `parameters.clickdummies_path` — path to `ux/clickdummy-spec/clickdummies.json`.
- `parameters.wireframes_path` — path to `ux/wireframe-spec/wireframes.json` (for resolving entry/target wireframes).
- `parameters.render_wireframes_manifest_path` — path to `ux/render-wireframes/manifest.json` (locates the rendered HTML files).
- `parameters.coverage_path` (optional) — path to `ux/clickdummy-spec/coverage.json`.
- `parameters.run_id` — active run id.
- `parameters.transitions` (optional) — `none | css | full`. Default `css`.
  - `none` — instant page swap (lightest; fastest)
  - `css` — CSS transitions (fade / slide) per the spec's declared transition type
  - `full` — CSS transitions + progress spinners for `progress-spinner-then-page` transitions

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: UXQB CPUX-F (clickdummy as an evaluation artifact between low-fidelity wireframe and high-fidelity prototype) + WCAG 2.1 AA keyboard navigability (every interactive transition must be keyboard-accessible, not just mouse). Full catalog: [`docs/methodology/ux-scope.md`](../../../../docs/methodology/ux-scope.md).

Procedure:

1. **Read clickdummies** + wireframes + render-wireframes manifest. Build a map of `wireframe-id → rendered-html-path` from the manifest.
2. **Generate `index.html`:** the clickdummy site entry point.
   - Lists every clickdummy scenario from `clickdummies.json` with: scenario ID, linked journey, goal, "Start this scenario" link
   - Includes a state-toggle bar in the header (default / hover / focus / loading / error) — toggles add a CSS class to the active wireframe iframe so the wireframe's state can be visualized
3. **Per clickdummy scenario, generate `scenario-<CD-id>.html`:**
   - Shows current step number / total
   - Renders the current wireframe (loaded via iframe pointing at `../render-wireframes/<WF-id>.html`)
   - Shows the next action prompt: "Click the [target_element] in the [region] region to proceed"
   - Highlights the target element via a JS overlay (CSS box-shadow + arrow pointing at the element)
   - On user click (or keyboard activation), transition to the next step's wireframe via hash-route change (`#/step-N`)
4. **Hash-route navigation:**
   - Each step is addressable as `scenario-CD-XXX.html#/step-N`
   - A small inline JS handler listens to `hashchange` and swaps the displayed wireframe iframe + step number
   - No external dependencies (no framework, no bundler) — vanilla JS for portability
5. **Branching:**
   - When the journey has alternative paths, the branch-trigger interaction shows a choice (e.g. "If item is out of stock, click X; otherwise click Y") that routes to the alternate branch's first step
   - Each branch is addressable as `scenario-CD-XXX.html#/branch-Y/step-N`
6. **State variations:**
   - For each step, the spec's declared state variations (default / hover / focus / loading / error) become toggle buttons in the header
   - Toggle clicking applies the corresponding CSS class to the wireframe iframe (`.state-loading` → adds spinner overlay; `.state-error` → adds red border + error message)
7. **Stub-data display:**
   - If the step's `stub_data_refs[]` resolves to fixture data, render a sidebar showing "Pretend the data is: ..." with the relevant fixture
   - Stub data comes from `qa/test-data-strategy` output if available; otherwise the sidebar shows a placeholder
8. **Index of scenarios + coverage report:**
   - `index.html` includes a coverage check: which journeys have clickdummies, which are missing
   - Lists each scenario with persona pinning (if declared) and journey link

**Dispatch mode hint:** *inline* for the site assembly. Per-step HTML generation is lightweight.

## Outputs

| Output                | Path                                                                          |
| --------------------- | ----------------------------------------------------------------------------- |
| Site entry            | `<run-dir>/ux/render-clickdummy/index.html`                          |
| Per-scenario pages    | `<run-dir>/ux/render-clickdummy/scenario-<CD-id>.html` (one per CD)  |
| Shared script         | `<run-dir>/ux/render-clickdummy/clickdummy.js` (vanilla JS, no deps) |
| Shared stylesheet     | `<run-dir>/ux/render-clickdummy/clickdummy.css`                      |
| Bridge manifest       | `<run-dir>/ux/render-clickdummy/manifest.json`                       |
| Summary               | `<run-dir>/ux/render-clickdummy/summary.md`                          |

`index.html` is the entry point — open it in a browser, pick a scenario, walk through the path.

`manifest.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "ux/render-clickdummy",
  "transitions": "css",
  "inputs": {
    "clickdummies": "<run-dir>/.../clickdummies.json",
    "wireframes": "<run-dir>/.../wireframes.json",
    "render_wireframes_manifest": "<run-dir>/.../render-wireframes/manifest.json"
  },
  "outputs": [
    { "path": "index.html", "format": "html5", "canonical": true },
    { "path": "scenario-CD-0001.html", "format": "html5", "canonical": true, "clickdummy_id": "CD-0001" },
    { "path": "clickdummy.js", "format": "javascript", "canonical": true },
    { "path": "clickdummy.css", "format": "css", "canonical": true }
  ],
  "stats": {
    "scenario_count": 5,
    "total_steps": 23,
    "branch_count": 3,
    "state_variations_demonstrated": ["default", "loading", "error"]
  }
}
```

`summary.md` is ≤ 100 words: scenario count, total steps, branch count, state variations covered, journeys-without-clickdummies if any.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Clickdummy references unknown wireframe** — fail with `{ error: "orphan_wireframe_reference", clickdummy_id, missing_wireframe_id }`.
- **Step's `target_element` not in the referenced wireframe's regions** — fail with `{ error: "orphan_target_element", clickdummy_id, step, missing_element }`.
- **Empty clickdummies** — emit empty `index.html` + summary noting "no scenarios defined".

## Definition of Done

1. `index.html` opens in any modern browser and lists every scenario.
2. Each `scenario-<CD-id>.html` is functional: clicking through the steps actually transitions wireframes via hash-route.
3. Hash routes work from `file://` URLs (no server needed).
4. Keyboard navigation works: Tab to focus the target element, Enter/Space to advance.
5. State-variation toggles function (default / hover / focus / loading / error visible per spec).
6. Branching works: alternate paths are reachable via the declared branch triggers.
7. Stub data displays in the sidebar when `stub_data_refs[]` resolve.
8. No external dependencies — vanilla JS only.
9. Quality gate (`ux/governance-check`) can verify: every clickdummy ID has a rendered scenario file; every step's target element exists in the referenced wireframe's regions; every journey has at least one clickdummy (or is explicitly excluded).

## Wave A bridge skill — ux/ continued

Second of 4 ux/ Wave A bridge skills. Builds on `ux/render-wireframes` — depends on the rendered wireframe HTML files existing in the run. Together they form the bottom layer of the UX bridge: wireframes are viewable, and clickdummies are clickable.

Remaining ux/ Wave A: `render-journey-maps`, `render-ia-tree`.
