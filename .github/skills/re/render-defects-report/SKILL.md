---
name: re-render-defects-report
description: Render defect-list report (markdown) from re/validate-requirements/defects.json with summary counts, per-defect detail, and cross-references to the requirements they flag. Inline.
metadata:
  canonical_name: re/render-defects-report
  layer: bridge
  consumes:
  - re/validate-requirements/defects.json
  - re/extract-requirements/requirements.json
  produces:
  - re/render-defects-report/brief.md
  - re/render-defects-report/defects-report.md
  - re/render-defects-report/manifest.json
  kind: capability
  exec: llm
---
# `re/render-defects-report`

## When to Use

Use this skill to render the **defects review report** — a human-readable list of requirement-quality issues identified by `re/validate-requirements`, organized by category and severity with cross-references to the requirements they flag. Inline (no subagent).

Position: after `re/validate-requirements`. Used when the defect list needs to be reviewed by stakeholders (not just consumed by `re/clarification-handler` for fix-up). Companion to `re/render-requirements-doc` — that skill annotates defects inline at the affected requirement; this skill aggregates them into a standalone review document.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source defects** — `re/validate-requirements/defects.json` entries: id, requirement_id, category (ambiguity / incompleteness / inconsistency / untestability / unclear-acceptance / missing-rationale / duplication / out-of-scope), severity (block / high / medium / low), description, suggested_remediation
2. **Source requirements** — `re/extract-requirements/requirements.json` to resolve requirement-id → requirement title / type / priority for human-readable cross-references
3. **Report convention** — summary counts above the fold (count × category × severity heatmap-style); body grouped by severity descending (block → high → medium → low); within each severity, secondary grouping by category
4. **Categories anchored on IREB / IEEE 29148 quality criteria** — every category back-cites the methodology principle violated (e.g. "ambiguity → IEEE 29148 §5.2.5 unambiguousness")
5. **Audience guardrail** — readers include analysts (to act on defects) + steering (to gauge requirements maturity); render at "summary up top + full per-defect detail below" level

## Emission procedure

1. **Header** — `# Requirements Defects Report — <project-name>` + provenance.
2. **Summary** — overall counts: total defects + by-severity table + by-category table. Embed a quality-score line if `re/quality-scorer` output is in the run (cross-link to it).
3. **§Defects by severity (descending)** — one `##` sub-section per severity:
   - `## Block` — defects that prevent the requirement set from being usable downstream
   - `## High` — defects that significantly degrade quality
   - `## Medium` — defects warranting attention but not blocking
   - `## Low` — cosmetic / minor
4. **Per defect** — within each severity section, `### DEFECT-<id>: <category>` entry with:
   - `**Requirement:**` `[REQ-<id>](#REQ-<id>) — <requirement title>` (link to `re/render-requirements-doc/requirements.md` when also rendered)
   - `**Category:**` + methodology back-citation (e.g. `ambiguity (IEEE 29148 §5.2.5)`)
   - `**Severity:**` `block | high | medium | low`
   - `**Description:**` the defect's narrative
   - `**Suggested remediation:**` from `defects.json.suggested_remediation`
5. **§Defects by category appendix** — secondary view: same defects re-grouped by category for readers who want to see all ambiguity issues together, all completeness issues together, etc.
6. **Footer** — provenance + recommended next action (`re/clarification-handler` to resolve block + high; review steering on medium; defer low).

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Canonical brief       | `<run-dir>/re/render-defects-report/brief.md`            |
| Bridge manifest       | `<run-dir>/re/render-defects-report/manifest.json`       |
| Summary               | `<run-dir>/re/render-defects-report/summary.md`          |
| Defects report        | `<run-dir>/re/render-defects-report/defects-report.md`   |

Manifest follows inline Wave A contract.

## Quality gates

- **brief_completeness_check** — 5 brief sections; `defects.json` resolvable
- **emission_consistency_check** — every defect rendered exactly once in the primary severity grouping AND once in the by-category appendix; every defect cross-links to its requirement; methodology back-citations present per category; summary counts match per-section totals (no arithmetic drift)
- **empty_defect_handling** — when `defects.json.defects[]` is empty, emit a "no defects found" report (single-line summary + an explicit "Requirements quality check passed" footer) rather than failing — the absence of defects is a useful signal

## Definition of Done

1. `brief.md` populated
2. `defects-report.md` emitted with summary + per-severity sections + by-category appendix
3. Every defect cross-references its requirement
4. Methodology back-citations present
5. Empty-defects case handled gracefully
6. Quality gates ran
