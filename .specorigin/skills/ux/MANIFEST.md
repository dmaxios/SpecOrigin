# `ux/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `.specorigin/scripts/build-manifest.ts`. The `ux/planner` reads this slice rather than the full cross-scope MANIFEST so its prompt-cache prefix stays compact and stable across consultations.

## Planner

| Planner      | Description                                                                                                                                                                                 | Status |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `ux/planner` | Stateless planner for the user-experience scope. Emits ordered action lists composed of `ux/*` skill invocations. Consults `re/planner`, `arch/planner`, `qa/planner` on declared triggers. | v3     |

## `ux/` skills

| Skill                         | Description                                                                                                                                                                                | Status      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `ux/accessibility-spec`       | Specify WCAG-aligned accessibility requirements per component / interaction.                                                                                                               | v3          |
| `ux/clarification-handler`    | Resolve outstanding UX-scope clarifications; update affected ux/ artifacts with traceability.                                                                                              | v3          |
| `ux/clickdummy-spec`          | Specify clickable prototype scenarios (click paths, transitions, state changes) per journey for usability testing.                                                                         | v3          |
| `ux/content-strategy`         | Specify the project's content strategy — voice, tone, terminology, microcopy patterns, error-message style, empty-state language — derived from personas + IA + accessibility constraints. | v3.1        |
| `ux/emit-a11y-test-config`    | Emit accessibility-test config (axe-core / pa11y / lighthouse-a11y / Playwright-a11y) per WCAG level from ux/accessibility-spec. Inline.                                                   | v4 (bridge) |
| `ux/governance-check`         | Final gate for the ux/ scope. Persona evidence, journey coverage, IA traceability, accessibility coverage, configured policy gates from configs/ux/.                                       | v3          |
| `ux/information-architecture` | Define the information architecture (taxonomy, navigation, content model) anchored on BUCs and personas.                                                                                   | v3          |
| `ux/interaction-design`       | Specify interaction patterns and component states for user-facing components.                                                                                                              | v3          |
| `ux/journey-map`              | Map end-to-end user journeys derived from BUCs + personas, including pain points, opportunities, and emotional arc.                                                                        | v3          |
| `ux/personas`                 | Synthesize personas from research findings + requirements; ground each persona in evidence, not stereotypes.                                                                               | v3          |
| `ux/render-clickdummy`        | Render a clickable static-site clickdummy from clickdummy-spec scenarios, with hash-route navigation through the rendered wireframes.                                                      | v4 (bridge) |
| `ux/render-ia-tree`           | Render the information architecture as a Mermaid tree diagram + HTML sitemap with content-type annotations.                                                                                | v4 (bridge) |
| `ux/render-journey-maps`      | Render journey maps as visual swim-lane diagrams (Mermaid journey + HTML emotion timeline) showing phases, steps, pain points, opportunities, and emotional arc per persona.               | v4 (bridge) |
| `ux/render-persona-cards`     | Render HTML persona cards (portrait placeholder, traits, scenarios) from ux/personas. Inline.                                                                                              | v4 (bridge) |
| `ux/render-state-diagrams`    | Render Mermaid stateDiagram from ux/interaction-design (UI states + transitions + guards). Inline.                                                                                         | v4 (bridge) |
| `ux/render-wireframes`        | Render low-fidelity HTML+CSS wireframe pages from the wireframe specifications, one viewable page per wireframe spec, with responsive breakpoints honored.                                 | v4 (bridge) |
| `ux/research-plan`            | Plan user research (interviews, observations, surveys, card sorts) tied to BUC actors and research questions.                                                                              | v3          |
| `ux/usability-test-plan`      | Plan usability testing against acceptance criteria, journey maps, and personas; emit a structured test plan + recruitment + tasks.                                                         | v3          |
| `ux/wireframe-spec`           | Specify low-fidelity wireframes (page-level layout, content blocking, navigation placement) per IA entry point and interaction.                                                            | v3          |

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
