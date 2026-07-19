---
name: pm-render-stakeholder-map
description: Render power-interest grid + RACI matrix (markdown / Mermaid) from pm/stakeholder-map. Inline. Supersedes the power-interest.md previously emitted by pm/stakeholder-map.
metadata:
  canonical_name: pm/render-stakeholder-map
  layer: bridge
  consumes:
  - pm/stakeholder-map/stakeholder-map.json
  - pm/stakeholder-map/raci.json
  produces:
  - pm/render-stakeholder-map/brief.md
  - pm/render-stakeholder-map/manifest.json
  - pm/render-stakeholder-map/power-interest.md
  - pm/render-stakeholder-map/raci-matrix.md
  kind: capability
  exec: llm
---
# `pm/render-stakeholder-map`

## When to Use

Use this skill to render the **stakeholder-map visualizations** — a 2×2 Mendelow power-interest grid + a RACI matrix table — from the structured `stakeholder-map.json` + `raci.json`. Inline (no subagent).

This skill replaces the `power-interest.md` previously emitted by `pm/stakeholder-map` itself. The spec skill now emits only `stakeholder-map.json` + `raci.json` + `summary.md`; this bridge skill owns the rendered forms.

Position: after `pm/stakeholder-map`.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source map** — `stakeholder-map.json` entries with id, role, representing, affiliation, power, interest, communication preferences
2. **Source RACI** — `raci.json` matrix (deliverable × stakeholder × role)
3. **Grid convention** — Mendelow 2×2: x-axis = interest (low→high), y-axis = power (low→high); 4 cells with handling strategies: Manage Closely, Keep Satisfied, Keep Informed, Minimal Effort
4. **Mermaid quadrant chart** — use Mermaid `quadrantChart` syntax for the grid (Mermaid 10+); fall back to a markdown table with cell-positioned bullets when the renderer doesn't support quadrantChart
5. **Accessibility** — every diagram followed by a stakeholder-by-stakeholder narrative listing (screen-readers don't parse Mermaid)

## Emission procedure

### Power-interest grid (`power-interest.md`)

1. **Header** — `# Stakeholder Power-Interest Grid` + provenance.
2. **Mermaid quadrantChart** —
   ```mermaid
   quadrantChart
     title Power vs Interest
     x-axis Low Interest --> High Interest
     y-axis Low Power --> High Power
     quadrant-1 Manage Closely
     quadrant-2 Keep Satisfied
     quadrant-3 Minimal Effort
     quadrant-4 Keep Informed
     <stakeholder_id>: [x, y]  -- normalize low/medium/high to 0.2/0.5/0.8
   ```
3. **Per-quadrant listing** — four `###` sub-sections (Manage Closely / Keep Satisfied / Keep Informed / Minimal Effort); each lists stakeholders in that cell with role + affiliation + recommended cadence.
4. **Accessibility narrative** — table (id / role / power / interest / quadrant / handling) for screen-reader equivalence.

### RACI matrix (`raci-matrix.md`)

1. **Header** — `# RACI Matrix` + provenance.
2. **Matrix table** — rows = deliverables, columns = stakeholders, cells = `R | A | C | I | -`. Use markdown table syntax; wide tables get a sticky-header note for HTML preview.
3. **Per-deliverable narrative** — `### <deliverable-name>` sub-sections listing R / A / C / I assignees by name when the matrix is dense (>10 stakeholders), keeping the table readable.
4. **Sanity stats footer** — counts: deliverables × stakeholders, total assignments, any flagged conditions (multiple-A, no-A, no-R).

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Canonical brief       | `<run-dir>/pm/render-stakeholder-map/brief.md`           |
| Bridge manifest       | `<run-dir>/pm/render-stakeholder-map/manifest.json`      |
| Summary               | `<run-dir>/pm/render-stakeholder-map/summary.md`         |
| Power-interest grid   | `<run-dir>/pm/render-stakeholder-map/power-interest.md`  |
| RACI matrix           | `<run-dir>/pm/render-stakeholder-map/raci-matrix.md`     |

Manifest follows inline Wave A contract.

## Quality gates

- **brief_completeness_check** — 5 brief sections; stakeholder-map + raci sources resolvable
- **emission_consistency_check** — every stakeholder appears in exactly one quadrant; every deliverable in `raci.json` appears as a matrix row; every stakeholder appears as a matrix column; every deliverable has exactly one `A` (flagged in sanity footer if not)

## Definition of Done

1. `brief.md` populated
2. `power-interest.md` emitted with quadrantChart + narrative
3. `raci-matrix.md` emitted with matrix + sanity stats
4. Accessibility narrative present in both
5. Quality gates ran
