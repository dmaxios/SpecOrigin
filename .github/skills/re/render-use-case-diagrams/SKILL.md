---
name: re-render-use-case-diagrams
description: Render UML Business Use Case diagrams (Mermaid flowchart per actor) from re/business-use-cases. Inline.
metadata:
  canonical_name: re/render-use-case-diagrams
  layer: bridge
  consumes:
  - re/business-use-cases/buc-set.json
  produces:
  - re/render-use-case-diagrams/brief.md
  - re/render-use-case-diagrams/manifest.json
  kind: capability
  exec: llm
---
# `re/render-use-case-diagrams`

## When to Use

Use this skill to render **UML Business Use Case diagrams** — one diagram per primary actor (or per actor cluster) showing the actor's BUCs as ellipses connected to a system boundary. Inline (no subagent) because UML use-case diagrams have a strict, templated mapping from `buc-set.json`.

Position: after `re/business-use-cases` produces `buc-set.json`. Reads optional `re/extract-requirements` for any cross-references. Typically runs early in Wave A pass.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source BUC set** — `buc-set.json` entries: actors, BUCs (id, name, goal, associated actor), include/extend relations
2. **Diagram strategy** — Mermaid flowchart (not strict UML notation since Mermaid lacks dedicated use-case syntax); use rounded-rectangle nodes for use cases, person-shaped for primary actors (`((Actor))` convention), `-->|extends|`/`-->|includes|` for relations
3. **Grouping rule** — one diagram per primary actor (group all BUCs that actor performs); secondary actors appear as additional connected nodes
4. **Accessibility / accompanying text** — every diagram block followed by a plain-language summary listing actors + BUCs; assistive-tech readers should not need to parse Mermaid syntax

## Emission procedure

1. **Per primary actor in `buc-set.json`**, emit a `.mmd` file named `<actor-slug>-use-cases.mmd` containing a Mermaid `flowchart LR` block.
2. **System boundary** — wrap the use-case ellipses in a `subgraph SystemBoundary [System]` block to visualize the actor-outside-boundary convention.
3. **Use-case nodes** — one rounded-rectangle node per BUC: `UC1(["Place Order"])`. Node id is `UC<numeric>` keyed off BUC id stem.
4. **Actor edges** — primary actor → its BUCs with `Actor1 --> UC1`. Secondary actors → BUCs they participate in with the same edge style.
5. **Include / extend relations** — `UC1 -.->|includes| UC2` for include; `UC2 -.->|extends| UC1` for extend (dotted edge to distinguish from actor associations).
6. **Embedded narrative** — emit an `.md` companion `<actor-slug>-use-cases.md` with the diagram block + a plain-language listing of actors + BUCs for accessibility.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Canonical brief  | `<run-dir>/re/render-use-case-diagrams/brief.md`         |
| Bridge manifest  | `<run-dir>/re/render-use-case-diagrams/manifest.json`    |
| Summary          | `<run-dir>/re/render-use-case-diagrams/summary.md`       |
| Mermaid diagrams | `<run-dir>/re/render-use-case-diagrams/*.mmd`            |
| Markdown narratives | `<run-dir>/re/render-use-case-diagrams/*.md`          |

Manifest follows inline Wave A contract (`delegation: "inline"`, `brief_canonical: false`).

## Quality gates

- **brief_completeness_check** — 4 brief sections present; `buc-set.json` resolvable
- **emission_consistency_check** — every primary actor has a diagram; every BUC appears in exactly one diagram (the diagram of its primary actor); every include/extend relation present in `buc-set.json` is rendered

## Definition of Done

1. `brief.md` populated
2. One `.mmd` + accompanying `.md` per primary actor
3. All BUCs rendered; all relations present
4. Markdown narrative listed for accessibility
5. Quality gates ran
