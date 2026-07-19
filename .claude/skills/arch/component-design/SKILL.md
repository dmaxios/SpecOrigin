---
name: arch-component-design
description: Derive the system component set from a validated requirements set and BUCs.
metadata:
  canonical_name: arch/component-design
  produces:
  - arch/component-design/component-set.json
  - arch/component-design/coverage.json
  kind: capability
  exec: llm
---
# `arch/component-design`

## When to Use

Use this skill to produce a `ComponentSet` artifact: the named components of the system, their responsibilities, and which requirements/BUCs each component owns. Typical position: as the first action of a greenfield `arch/` plan, immediately after `re/` artifacts have been promoted.

Do **not** use this skill to refine an existing component set — that path is `arch/clarification-handler` followed by re-derivation only of the affected subgraph. Re-running this skill from scratch on an existing design discards prior naming/ownership decisions.

## Prerequisites

- `parameters.requirements_path` — `RequirementsSet` (typically `<artifacts-dir>/re/requirements.json`).
- `parameters.bucs_path` — `BUCSet` (typically `<artifacts-dir>/re/buc-set.json`).
- `parameters.run_id` — active run id.
- `parameters.target_granularity` (optional) — `coarse | medium | fine`. Default `medium`. Coarse = ≤ 5 components for a 15–30-requirement set; fine = up to ~12. Anchors the skill against over-decomposition.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §2 (Designing software architecture; decomposition patterns). Full catalog + supplementary references (DDD bounded contexts, IEEE/ISO/IEC 42010, arc42 component view, 4+1 logical view): `docs/methodology/arch-scope.md`. The skill identifies **cohesive groups of responsibilities** rather than decomposing along dependency lines or layer lines.

Procedure:

1. **Cluster requirements by responsibility.** Group requirements that share a primary domain concept (e.g. *inventory*, *suppliers*, *reports*, *auth*). Cross-reference BUCs: requirements consumed by the same BUC are strong cluster candidates.
2. **Apply the bounded-context heuristic.** A component is a context that owns its model and language. If two clusters share a domain term but mean different things by it, they are separate components. If two clusters use one term consistently, they are the same component.
3. **For each component**:
   - `id` — `CMP-<NNNN>` allocated sequentially.
   - `name` — short noun phrase (`InventoryService`, `SupplierRegistry`, `ReportGenerator`).
   - `responsibility` — one-sentence statement of what the component owns.
   - `owned_requirement_ids[]` — every requirement primarily owned by this component.
   - `consumes_requirement_ids[]` — requirements the component implements but does not own (cross-cutting NFRs, constraints).
   - `interfaces_in[]` / `interfaces_out[]` — placeholders; concrete contracts come from `arch/interface-contract`.
   - `data_owned[]` — data entities the component is the system-of-record for (concrete shapes from `arch/data-architecture`).
4. **Anti-decomposition guard.** When the count exceeds `target_granularity` × 1.5, surface a `clarifications_needed[]` item rather than over-splitting. Bias toward fewer, larger components; downstream skills (`arch/data-architecture`, `arch/interface-contract`) can still split where ownership truly diverges.
5. **Coverage check.** Every functional requirement is owned by exactly one component. Cross-cutting NFRs/constraints (logging, auth, audit) are recorded under `consumes_requirement_ids[]` of every component that implements them, **not** as their own component.

**Dispatch mode hint:** *heavy* on inputs > 30 requirements (clustering judgment is global). Single-shot subagent typical; parallel replicas don't pay off.

## Outputs

| Output         | Path                                                                 |
| -------------- | -------------------------------------------------------------------- |
| Component set  | `<run-dir>/arch/component-design/component-set.json`       |
| Coverage map   | `<run-dir>/arch/component-design/coverage.json`            |
| Summary        | `<run-dir>/arch/component-design/summary.md`               |

`component-set.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "requirements_path": "...",
  "bucs_path": "...",
  "components": [{
    "id": "CMP-0001", "name": "...", "responsibility": "...",
    "owned_requirement_ids": [], "consumes_requirement_ids": [],
    "interfaces_in": [], "interfaces_out": [], "data_owned": []
  }]
}
```

`coverage.json` lists every requirement and the component that owns it; orphans are surfaced as defects, not silently dropped.

## Error Handling

- **Inputs missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Orphan requirements** (no component claims ownership) — fail with `{ error: "coverage_gap", orphan_ids }`. Coverage is structural, not optional.
- **Granularity blow-out** (component count > 1.5× target) — emit a partial result with the components clustered so far, plus a `clarifications_needed[]` block listing the splits the model considered. Status: `partial_with_clarifications`.

## Definition of Done

1. Every functional requirement has exactly one owning component.
2. Every cross-cutting NFR/constraint is recorded under `consumes_requirement_ids[]` of every implementing component.
3. Component count is within `[ceil(target_granularity × 0.5), target_granularity × 1.5]`.
4. `component-set.json` validates against the (Phase 2+) `ComponentSet` schema.
5. `summary.md` is ≤ 200 words and lists component count + top-level responsibilities.
