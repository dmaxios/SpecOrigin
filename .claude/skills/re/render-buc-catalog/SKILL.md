---
name: re-render-buc-catalog
description: Render Cockburn-style Business Use Case narrative catalog (markdown) from re/business-use-cases/buc-set.json. Inline. Companion to re/render-use-case-diagrams (diagrams) — this skill emits the prose narrative form.
metadata:
  canonical_name: re/render-buc-catalog
  layer: bridge
  consumes:
  - re/business-use-cases/buc-set.json
  - re/extract-requirements/requirements.json
  produces:
  - re/render-buc-catalog/brief.md
  - re/render-buc-catalog/buc-catalog.md
  - re/render-buc-catalog/manifest.json
  promotes_to: buc
  kind: capability
  exec: llm
---
# `re/render-buc-catalog`

## When to Use

Use this skill to render the **Cockburn-style BUC narrative catalog** — the prose form of each Business Use Case with goal, actors, stakeholders, preconditions, trigger, main success scenario (numbered steps), extensions, technology variations, and related information. Inline (no subagent).

This is the **complement** to [`re/render-use-case-diagrams`](../../../../specorigin/skills/re/render-use-case-diagrams/SKILL.md) (which produces UML actor-BUC diagrams). The diagrams show *what associates with what*; this catalog provides the executable narrative each BUC implies. Methodology: Alistair Cockburn, *Writing Effective Use Cases* (2000) — the canonical fully-dressed BUC template.

Position: after `re/business-use-cases`. Optionally after `re/extract-requirements` for inline requirement-id back-references.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections

1. **Source BUCs** — `re/business-use-cases/buc-set.json` entries: id, name, goal, primary_actor, secondary_actors, stakeholders_and_interests, preconditions, trigger, main_success_scenario, extensions, technology_variations, related_info
2. **Source requirements (optional)** — `re/extract-requirements/requirements.json` for inline `[implements REQ-001, REQ-007]` back-references next to scenario steps that realize specific requirements
3. **Cockburn template** — fully-dressed BUC: Goal in Context, Scope, Level (Strategic / User / Subfunction), Primary Actor, Stakeholders & Interests, Preconditions, Trigger, Main Success Scenario (numbered steps), Extensions (n.a, n.b alternative branches), Technology & Data Variations, Related Information
4. **Catalog vs per-BUC files** — emit one consolidated `buc-catalog.md` (single document, all BUCs in one place — easier to skim cross-references) AND one `buc-<id>-<slug>.md` per BUC (deep-linkable individual files for downstream tools / Confluence publish)
5. **Audience guardrail** — readers include analysts + downstream architects + QA; render at "full-detail with cross-references" level. Use Cockburn's terminology verbatim (Goal in Context, Stakeholders & Interests, etc.) — preserves the methodology link

## Emission procedure

### Consolidated catalog (`buc-catalog.md`)

1. **Header** — `# Business Use Case Catalog — <project-name>` + provenance.
2. **Index table** — id / name / primary actor / scope / level. Each row links to the per-BUC section below.
3. **Per BUC** — `## BUC-<id>: <name>` sub-section with the Cockburn fully-dressed template:
   - `**Goal in Context:**` from `goal` field.
   - `**Scope:**` from `scope` field (System under Design / Enterprise / etc.).
   - `**Level:**` from `level` field (Strategic / User / Subfunction; Cockburn's altitude metaphor).
   - `**Primary Actor:**` from `primary_actor`.
   - `**Stakeholders & Interests:**` table (stakeholder / interest) from `stakeholders_and_interests[]`.
   - `**Preconditions:**` bulleted list.
   - `**Trigger:**` paragraph or one-line.
   - `**Main Success Scenario:**` numbered list; append `[implements REQ-xxx]` back-references when requirements source present.
   - `**Extensions:**` Cockburn `n.a:` / `n.b:` notation for alternative branches; one per extension entry.
   - `**Technology & Data Variations:**` bulleted list (when present).
   - `**Related Information:**` cross-links to other BUCs that include / extend this one; cross-link to `re/render-use-case-diagrams` diagram for this actor.

### Per-BUC files (`buc-<id>-<slug>.md`)

Same content as the catalog's per-BUC section, in standalone files. Header includes a navigation link back to the consolidated catalog. Useful when an integration skill (`integration/confluence/publish`) wants to publish each BUC as its own Confluence page.

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Canonical brief       | `<run-dir>/re/render-buc-catalog/brief.md`               |
| Bridge manifest       | `<run-dir>/re/render-buc-catalog/manifest.json`          |
| Summary               | `<run-dir>/re/render-buc-catalog/summary.md`             |
| Consolidated catalog  | `<run-dir>/re/render-buc-catalog/buc-catalog.md`         |
| Per-BUC pages         | `<run-dir>/re/render-buc-catalog/buc-<id>-<slug>.md`     |

Manifest follows inline Wave A contract.

## Quality gates

- **brief_completeness_check** — 5 brief sections; `buc-set.json` resolvable
- **emission_consistency_check** — every BUC has a per-file render AND appears in the consolidated catalog; every `extensions[]` entry rendered in Cockburn `n.a/n.b` notation; cross-references to related BUCs resolve; index table covers every BUC; requirement back-references resolve when requirements source present
- **methodology_fidelity_check** — every Cockburn template field present (Goal in Context, Scope, Level, etc.); fields with no data in `buc-set.json` emitted as `(not specified)` rather than omitted

## Definition of Done

1. `brief.md` populated
2. `buc-catalog.md` emitted with index + per-BUC sections
3. One `buc-<id>-<slug>.md` per BUC emitted
4. Cockburn template fields all present
5. Cross-references resolve
6. Requirement back-references rendered (when requirements source present)
7. Quality gates ran
