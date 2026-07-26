---
name: ux-information-architecture
description: Define the information architecture (taxonomy, navigation, content model) anchored on BUCs and personas.
metadata:
  canonical_name: ux/information-architecture
  produces:
  - ux/information-architecture/content-model.json
  - ux/information-architecture/ia.json
  promotes_to: information-architecture
  kind: capability
  exec: llm
---
# `ux/information-architecture`

## When to Use

Use this skill to produce the project's `InformationArchitecture`: how content / functionality is organized, named, and navigated. Typical position: after `ux/journey-map`, before `ux/interaction-design`.

Do **not** use this skill to author specific screen layouts — IA is *structural* (what categories exist; how they relate; what's reachable from where), not *visual*.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.bucs_path` — `BUCSet`.
- `parameters.personas_path` — `PersonaSet`.
- `parameters.journey_maps_path` (optional) — `JourneyMaps` informs which content types are accessed in which sequence.
- `parameters.requirements_path` (optional) — `RequirementsSet` for entity-driven content modeling.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §4 (Designing the user interaction — navigation/structure). Full catalog + supplementary references (Rosenfeld & Morville *IA for the Web and Beyond*; LATCH classification; Donna Spencer content-modeling patterns): `docs/methodology/ux-scope.md`.

Procedure:

1. **Inventory content types.** From BUCs and `arch/data-model.json` (when present), identify:
   - `content_types[]` — first-class things users see/manipulate (Inventory Item, Supplier, Report, etc.).
   - For each content type: `attributes_user_sees`, `actions_supported`, `relationships_to_other_types`.
2. **Define organization scheme.** Pick one primary scheme:
   - **Hierarchy** — parent-child (best for taxonomic structures).
   - **Hub-and-spoke** — central index with peer pages (best for dashboard-driven flows).
   - **Faceted** — filtered views over a flat set (best for search-heavy UIs).
   - **Sequential** — linear flow (best for wizards).
   - **Hybrid** — explicit combination, with rationale per page.
3. **Build the navigation model:**
   - `primary_nav[]` — top-level destinations users always reach.
   - `secondary_nav` — context-sensitive sub-navigation.
   - `utility_nav` — auxiliary (settings, help, account).
   - `breadcrumbs` — boolean + format if hierarchical.
4. **Labeling system.** For every navigation entry + every content-type label:
   - `display_label` — what users see.
   - `rationale` — why this label (cite research / card-sort findings when available).
   - `synonyms_to_avoid` — labels considered and rejected with reason.
5. **Map BUCs to entry points.** Every BUC's primary flow has an entry point in the navigation. Surface BUCs that don't fit cleanly as `clarifications_needed[]` — they likely indicate the IA needs another category or the BUC needs reframing.

**Dispatch mode hint:** *heavy* — judgment-heavy categorization work.

## Outputs

| Output                  | Path                                                              |
| ----------------------- | ----------------------------------------------------------------- |
| Information architecture | `<run-dir>/ux/information-architecture/ia.json`         |
| Content model           | `<run-dir>/ux/information-architecture/content-model.json` |
| Summary + sitemap       | `<run-dir>/ux/information-architecture/summary.md`       |

`ia.json` shape: `{ run_id, generated_at, organization_scheme, primary_nav, secondary_nav, utility_nav, breadcrumbs, labeling_system }`.
`content-model.json` shape: `{ content_types: [...], relationships: [...] }`.
`summary.md` includes a sitemap diagram (Mermaid `graph TD`) for human consumption.

## Error Handling

- **BUCs missing** — fail.
- **BUC primary flow with no IA entry point** — emit but flag; coverage gap.
- **Multiple primary organization schemes claimed** — fail; pick one + rationale or use `hybrid` with explicit per-page mapping.

## Definition of Done

1. Every BUC primary flow has at least one IA entry point.
2. Every content type from the data model has corresponding IA categorization.
3. Labels have rationale.
4. Sitemap diagram in summary covers primary + secondary navigation.
5. `summary.md` is ≤ 200 words.
