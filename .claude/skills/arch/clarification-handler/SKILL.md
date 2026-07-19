---
name: arch-clarification-handler
description: Resolve outstanding architecture clarifications; update affected artifacts (component set, contracts, data model, fitness specs).
metadata:
  canonical_name: arch/clarification-handler
  produces:
  - arch/clarification-handler/changelog.json
  kind: capability
  exec: llm
---
# `arch/clarification-handler`

## When to Use

Use this skill when:

- An earlier `arch/*` skill emitted `clarifications_needed[]` (granularity blow-out, vague threshold, ambiguous ownership, etc.).
- The user has provided answers via the orchestrator's PLAN & APPROVE flow.
- The plan requires re-running downstream skills against the updated artifacts.

This skill applies the user's answers; it does **not** rerun structural skills (cycle detection, governance checks). Those are separate actions in the planner's revised plan.

## Prerequisites

- `parameters.clarifications` — array of `{ source_skill, clarification_id, action, payload }` entries:
  - `source_skill` — which skill emitted the clarification (e.g. `arch/component-design`).
  - `clarification_id` — the id from the source skill's clarification list.
  - `action` — one of `accept_proposal | manual_value | defer | dismiss`.
  - `payload` — for `manual_value`, the value to set (e.g. a threshold number, a chosen component split decision); for others, optional rationale.
- `parameters.run_id` — active run id.
- `parameters.affected_artifacts` — paths to artifacts that will be updated. The skill refuses to operate on artifacts outside this list.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §3 (Specifying and communicating SWA — clarification cycles in architecture work). Full catalog: `docs/methodology/arch-scope.md`. Execution is **script-first** for the application of edits; LLM judgment is reserved for `manual_value` payloads that need reconciling with the artifact's structure (e.g. user provides a textual threshold "fast" instead of a number — the skill rejects, doesn't guess).

Procedure:

1. **Load** all artifacts referenced in `affected_artifacts`. Validate each against its schema.
2. **Index** clarifications by `clarification_id`; reject duplicates and unknown ids.
3. **For each clarification, in user-provided order:**
   - Locate the source artifact and the field implicated by the clarification.
   - Apply the chosen action:
     - `accept_proposal` → apply the proposal verbatim from the source skill's clarification payload.
     - `manual_value` → apply the user's value to the implicated field. Validate type/units before writing; reject silently-invalid values.
     - `defer` → no mutation; record in changelog with rationale. The corresponding artifact remains in its prior state; downstream skills must continue treating the field as unresolved.
     - `dismiss` → mark the clarification resolved-as-acceptable; record in changelog with rationale.
4. **Cascade implications.** When a clarification updates a value referenced by other artifacts (e.g. a fitness function's threshold is also referenced in an interface contract's `slo_ref`), update those references too. Cascading mutations are recorded in the changelog with their parent clarification id.
5. **Reject incompatible payloads:**
   - Threshold given as adjective, not number → reject.
   - Component split proposal whose new components break existing edges → reject.
   - Idempotency strategy `not-required` on an async contract → reject (architectural invariant).
6. **Emit the updated artifact set** + changelog. The skill does **not** re-run validation, dependency-graph analysis, or governance — those are explicit actions in the planner's revised plan.

**Dispatch mode hint:** *light* in the typical case (a handful of clarifications). *heavy* when the batch cascades across multiple artifact types. Inline dispatch is the default.

## Outputs

| Output             | Path                                                                  |
| ------------------ | --------------------------------------------------------------------- |
| Updated artifacts  | `<run-dir>/arch/clarification-handler/<artifact-name>.json` (one per affected artifact) |
| Changelog          | `<run-dir>/arch/clarification-handler/changelog.json`        |
| Summary            | `<run-dir>/arch/clarification-handler/summary.md`            |

`changelog.json` shape:

```json
{
  "run_id": "...", "applied_at": "ISO-8601",
  "entries": [
    { "clarification_id": "C-arch-0001", "source_skill": "arch/component-design",
      "action": "manual_value", "field": "components[CMP-0003].name",
      "before": "...", "after": "...",
      "cascades": [{ "artifact": "interfaces.json", "field": "interfaces[IFC-0007].producer_component_id" }] }
  ]
}
```

## Error Handling

- **Unknown clarification id** — fail with `{ error: "unknown_clarification_id", id }`. Do not silently skip.
- **Manual value fails type/unit validation** — fail with `{ error: "value_invalid", clarification_id, reason }`.
- **Cascade target artifact not in `affected_artifacts`** — fail with `{ error: "cascade_target_not_authorized", path }`. Authorize all touched artifacts up front.
- **No clarifications provided** — succeed as a no-op: emit unchanged artifacts, empty changelog, summary noting the no-op.

## Definition of Done

1. Every clarification has been applied or recorded with explicit action.
2. Every cascading mutation has a corresponding changelog entry with parent clarification id.
3. Every updated artifact validates against its schema.
4. `summary.md` is ≤ 200 words and lists clarification counts by action plus the artifact names touched.
