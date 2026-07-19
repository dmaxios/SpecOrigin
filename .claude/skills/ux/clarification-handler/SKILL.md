---
name: ux-clarification-handler
description: Resolve outstanding UX-scope clarifications; update affected ux/ artifacts with traceability.
metadata:
  canonical_name: ux/clarification-handler
  produces:
  - ux/clarification-handler/changelog.json
  kind: capability
  exec: llm
---
# `ux/clarification-handler`

## When to Use

Use this skill when an earlier `ux/*` skill emitted `clarifications_needed[]` and the user has provided answers. Apply user answers to affected artifacts; do not re-run validation, scoring, or governance.

Do **not** use this skill for fully-deterministic fixes (e.g. populating a missing required field from upstream artifacts). That belongs in re-running the originating skill.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.clarifications` — array of `{ source_skill, clarification_id, action, payload }`:
  - `action` ∈ `accept_proposal | manual_value | defer | dismiss`.
- `parameters.affected_artifacts[]` — paths the skill is authorized to update.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F (process-level; clarification cycles in HCD). Full catalog: `docs/methodology/ux-scope.md`. Execution is **script-first** for application of edits; LLM judgment reserved for `manual_value` payloads needing reconciliation with artifact structure.

Procedure:

1. **Load** all artifacts in `affected_artifacts`. Validate against schemas.
2. **Index** clarifications by `clarification_id`; reject duplicates and unknown ids.
3. **For each clarification, in user-provided order:**
   - Locate source artifact + implicated field.
   - Apply action:
     - `accept_proposal` → apply proposal verbatim.
     - `manual_value` → apply payload; validate type/units/enum.
     - `defer` → no mutation; record in changelog with rationale.
     - `dismiss` → mark resolved-as-acceptable; record rationale.
4. **Cascade implications.** Examples:
   - Persona consolidation (going from 8 → 5) → cascades to journey maps that referenced the dropped personas; flag for re-derivation.
   - IA scheme change → cascades to interaction-design surface_type assignments; flag.
   - WCAG conformance level upgrade (AA → AAA) → cascades to accessibility-spec criteria coverage; flag.
5. **Reject incompatible payloads:**
   - Persona without research evidence → reject.
   - Journey step with no actor_action → reject.
   - WCAG criterion not in the target conformance level → reject with valid options.
   - Wireframe spec without corresponding IA entry point → reject (orphan wireframe).

**Dispatch mode hint:** *light* in typical case.

## Outputs

| Output             | Path                                                                  |
| ------------------ | --------------------------------------------------------------------- |
| Updated artifacts  | `<run-dir>/ux/clarification-handler/<artifact>.json` (one per affected) |
| Changelog          | `<run-dir>/ux/clarification-handler/changelog.json`          |
| Summary            | `<run-dir>/ux/clarification-handler/summary.md`              |

## Error Handling

- **Unknown clarification id** — fail.
- **Manual value fails type/unit/enum validation** — fail.
- **Cascade target artifact not in `affected_artifacts`** — fail.
- **No clarifications provided** — succeed as no-op.

## Definition of Done

1. Every clarification applied or recorded with explicit action.
2. Every cascading mutation has a changelog entry with parent clarification id.
3. Every updated artifact validates against its schema.
4. `summary.md` is ≤ 200 words; clarification counts by action + artifact names touched.
