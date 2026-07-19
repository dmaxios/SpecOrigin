---
name: pm-render-risk-heatmap
description: Render 5×5 risk heatmap (likelihood × impact) + per-cell risk listing from pm/risk-register/register.json. Inline. Supersedes the heatmap.md previously emitted by pm/risk-register.
metadata:
  canonical_name: pm/render-risk-heatmap
  layer: bridge
  consumes:
  - pm/risk-register/register.json
  produces:
  - pm/render-risk-heatmap/brief.md
  - pm/render-risk-heatmap/heatmap.md
  - pm/render-risk-heatmap/manifest.json
  kind: capability
  exec: llm
---
# `pm/render-risk-heatmap`

## When to Use

Use this skill to render the **risk heatmap** — a 5×5 likelihood × impact grid with risks plotted per cell, plus a per-cell narrative listing — from the structured `register.json`. Inline (no subagent).

This skill replaces the `heatmap.md` previously emitted by `pm/risk-register` itself. The spec skill now emits only `register.json` + `summary.md`; this bridge skill owns the visual heatmap.

Position: after `pm/risk-register`. Composable with `pm/render-status-report` (status reports embed an excerpt of the heatmap).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source register** — `register.json.risks[]` with category, likelihood (5-level), impact (5-level), priority, mitigation_strategy, owner
2. **Heatmap convention** — 5×5 matrix; rows = impact (very-high → very-low, top to bottom); columns = likelihood (very-low → very-high, left to right); cell color (or symbol) per priority: `critical` (red ●), `high` (orange ●), `medium` (yellow ●), `low` (green ●)
3. **Mermaid quadrant chart fallback** — use Mermaid `quadrantChart` when the renderer supports it (Mermaid 10+); else emit a markdown table with cell-positioned bullets
4. **Per-cell narrative** — every populated cell gets a `###` sub-section listing the risks in that cell with id + description + owner + mitigation strategy
5. **Accessibility** — diagram followed by a full risk listing table (id / category / likelihood / impact / priority / owner / strategy) for screen-readers

## Emission procedure

1. **Header** — `# Risk Heatmap` + provenance.
2. **Heatmap render** —
   - Primary: Mermaid `quadrantChart` with likelihood (x) × impact (y) and risk ids plotted per cell (normalized 0.0–1.0)
   - Or: 5×5 markdown table with risk-id badges per cell (one badge per risk; multi-line cells when cell is dense)
3. **Legend** — priority → symbol mapping; risk-appetite line (`Risk appetite: <medium|low|high>`).
4. **Per-cell listing** — for every non-empty cell, render `### Impact: <I> × Likelihood: <L> — Priority: <P>` sub-section with bulleted risk entries (id, one-line description, owner, mitigation strategy).
5. **Accessibility table** — full risk listing in tabular form at the end.
6. **Footer** — top-5 risks summary + risk-appetite consistency note + provenance.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/pm/render-risk-heatmap/brief.md`              |
| Bridge manifest    | `<run-dir>/pm/render-risk-heatmap/manifest.json`         |
| Summary            | `<run-dir>/pm/render-risk-heatmap/summary.md`            |
| Heatmap            | `<run-dir>/pm/render-risk-heatmap/heatmap.md`            |

Manifest follows inline Wave A contract.

## Quality gates

- **brief_completeness_check** — 5 brief sections; `register.json` resolvable; risk_appetite present
- **emission_consistency_check** — every risk appears in exactly one cell; legend present; risk-appetite shown; accessibility table covers all risks; per-cell narrative covers every non-empty cell

## Definition of Done

1. `brief.md` populated
2. Heatmap rendered (Mermaid or markdown-table fallback)
3. Per-cell narrative for every non-empty cell
4. Accessibility table present
5. Quality gates ran
