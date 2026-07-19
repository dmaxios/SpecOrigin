---
name: re-render-requirements-doc
description: Render IREB / IEEE 29148-flavored requirements document (markdown) from re/extract-requirements/requirements.json. Inline.
metadata:
  canonical_name: re/render-requirements-doc
  layer: bridge
  consumes:
  - re/extract-requirements/requirements.json
  - re/business-use-cases/buc-set.json
  - re/validate-requirements/defects.json
  promotes_to: requirements
  produces:
  - re/render-requirements-doc/brief.md
  - re/render-requirements-doc/manifest.json
  - re/render-requirements-doc/requirements.md
  kind: capability
  exec: llm
---
# `re/render-requirements-doc`

## When to Use

Use this skill to render the **human-readable requirements document** — a structured markdown deliverable distilling `requirements.json` into the conventional IREB / IEEE 29148 sections (Goals / Functional / Non-functional / Constraints / Glossary / Traceability). Inline (no subagent) because rendering is a templated transformation.

Position: after `re/extract-requirements` (canonical input). Optionally after `re/business-use-cases` (BUC traceability links) and `re/validate-requirements` (defect annotations rendered inline as quality flags).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source requirements** — `re/extract-requirements/requirements.json` entries: id, type (functional / non-functional / constraint), priority, source (document reference / interview), acceptance criterion, rationale
2. **Source BUCs** — `re/business-use-cases/buc-set.json` for traceability matrix (which BUC each requirement realizes)
3. **Source defects (optional)** — `re/validate-requirements/defects.json` to surface quality annotations inline ("⚠️ ambiguous wording" badge next to flagged requirements) without blocking the render
4. **Document convention** — IREB CPRE-FL + IEEE 29148 section structure; markdown tables for the requirement registers; numbered ids preserved verbatim; English style: imperative for functional ("The system shall ..."), declarative for non-functional ("The system shall respond within 200ms")
5. **Audience guardrail** — readers include sponsors + steering + downstream architects; render at "executive summary up top + full detail below" level; keep section bodies tight while preserving every requirement entry

## Emission procedure

1. **Header** — `# Requirements Document — <project-name>` + provenance (version / generated-at / source-run-id).
2. **§1 Introduction + Goals** — distill from `requirements.json.goals[]` (or top-level `purpose` if no separate goals block); paragraph-form.
3. **§2 Functional Requirements** — table (id / title / priority / source / acceptance summary) for the registry view; followed by `### REQ-<id>: <title>` sub-sections with full rationale + acceptance criterion + linked BUC(s) + defect annotations when present.
4. **§3 Non-functional Requirements** — same shape as §2 but for non-functional entries; group by quality attribute (performance / reliability / security / usability / maintainability) per ISO/IEC 25010.
5. **§4 Constraints** — table (id / description / source / rationale).
6. **§5 Glossary** — alphabetized terms with definitions, drawn from `requirements.json.glossary[]` when present.
7. **§6 Traceability matrix** — table mapping requirement-id → BUC-id(s) → source-document-id (when sources carry stable ids).
8. **§7 Defect summary appendix (optional)** — when `defects.json` is present, summarize: count by category × severity, top defects with cross-references to the in-document annotations.
9. **Footer** — change history + sign-off block (delivery-style-sensitive: PRINCE2-style sign-off table for classical, lightweight version-history for agile).

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Canonical brief       | `<run-dir>/re/render-requirements-doc/brief.md`          |
| Bridge manifest       | `<run-dir>/re/render-requirements-doc/manifest.json`     |
| Summary               | `<run-dir>/re/render-requirements-doc/summary.md`        |
| Requirements doc      | `<run-dir>/re/render-requirements-doc/requirements.md`   |

Manifest follows inline Wave A contract (`delegation: "inline"`, `brief_canonical: false`).

## Quality gates

- **brief_completeness_check** — 5 brief sections; `requirements.json` resolvable; optional sources noted (BUCs / defects) when absent vs. present
- **emission_consistency_check** — every functional + non-functional + constraint entry rendered; every defect (when present) annotated at the corresponding requirement; traceability matrix covers every requirement (orphan-BUC requirements are explicitly flagged "no BUC linkage"); glossary alphabetized

## Definition of Done

1. `brief.md` populated
2. `requirements.md` emitted with all 7 sections (Defect summary §7 only when `defects.json` present)
3. Every requirement entry rendered
4. Defect annotations inline (when defects present); do not block render on defects
5. Traceability matrix complete
6. Quality gates ran
