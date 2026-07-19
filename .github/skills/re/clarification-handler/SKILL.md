---
name: re-clarification-handler
description: Resolve outstanding ambiguities flagged by validation; update the RequirementsSet.
metadata:
  canonical_name: re/clarification-handler
  produces:
  - re/clarification-handler/changelog.json
  - re/clarification-handler/requirements.json
  kind: capability
  exec: llm
---
# `re/clarification-handler`

## When to Use

Use this skill when:

- `re/validate-requirements` produced defects with `severity: error` whose `suggested_fix` requires user judgment (typically `R-CLARITY`, `R-TESTABLE`, ambiguous priority).
- The user has provided answers to those clarifications via the orchestrator's PLAN & APPROVE flow.
- The plan requires a regression `re/validate-requirements` after the fixes are applied.

Do **not** use this skill for fully-deterministic fixes (e.g. populating a missing `source_ref`) — those should be handled by re-running `re/extract-requirements` over the source. The clarification handler is for human-judgment edits.

## Prerequisites

- `parameters.requirements_path` — path to the current `RequirementsSet`.
- `parameters.defects_path` — `defects.json` from the most recent `re/validate-requirements` run.
- `parameters.clarifications` — array of `{ defect_id, action, payload }` decisions provided by the user, where `action` ∈ `accept_fix`, `manual_edit`, `defer`, `dismiss`:
  - `accept_fix` — apply the `suggested_fix` from the defect verbatim.
  - `manual_edit` — apply the `payload` (e.g. `{ field: "text", value: "..." }`) instead of the suggested fix.
  - `defer` — leave the requirement unchanged; record the defer with rationale.
  - `dismiss` — mark the defect as won't-fix (e.g. policy exception); record rationale.
- `parameters.run_id` — active run id.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: IREB CPRE-FL §5 (Validation & Negotiation — clarification cycles). Full catalog: `docs/methodology/re-scope.md`. Execution is **script-first** for the application of edits; LLM judgment is reserved for the limited case where the user's `manual_edit` payload is free-form prose that needs reconciling with the requirement's structure.

Procedure:

1. **Load** the current `RequirementsSet` and `defects.json`. Validate both against their schemas.
2. **Index** clarifications by `defect_id`; reject duplicates and unknown ids with `{ error: "unknown_defect_id", id }`.
3. **For each clarification, in user-provided order:**
   - Locate the target requirement via the defect's `requirement_id`.
   - Apply the chosen action:
     - `accept_fix` → mutate the field implied by the defect's rule (e.g. `R-ATOMIC` splits text into multiple requirements; `R-CLARITY` rewrites the ambiguous phrase).
     - `manual_edit` → apply the field/value mutation directly. If `field == "text"` and the new text contains compound clauses, re-apply atomicity splitting.
     - `defer` → no mutation; record `{ defect_id, deferred_at, reason }` in the changelog.
     - `dismiss` → no mutation; record `{ defect_id, dismissed_at, reason, policy_exception_ref? }` in the changelog.
4. **Re-allocate ids** when atomicity splits a requirement: the original keeps its `id`; new requirements get fresh `RE-<NNNN>` ids appended sequentially. Track the parent in `notes` of each child.
5. **Update `related_ids[]`** — when an id changes or splits, fix references from other requirements' `related_ids[]`.
6. **Record the changelog** — every mutation is logged with before/after, the defect that motivated it, and the action taken. The changelog is the audit trail; the orchestrator's run summary references it.
7. **Emit the updated RequirementsSet.** The skill does not re-validate — that is `re/validate-requirements`'s job; the planner is expected to chain the two.

**Dispatch mode hint:** *light* in the typical case (a handful of clarifications). *heavy* only when the clarifications batch is > ~30 items with judgment edits. Inline dispatch is the default.

## Outputs

| Output                  | Path                                                                  |
| ----------------------- | --------------------------------------------------------------------- |
| Updated RequirementsSet | `<run-dir>/re/clarification-handler/requirements.json`      |
| Changelog               | `<run-dir>/re/clarification-handler/changelog.json`          |
| Summary                 | `<run-dir>/re/clarification-handler/summary.md`             |

`changelog.json` shape:

```json
{
  "run_id": "...",
  "applied_at": "ISO-8601",
  "source_requirements_path": "...",
  "source_defects_path": "...",
  "entries": [
    { "defect_id": "D-0001", "requirement_id": "RE-0042", "action": "accept_fix",
      "before": { "text": "..." }, "after": { "text": "..." } },
    { "defect_id": "D-0007", "requirement_id": "RE-0019", "action": "defer",
      "reason": "..." }
  ],
  "id_remappings": [{ "from": "RE-0042", "to": ["RE-0042", "RE-0043"] }]
}
```

`summary.md` is ≤ 200 words: count of clarifications by action, requirements added (atomicity splits), requirements deferred / dismissed.

## Error Handling

- **Defect ids unknown** — fail with `{ error: "unknown_defect_id", ids }`. Do not silently skip.
- **`manual_edit` payload schema-invalid** — fail with `{ error: "edit_invalid", defect_id, reason }`.
- **Mutation would produce a duplicate id** (rare; user-supplied id) — fail with `{ error: "id_collision", id }`.
- **No clarifications provided** — succeed as a no-op: emit the unchanged set, an empty changelog, and a `summary.md` noting the no-op. Do not fail.

## Definition of Done

1. Every clarification has been applied (`accept_fix` / `manual_edit`) or recorded (`defer` / `dismiss`).
2. Every mutation has a corresponding changelog entry with before/after.
3. The updated `requirements.json` validates against the `RequirementsSet` schema.
4. `id_remappings[]` covers every id-changing mutation.
5. `summary.md` is ≤ 200 words and surfaces the count by action.
