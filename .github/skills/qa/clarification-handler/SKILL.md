---
name: qa-clarification-handler
description: Resolve outstanding QA-scope clarifications; update affected qa/ artifacts with traceability.
metadata:
  canonical_name: qa/clarification-handler
  produces:
  - qa/clarification-handler/changelog.json
  kind: capability
  exec: llm
---
# `qa/clarification-handler`

## When to Use

Use this skill when an earlier `qa/*` skill emitted `clarifications_needed[]` and the user has provided answers via the orchestrator's PLAN & APPROVE flow. Apply the user's answers to the affected artifacts; do not re-run validation, scoring, or governance — those are explicit downstream actions.

Do **not** use this skill for fully-deterministic fixes (e.g. populating a missing required field from upstream artifacts). That belongs in re-running the originating skill against complete inputs.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.clarifications` — array of `{ source_skill, clarification_id, action, payload }`:
  - `action` ∈ `accept_proposal | manual_value | defer | dismiss`.
- `parameters.affected_artifacts[]` — paths to artifacts that will be updated.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: ISTQB CTFL §5 (Managing the test activities — clarification cycles in test planning). Full catalog: `docs/methodology/qa-scope.md`. Execution is **script-first** for application of edits; LLM judgment reserved for `manual_value` payloads needing reconciliation with artifact structure (e.g. user provides a runtime budget as "fast" instead of a duration — the skill rejects).

Procedure:

1. **Load** all artifacts in `affected_artifacts`. Validate against schemas.
2. **Index** clarifications by `clarification_id`; reject duplicates and unknown ids.
3. **For each clarification, in user-provided order:**
   - Locate source artifact + implicated field.
   - Apply action:
     - `accept_proposal` → apply proposal verbatim from source skill's clarification payload.
     - `manual_value` → apply payload; validate type/units/enum.
     - `defer` → no mutation; record in changelog with rationale; downstream treats field as unresolved.
     - `dismiss` → mark resolved-as-acceptable; record rationale.
4. **Cascade implications.** Examples:
   - Adding a new acceptance criterion via `manual_value` → `qa/test-cases` may need re-running for that criterion (don't trigger here; surface in changelog).
   - Updating a regression-set runtime budget → may invalidate the existing selection (don't re-select; surface).
   - Adding a fixture-format change → `qa/test-data-strategy.per-entity.json` updates.
5. **Reject incompatible payloads:**
   - Test-pyramid distribution given as adjective ("comprehensive") → reject.
   - Coverage target given as percentage outside [0, 1] → reject (or convert from `>X%` form).
   - Test level outside the declared enum → reject with valid options.

**Dispatch mode hint:** *light* in the typical case.

## Outputs

| Output             | Path                                                                  |
| ------------------ | --------------------------------------------------------------------- |
| Updated artifacts  | `<run-dir>/qa/clarification-handler/<artifact>.json` (one per affected) |
| Changelog          | `<run-dir>/qa/clarification-handler/changelog.json`          |
| Summary            | `<run-dir>/qa/clarification-handler/summary.md`              |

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
