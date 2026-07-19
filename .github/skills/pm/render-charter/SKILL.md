---
name: pm-render-charter
description: Render human-readable charter document (markdown) from pm/charter/charter.json. Inline (templated). Supersedes the markdown render previously emitted by pm/charter.
metadata:
  canonical_name: pm/render-charter
  layer: bridge
  consumes:
  - pm/charter/charter.json
  - pm/stakeholder-map/stakeholder-map.json
  produces:
  - pm/render-charter/brief.md
  - pm/render-charter/charter.md
  - pm/render-charter/manifest.json
  kind: capability
  exec: llm
---
# `pm/render-charter`

## When to Use

Use this skill to render the **human-readable project charter** — a markdown document distilling `charter.json` into the 10 standard sections (purpose, scope, objectives, stakeholders, deliverables, success criteria, constraints, communication plan, decision authority, delivery style). Inline (no subagent) because the rendering is a templated transformation from the structured JSON.

This skill replaces the `charter.md` previously emitted by `pm/charter` itself. The spec skill now emits only `charter.json` + `summary.md`; this bridge skill owns the human-readable form.

Position: after `pm/charter`. Optionally after `pm/stakeholder-map` (for richer stakeholder block); falls back to charter's `stakeholders_initial` roster when the map is absent.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source charter** — `pm/charter/charter.json` (all 10 sections; canonical structure)
2. **Source stakeholder map (optional)** — when present, render the detailed roster with affiliations + power/interest instead of the charter's initial roster
3. **Delivery-style overlay** — `charter.json.delivery_style` (classical / agile / hybrid) drives the template variant; the same data is rendered with style-appropriate section conventions (PRINCE2 PID-style for classical, Scrum/SAFe charter for agile, hybrid mix for default)
4. **Audience guardrail** — charter is read by sponsors + steering + team; render at "executive-summary plus appendix" level; keep section bodies tight (≤ 5 paragraphs each) so the document remains skim-friendly
5. **Markdown conventions** — standard Github-flavored markdown: `#`-`##` for section hierarchy, tables for stakeholder/deliverable rosters, numbered lists for scope items, code-fenced blocks not needed (no code in a charter)

## Emission procedure

1. **Header** — title `# Project Charter — <project-name>`; subtitle line with `delivery_style` + generated-at date.
2. **Section 1 — Purpose** — render `charter.json.purpose` verbatim; one paragraph.
3. **Section 2 — Scope** — three sub-headings (`### In scope`, `### Out of scope`, `### Future scope`) as bulleted lists from `charter.json.scope.{in, out, future}`.
4. **Section 3 — High-level objectives** — numbered list from `charter.json.objectives[]`; each objective shows id + measurable target + acceptance.
5. **Section 4 — Stakeholders** — when stakeholder-map is present: table (role / representing / affiliation / power / interest); else: simple roster from `charter.json.stakeholders_initial`.
6. **Section 5 — High-level deliverables** — bulleted list from `charter.json.deliverables[]`; each deliverable links to its A-stakeholder when RACI present.
7. **Section 6 — Success criteria** — bulleted list from `charter.json.success_criteria[]`.
8. **Section 7 — Constraints + assumptions** — two sub-headings (`### Constraints`, `### Assumptions`).
9. **Section 8 — Communication plan summary** — paragraph from `charter.json.communication_plan` + a table (audience / cadence / channel / level-of-detail) when present.
10. **Section 9 — Decision authority** — table or paragraph from `charter.json.decision_authority`.
11. **Section 10 — Delivery style** — paragraph naming the style + cadence implications.
12. **Footer** — provenance line: source-artifact path + generated-at timestamp.

### Delivery-style overlay

Same data, different section conventions:

- **classical** — section names mirror PRINCE2 PID terminology (e.g. "Business Case" replaces "Purpose"); scope shown as locked baseline; objectives in SMART form; communication plan emphasizes stage-gate cadence.
- **agile** — "Vision" + "Problem statement" instead of "Purpose"; scope shown as MVP + deferred; objectives as outcome-focused OKRs; communication plan emphasizes sprint cadence.
- **hybrid** (default) — neutral terminology; objectives mix SMART for phase boundaries with outcome-focus for sprint level; communication plan covers both cadences.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/pm/render-charter/brief.md`                   |
| Bridge manifest    | `<run-dir>/pm/render-charter/manifest.json`              |
| Summary            | `<run-dir>/pm/render-charter/summary.md`                 |
| Charter document   | `<run-dir>/pm/render-charter/charter.md`                 |

Manifest follows inline Wave A contract (`delegation: "inline"`, `brief_canonical: false`).

## Quality gates

- **brief_completeness_check** — 5 brief sections; `charter.json` resolvable; delivery_style present
- **emission_consistency_check** — every of the 10 charter sections rendered (or section omitted with explicit rationale in summary); delivery-style overlay applied; stakeholder section uses map when available, falls back gracefully otherwise

## Definition of Done

1. `brief.md` populated
2. `charter.md` emitted with all 10 sections
3. Delivery-style overlay reflected in section conventions
4. Stakeholder section uses map when available
5. Quality gates ran
