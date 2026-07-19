---
name: ux-render-journey-maps
description: Render journey maps as visual swim-lane diagrams (Mermaid journey + HTML emotion timeline) showing phases, steps, pain points, opportunities, and emotional arc per persona.
metadata:
  canonical_name: ux/render-journey-maps
  layer: bridge
  consumes:
  - ux/journey-map/journey-maps.json
  - ux/journey-map/opportunities.json
  - ux/personas/persona-set.json
  produces:
  - ux/render-journey-maps/index.html
  - ux/render-journey-maps/journey.css
  - ux/render-journey-maps/manifest.json
  kind: capability
  exec: llm
---
# `ux/render-journey-maps`

## When to Use

Use this skill to produce **viewable journey maps** — visual swim-lane diagrams (in Mermaid `journey` syntax) plus a richer HTML emotion-timeline view per persona-and-goal combination from `journey-maps.json`. Each journey shows phases → steps → pain points → opportunities, with the persona's emotional arc visualized as a line chart across the journey.

Mermaid's built-in `journey` syntax handles the simple emotion-per-step rendering; the HTML view adds annotation boxes for pain points, opportunities (color-coded by severity), and links into the upstream `opportunities.json` artifact.

This is a *bridge-layer* skill: it consumes the journey-map spec and renders it; it does not change the underlying spec.

Position: after `ux/journey-map` has produced `journey-maps.json` + `opportunities.json`.

Do **not** use this skill to make journey-design decisions. If a rendered journey reveals modeling issues (missing pain points, mismatched emotion-vs-action), update the upstream spec via `ux/clarification-handler` and re-render.

## Prerequisites

- `parameters.journey_maps_path` — path to `ux/journey-map/journey-maps.json`.
- `parameters.opportunities_path` (optional) — path to `ux/journey-map/opportunities.json` (used to annotate opportunities by severity).
- `parameters.personas_path` — path to `ux/personas/persona-set.json` (for persona names + photos/avatars).
- `parameters.run_id` — active run id.
- `parameters.format` (optional) — `mermaid-only | html-only | both`. Default `both`. Mermaid is sufficient for quick review; HTML adds richer annotation.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: UXQB CPUX-F (journey mapping as evaluation + opportunity-identification technique) + commonly-used emotion-line visualization (Forrester / Nielsen Norman Group conventions: 5-level emotional scale, phase-grouped swim lanes, pain-point + opportunity annotations). Full catalog: [`docs/methodology/ux-scope.md`](../../../../docs/methodology/ux-scope.md).

Procedure:

1. **Per journey in `journey-maps.json#journey_maps[]`**, emit one `.mmd` file (Mermaid journey diagram) and one `.html` file (richer view).
2. **Mermaid journey syntax** uses an emotion scale 1–5 (delighted=5, satisfied=4, neutral=3, frustrated=2, abandoned=1). Map the spec's 5-level scale accordingly. Phases become section headers; steps within each phase are individual lines:

   ```mermaid
   journey
     title <Persona Name> — <Goal>
     section Awareness
       Hear about product: 4: Persona
       Visit homepage: 3: Persona, System
     section Setup
       Create account: 2: Persona, System
       Configure preferences: 4: Persona
     section Daily Use
       Daily task: 5: Persona, System
   ```

3. **HTML view (richer):** for each journey, emit `journey-<JM-id>.html` containing:
   - **Header:** persona avatar (placeholder if no image) + persona name + goal + state (current/future)
   - **Phase row:** horizontal phase boxes spanning the journey
   - **Step rows:** within each phase, vertical step cards showing:
     - Actor action vs system action (two columns)
     - Pain points (red icon + tooltip with evidence ref)
     - Opportunities (green icon + tooltip with addressing BUC/fitness function)
     - Emotion indicator (emoji + color per the 5-level scale)
   - **Emotion timeline:** SVG line chart at the bottom showing emotion progression across all steps
   - **Cross-reference panel:** links to BUC flows + opportunities by ID
4. **Index `index.html`:** lists every journey with persona + goal + state; links to each `.html` view.
5. **Persona-grouping:** if multiple journeys exist per persona, group them in the index by persona for easier navigation.
6. **Opportunity callouts:** opportunities from `opportunities.json` are color-coded by severity (must-address=red, should-address=yellow, could-address=blue) on the HTML view.
7. **Accessibility:** emotion is encoded by emoji + color + text label (not color alone); WCAG 2.1 AA compliant.

**Dispatch mode hint:** *inline*. Pure transformation. For projects with > 10 journeys, consider parallel emission (one subagent per persona).

## Outputs

| Output                | Path                                                                       |
| --------------------- | -------------------------------------------------------------------------- |
| Journey diagrams      | `<run-dir>/ux/render-journey-maps/journey-<JM-id>.mmd` (per journey) |
| Journey HTML views    | `<run-dir>/ux/render-journey-maps/journey-<JM-id>.html` (per journey) |
| Shared stylesheet     | `<run-dir>/ux/render-journey-maps/journey.css`                    |
| Index                 | `<run-dir>/ux/render-journey-maps/index.html`                     |
| Bridge manifest       | `<run-dir>/ux/render-journey-maps/manifest.json`                  |
| Summary               | `<run-dir>/ux/render-journey-maps/summary.md`                     |

`manifest.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "ux/render-journey-maps",
  "format": "both",
  "inputs": {
    "journey_maps": "<run-dir>/.../journey-maps.json",
    "opportunities": "<run-dir>/.../opportunities.json",
    "personas": "<run-dir>/.../persona-set.json"
  },
  "outputs": [
    { "path": "journey-JM-0001.mmd", "format": "mermaid-journey", "canonical": true, "journey_id": "JM-0001" },
    { "path": "journey-JM-0001.html", "format": "html5", "canonical": true, "journey_id": "JM-0001" },
    { "path": "index.html", "format": "html5", "canonical": true }
  ],
  "stats": {
    "journey_count": 6,
    "current_state_journeys": 3,
    "future_state_journeys": 3,
    "personas_covered": 3,
    "total_steps": 47,
    "pain_points": 18,
    "opportunities": 22
  }
}
```

`summary.md` is ≤ 100 words: journey count by state, persona coverage, step count, pain points + opportunities tallied. Flag any journey missing a persona reference or BUC mapping.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Journey references unknown persona** — fail with `{ error: "orphan_persona", journey_id, missing_persona_id }`.
- **Step has actor action without system action in current-state map** — emit with placeholder; not necessarily an error (pre-system journeys lack system actions).
- **Opportunity references journey not present** — emit but flag in manifest as `{ warning: "orphan_opportunity", opportunity_id, missing_journey_id }`.
- **Empty journey-maps** — emit empty index + summary noting "no journeys defined".

## Definition of Done

1. Each `.mmd` is valid Mermaid journey syntax.
2. Each `.html` is valid HTML5 + opens in a browser.
3. Every journey in `journey-maps.json` has both a `.mmd` and `.html` (when `format=both`).
4. Emotion scale mapping is consistent (5-level → Mermaid 1–5).
5. Pain points + opportunities are annotated on the HTML view.
6. Index links to every journey and groups by persona.
7. Accessibility: emotion encoded by emoji + color + text label (not color alone).
8. Quality gate (`ux/governance-check`) can verify: every journey ID has rendered files; every persona has at least one journey; every opportunity in `opportunities.json` maps to a step in some journey.

## Wave A bridge skill — ux/ continued

Third of 4 ux/ Wave A bridge skills. Renders the persona-driven UX research artifacts into a viewable form. Together with `render-wireframes` + `render-clickdummy` + (next) `render-ia-tree`, the ux/ Wave A skills cover the journey from research → IA → wireframes → clickable prototype as a coherent visual flow.
