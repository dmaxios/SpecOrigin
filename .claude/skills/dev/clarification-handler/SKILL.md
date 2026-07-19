---
name: dev-clarification-handler
description: Resolve outstanding development-scope clarifications; update affected dev/ artifacts with traceability.
metadata:
  canonical_name: dev/clarification-handler
  produces:
  - dev/clarification-handler/changelog.json
  kind: capability
  exec: llm
---
# `dev/clarification-handler`

## When to Use

Use this skill when an earlier `dev/*` skill emitted `clarifications_needed[]` and the user has provided answers via the orchestrator's PLAN & APPROVE flow. The skill applies the user's answers to the affected artifacts; it does not re-run validation, scoring, or governance — those are explicit downstream actions.

Do **not** use this skill for fully-deterministic fixes (e.g. populating a missing required field from upstream artifacts). That belongs in re-running the originating skill against complete inputs.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.clarifications` — array of `{ source_skill, clarification_id, action, payload }` decisions:
  - `action` ∈ `accept_proposal | manual_value | defer | dismiss`.
  - `payload` carries the user's value for `manual_value`, optional rationale otherwise.
- `parameters.affected_artifacts[]` — paths to artifacts that will be updated. The skill refuses to operate on artifacts outside this list.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — *(no single Foundation-Level body; aggregate-citation approach for dev/)*. Full catalog: `docs/methodology/dev-scope.md`. Execution is **script-first** for the application of edits; LLM judgment is reserved for `manual_value` payloads that need reconciling with the artifact's structure (e.g. user provides a textual cadence instead of a duration — the skill rejects with a request for a concrete time bound).

Procedure:

1. **Load** all artifacts referenced in `affected_artifacts`. Validate each against its schema.
2. **Index** clarifications by `clarification_id`; reject duplicates and unknown ids.
3. **For each clarification, in user-provided order:**
   - Locate the source artifact and the field implicated.
   - Apply the chosen action:
     - `accept_proposal` → apply the proposal verbatim from the source skill's clarification payload.
     - `manual_value` → apply the user's value; validate type/units/enum membership before writing.
     - `defer` → no mutation; record in changelog with rationale. The corresponding artifact stays in its prior state; downstream skills must continue treating the field as unresolved.
     - `dismiss` → mark clarification resolved-as-acceptable; record rationale.
4. **Cascade implications.** When a clarification updates a value referenced by other dev artifacts (e.g. coding-standard adds a language and dep-policy needs an ecosystem entry), update the references too. Cascading mutations are recorded in the changelog with their parent clarification id.
5. **Reject incompatible payloads:**
   - Time-bound given as adjective ("quickly") instead of a duration → reject.
   - Effort estimate given as hours when ordinal `S/M/L/XL` is required → reject (or accept with conversion if obvious).
   - Allowlist license name not recognized → reject and surface the valid SPDX list.
6. **Emit the updated artifact set** + changelog. The skill does **not** re-run governance, coverage analysis, or any other check.

**Dispatch mode hint:** *light* in the typical case (a handful of clarifications). *heavy* when the batch cascades across multiple artifact types.

## Outputs

| Output             | Path                                                                  |
| ------------------ | --------------------------------------------------------------------- |
| Updated artifacts  | `<run-dir>/dev/clarification-handler/<artifact>.json` (one per affected) |
| Changelog          | `<run-dir>/dev/clarification-handler/changelog.json`         |
| Summary            | `<run-dir>/dev/clarification-handler/summary.md`             |

## Error Handling

- **Unknown clarification id** — fail.
- **Manual value fails type/unit/enum validation** — fail.
- **Cascade target artifact not in `affected_artifacts`** — fail. Authorize all touched artifacts up front.
- **No clarifications provided** — succeed as a no-op.

## Definition of Done

1. Every clarification has been applied or recorded with explicit action.
2. Every cascading mutation has a corresponding changelog entry with parent clarification id.
3. Every updated artifact validates against its schema.
4. `summary.md` is ≤ 200 words and lists clarification counts by action plus the artifact names touched.
