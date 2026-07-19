---
name: sec-render-threat-diagrams
description: Render data-flow-diagrams (STRIDE-style) and attack trees (Mermaid) from sec/threat-model. Inline.
metadata:
  canonical_name: sec/render-threat-diagrams
  layer: bridge
  consumes:
  - sec/threat-model/threat-model.json
  - arch/component-design/component-set.json
  - arch/integration-design/integrations.json
  produces:
  - sec/render-threat-diagrams/brief.md
  - sec/render-threat-diagrams/dfd.mmd
  - sec/render-threat-diagrams/manifest.json
  - sec/render-threat-diagrams/threats.md
  kind: capability
  exec: llm
---
# `sec/render-threat-diagrams`

## When to Use

Use this skill to render **threat-model visualizations** — Data-Flow Diagrams (DFDs) with trust boundaries for STRIDE analysis, plus attack trees for high-risk threats. Inline (no subagent) because rendering is a templated transformation from `threat-model.json`.

Position: after `sec/threat-model` produces `threat-model.json`. Runs alongside `arch/render-*` for visual coverage.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source threat model** — `threat-model.json` entries: assets, trust boundaries, data flows, STRIDE categories per flow, threats per category, mitigations
2. **Source components** — `components.json` for component nodes referenced by data flows
3. **Source integrations** — `integrations.json` for external systems that cross trust boundaries
4. **Diagram conventions** — Mermaid flowchart for DFDs (with `subgraph` for trust boundaries); Mermaid flowchart `flowchart TD` (top-down) for attack trees; STRIDE category as edge label

## Emission procedure

1. **System-level DFD** — emit `dfd.mmd`:
   - One node per external entity (rectangle), process (rounded), data store (cylinder using `[(name)]`).
   - Trust boundaries as `subgraph` blocks with dashed style.
   - Data flows as labeled directed edges; STRIDE-relevant flows tagged with category abbreviation (`S` spoofing, `T` tampering, `R` repudiation, `I` info disclosure, `D` denial of service, `E` elevation of privilege).
2. **Per-component DFD** (when warranted by complexity) — emit `dfd-<component>.mmd` zoom-in showing the component's internal flows.
3. **Attack tree per high-risk threat** — for each threat in `threat-model.json` with `risk: high` or `risk: critical`, emit `attack-tree-<threat-id>.mmd`:
   - Root node = the attacker goal (compromised asset).
   - Child nodes = attack vectors.
   - Leaf nodes = atomic preconditions (credential leak, missing rate-limit, etc.).
   - AND/OR logic via Mermaid edge labels or grouping.
4. **Threat narrative** — emit `threats.md` listing per-threat: id, asset, STRIDE category, attack vector, mitigation, residual risk. Diagrams alone are not accessible; the narrative is the accessibility-equivalent.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/sec/render-threat-diagrams/brief.md`          |
| Bridge manifest    | `<run-dir>/sec/render-threat-diagrams/manifest.json`     |
| Summary            | `<run-dir>/sec/render-threat-diagrams/summary.md`        |
| System DFD         | `<run-dir>/sec/render-threat-diagrams/dfd.mmd`           |
| Per-component DFDs | `<run-dir>/sec/render-threat-diagrams/dfd-*.mmd`         |
| Attack trees       | `<run-dir>/sec/render-threat-diagrams/attack-tree-*.mmd` |
| Threat narrative   | `<run-dir>/sec/render-threat-diagrams/threats.md`        |

Manifest follows inline Wave A contract.

## Quality gates

- **brief_completeness_check** — 4 brief sections; `threat-model.json` + `components.json` + `integrations.json` resolvable
- **emission_consistency_check** — system DFD covers all components + external entities; every trust boundary in the model has a subgraph; every `high`/`critical` threat has an attack tree; narrative entries match diagram threats 1:1

## Definition of Done

1. `brief.md` populated
2. System DFD emitted with trust boundaries
3. Per-component DFDs emitted where complexity warrants
4. Attack tree per `high`/`critical` threat
5. Threat narrative covers all threats
6. Quality gates ran
