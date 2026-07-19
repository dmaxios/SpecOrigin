---
name: ux-render-ia-tree
description: Render the information architecture as a Mermaid tree diagram + HTML sitemap with content-type annotations.
metadata:
  canonical_name: ux/render-ia-tree
  layer: bridge
  consumes:
  - ux/information-architecture/ia.json
  - ux/information-architecture/content-model.json
  produces:
  - ux/render-ia-tree/ia-tree.mmd
  - ux/render-ia-tree/manifest.json
  - ux/render-ia-tree/sitemap.html
  kind: capability
  exec: deterministic
---
# `ux/render-ia-tree`

## When to Use

Use this skill to produce a **viewable information architecture diagram** — a Mermaid tree (`flowchart TD`) of the IA hierarchy plus an HTML sitemap with content-type annotations per node. Together they show how the site/app is organized: primary navigation, secondary navigation, utility navigation, breadcrumb structure, and which content types live where.

The Mermaid view is good for a quick overview; the HTML sitemap adds richer per-node annotation (content type, labeling-system label, BUC coverage).

This is a *bridge-layer* skill: it consumes `ia.json` + `content-model.json` and renders them; it does not change the underlying spec.

Position: after `ux/information-architecture` has produced its canonical artifacts.

Do **not** use this skill to make IA decisions. If the rendered tree reveals organization problems (orphan nodes, broken hierarchy, missing entry points), update the upstream spec via `ux/clarification-handler` and re-render.

## Prerequisites

- `parameters.ia_path` — path to `ux/information-architecture/ia.json`.
- `parameters.content_model_path` — path to `ux/information-architecture/content-model.json`.
- `parameters.run_id` — active run id.
- `parameters.depth_limit` (optional) — maximum depth to render. Default `5`. Trees deeper than this are truncated with a "..." node and a flag in the manifest.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: UXQB CPUX-F (information-architecture conventions: card-sorting / tree-testing artifacts; Rosenfeld + Morville organization-scheme taxonomy) + standard sitemap visualization conventions (top-down hierarchy with utility nav split out). Full catalog: [`docs/methodology/ux-scope.md`](../../../../docs/methodology/ux-scope.md).

Procedure:

1. **Read `ia.json`.** Structure: `organization_scheme`, `primary_nav` (tree), `secondary_nav`, `utility_nav`, `breadcrumbs`, `labeling_system`.
2. **Read `content-model.json`.** Each `content_type` has a name + description + which IA node(s) host it.
3. **Build the tree.** Root = the site/app. Children:
   - Primary-nav branches at depth 1
   - Each primary-nav entry's children at depth 2+
   - Utility-nav as a separate sibling tree (rendered on the right side of the diagram or as a separate section in the HTML view)
4. **Render Mermaid `flowchart TD`:**
   - Each node labeled with the IA node name + (in parentheses) the content type if known
   - Primary-nav nodes use solid borders; secondary-nav use thin borders; utility-nav use dashed borders
   - Edges are simple parent-child lines (no labels needed)
   - Color-code by content type if `content-model.json` is rich enough (5+ types)

   ```mermaid
   flowchart TD
     ROOT["MyApp"]
     ROOT --> HOME["Home<br/>(landing)"]
     ROOT --> DASH["Dashboard<br/>(workspace)"]
     ROOT --> SETTINGS["Settings<br/>(form)"]
     DASH --> DASH_REPORTS["Reports<br/>(list)"]
     DASH --> DASH_ACTIVITY["Activity<br/>(timeline)"]

     subgraph utility["Utility Nav"]
       direction TB
       UTIL_LOGIN["Log in"]
       UTIL_HELP["Help"]
       UTIL_PROFILE["Profile"]
     end

     style utility stroke-dasharray: 5 5
   ```

5. **Render HTML sitemap `sitemap.html`:**
   - Hierarchical `<details>`/`<summary>` tree showing the full IA
   - Each node card displays: IA node name, content type, labeling-system label, BUC primary flows covered (linked back to re/ artifacts when available), navigation level
   - Utility nav and breadcrumb config in separate sections at the bottom
6. **Coverage annotation:**
   - Mark IA entries that have at least one wireframe (lookup against `ux/wireframe-spec/coverage.json` if available) with a green dot
   - Mark entries without a wireframe with a yellow flag — these are IA-coverage gaps
7. **Anti-padding guard rendering:** trees deeper than `depth_limit` get a `... (N more levels)` placeholder; the manifest records the truncation.

**Dispatch mode hint:** *inline*. Pure transformation.

## Outputs

| Output                | Path                                                                       |
| --------------------- | -------------------------------------------------------------------------- |
| IA tree diagram       | `<run-dir>/ux/render-ia-tree/ia-tree.mmd`                         |
| Sitemap HTML          | `<run-dir>/ux/render-ia-tree/sitemap.html`                        |
| Bridge manifest       | `<run-dir>/ux/render-ia-tree/manifest.json`                       |
| Summary               | `<run-dir>/ux/render-ia-tree/summary.md`                          |

`manifest.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "ux/render-ia-tree",
  "depth_limit": 5,
  "inputs": {
    "ia": "<run-dir>/.../ia.json",
    "content_model": "<run-dir>/.../content-model.json"
  },
  "outputs": [
    { "path": "ia-tree.mmd", "format": "mermaid-flowchart", "canonical": true },
    { "path": "sitemap.html", "format": "html5", "canonical": true }
  ],
  "stats": {
    "node_count": 14,
    "max_depth": 3,
    "primary_nav_count": 5,
    "utility_nav_count": 3,
    "content_types": 4,
    "wireframe_coverage_pct": 0.86
  }
}
```

`summary.md` is ≤ 100 words: node count, max depth, primary-nav count, content-type count, wireframe-coverage percentage. Flag uncovered IA entries.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Content-type references unknown IA node** — emit but flag in manifest as `{ warning: "orphan_content_type_host", content_type, missing_ia_node }`.
- **Cycles in IA tree** (unusual but possible if the spec has structural defects) — fail with `{ error: "ia_cycle", nodes }`.
- **Empty IA** — emit empty diagram + summary noting "no IA defined".

## Definition of Done

1. `ia-tree.mmd` is valid Mermaid flowchart syntax.
2. `sitemap.html` is valid HTML5 + opens in a browser.
3. Every IA node from `ia.json` appears in both renderings.
4. Utility navigation is visually separated.
5. Content types are annotated on each node.
6. Wireframe-coverage gaps are flagged.
7. Quality gate (`ux/governance-check`) can verify: every IA node in `ia.json` has a corresponding rendered node; every primary-nav BUC flow has IA coverage; coverage percentage meets the project's threshold.

## Wave A bridge skill — ux/ complete after this

Last of 4 ux/ Wave A bridge skills and last of 8 Wave A skills total. Together with arch/ Wave A (component, ER, dependency, sequence diagrams) the bridge layer now produces viewable architecture diagrams + viewable IA + wireframes + clickdummy + journey maps from spec inputs.

The "too abstracted" complaint that motivated the bridge layer (per author's 2026-05-11 framing) is now addressed for the visual side. Wave B (code & test generators) is the next major lift.
