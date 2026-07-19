---
name: ux-render-persona-cards
description: Render HTML persona cards (portrait placeholder, traits, scenarios) from ux/personas. Inline.
metadata:
  canonical_name: ux/render-persona-cards
  layer: bridge
  consumes:
  - ux/personas/persona-set.json
  - re/business-use-cases/buc-set.json
  - ux/journey-map/journey-maps.json
  produces:
  - ux/render-persona-cards/brief.md
  - ux/render-persona-cards/index.html
  - ux/render-persona-cards/manifest.json
  - ux/render-persona-cards/styles.css
  kind: capability
  exec: llm
---
# `ux/render-persona-cards`

## When to Use

Use this skill to render **HTML persona cards** — one viewable card per persona showing photo placeholder, demographics, goals, pain points, behaviors, motivation, and the BUCs / journeys that persona participates in. Inline (no subagent) because rendering is a templated transformation.

Position: after `ux/personas` produces `persona-set.json`. Companion to `ux/render-journey-maps` (journey maps reference personas; cards give the personas a face).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source persona set** — `ux/personas/persona-set.json` entries: id, name, role, demographics, goals, pain_points, behaviors, motivations, tech_proficiency, accessibility_needs
2. **Source BUCs** — `re/business-use-cases/buc-set.json` for cross-references (which BUCs the persona drives)
3. **Source journeys** — `ux/journey-map/journey-maps.json` for cross-references (which journeys the persona walks through)
4. **Styling guardrails** — single CSS file, WCAG AA contrast, responsive grid (cards reflow on small screens); no JS required (static HTML)
5. **Photo policy** — emit a CSS placeholder (initials in a colored circle) — *never* use an AI-generated headshot or stock photo (privacy + bias considerations); operators can replace placeholder with a licensed image later

## Emission procedure

1. **Per persona**, emit `<persona-slug>.html` — a single-page card with semantic regions: `<header>` (name + role + portrait placeholder), `<section aria-labelledby="goals">`, `<section aria-labelledby="pain-points">`, `<section aria-labelledby="behaviors">`, `<section aria-labelledby="participates-in">` (BUCs + journeys cross-references).
2. **Index page** — emit `index.html` listing all personas in a responsive grid (CSS `display: grid`); each card is a link to the full persona card.
3. **Shared CSS** — single `styles.css` with WCAG AA contrast palette, font stack (system fonts; no web-font downloads), responsive grid + breakpoints.
4. **Portrait placeholder** — CSS-rendered colored circle with the persona's initials (no images); color hashed from persona name for consistency across renders.
5. **Accessibility text** — every card includes an alternative-text section listing the persona attributes as a screen-reader-friendly summary; this duplication serves both visual + non-visual readers without relying on ARIA hacks.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/ux/render-persona-cards/brief.md`             |
| Bridge manifest    | `<run-dir>/ux/render-persona-cards/manifest.json`        |
| Summary            | `<run-dir>/ux/render-persona-cards/summary.md`           |
| Per-persona pages  | `<run-dir>/ux/render-persona-cards/<persona-slug>.html`  |
| Index page         | `<run-dir>/ux/render-persona-cards/index.html`           |
| Stylesheet         | `<run-dir>/ux/render-persona-cards/styles.css`           |

Manifest follows inline Wave A contract.

## Quality gates

- **brief_completeness_check** — all 5 brief sections; persona-set resolvable
- **emission_consistency_check** — every persona has a card + an index entry; cross-references to BUCs / journeys exist when the source data declares them; WCAG AA contrast verified for emitted palette
- **safety_invariant** — no AI / stock headshots emitted; placeholder-only

## Definition of Done

1. `brief.md` populated
2. Per-persona HTML cards emitted
3. Index page emitted
4. Stylesheet emitted (single file)
5. Portrait placeholders (no real photos)
6. Accessibility narrative present per card
7. Quality gates ran
