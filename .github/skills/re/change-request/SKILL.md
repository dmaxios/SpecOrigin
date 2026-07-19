---
name: re-change-request
description: Process a change request against an existing RequirementsSet; emit a proposed delta with traceability and a previewed post-CR set.
metadata:
  canonical_name: re/change-request
  produces:
  - re/change-request/post-cr-requirements.json
  - re/change-request/proposed-delta.json
  - re/change-request/traceability.json
  kind: capability
  exec: llm
---
# `re/change-request`

## When to Use

Use this skill when the user references a **change request** (CR ticket, RFC document, change-control entry) and a baseline `RequirementsSet` already exists under `<artifacts-dir>/re/`. Typical position: first action of a brownfield CR pipeline, before validation/scoring/governance re-run.

**CR vs. clarification — distinguishing tells:**

- **Change request** — *business intent changed*. The user or stakeholder is adding new behaviors, retiring obsolete ones, or revising decisions. The system was correct before; it needs to be different now.
- **Clarification** — *original intent was unclear*. The requirement set didn't capture what was always meant. The system would have been correct if the requirements were clear; nothing is changing externally.

If unsure which, ask. The two have different audit trails (CR cites external `cr_id`; clarification cites internal `defect_id`) and you can't retrofit one as the other later without confusing the change history.

Do **not** use this skill when the baseline doesn't exist — that's `re/extract-requirements` against fresh sources.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.cr_path` — path to the change-request document. Plain text or markdown; structured CR formats (JIRA/Linear/GitHub issue exports) parse fine.
- `parameters.cr_id` — external identifier (ticket id, RFC number, change-control number) for traceability. **Required** — every CR-driven change must trace back.
- `parameters.baseline_path` — current `RequirementsSet`, typically `<artifacts-dir>/re/requirements.json`.
- `parameters.baseline_version` (optional) — semver of the baseline set when versioning is in use.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: IREB CPRE-FL §6 (Requirements Management — change handling, traceability, baseline management). Full catalog + supplementary references: `docs/methodology/re-scope.md`. Each item in the CR maps to exactly one classification; the skill emits a *proposal*, not an applied change. The orchestrator surfaces the proposal via PLAN & APPROVE; the user accepts before any artifact is mutated.

Procedure:

1. **Parse the CR.** Identify each discrete change item. A CR can list multiple items; each gets its own classification.
2. **Classify each item** into exactly one of:
   - **ADD** — new requirement that does not exist in the baseline. Derive using the same attribute set as `re/extract-requirements` (id, text, kind, priority, source_ref, rationale, notes, related_ids). Assign a fresh `RE-<NNNN>` allocated from the baseline's max id + 1. Populate `cr_origin: <cr_id>`.
   - **MODIFY** — text/priority/kind/notes change to an existing requirement; the *behavior* stays the same. Preserve the existing `id`. Emit a before/after diff per affected field. Append a `change_history[]` entry: `{ cr_id, applied_at, fields_changed, before, after }`.
   - **SUPERSEDE** — existing requirement is replaced by one or more new requirements with materially different behavior. Mark the existing requirement `status: "superseded"`, populate its `superseded_by[]` with the replacement id(s), and add a `change_history[]` entry. Emit replacement(s) with fresh ids and `supersedes_id[]: [<old_id>]`. The old requirement is preserved in the post-CR set with status `superseded` so historical traceability is intact.
   - **REMOVE** — existing requirement is no longer in scope and has no replacement. Mark `status: "removed"` with a rationale and a `change_history[]` entry. The text and metadata are preserved; only the status flips.
   - **NO-CHANGE** — the CR mentions the requirement but doesn't propose a substantive change (e.g. clarifying confirmation). Record in the changelog with `action: "no-change"`; do not mutate.
3. **Conflict detection.**
   - Two CR items targeting the same `id` with conflicting actions (e.g. `MODIFY` and `SUPERSEDE`) → fail; the user must reconcile in the CR before re-invoking.
   - `ADD` whose proposed text duplicates an existing requirement's text (Levenshtein > 0.85) → emit as `ADD` but flag a `clarifications_needed[]` item asking the user to confirm intent (consolidate vs. duplicate).
4. **Compose the proposed delta.** A list of all classified items with their before/after state.
5. **Generate the previewed post-CR set.** Apply the proposed delta to a copy of the baseline. The preview is what the post-CR `RequirementsSet` would look like *if approved*.
6. **Build the traceability map.** Every changed requirement (any status flip, text edit, id allocation) gets a record linking to `cr_id`.

**Dispatch mode hint:** *heavy* on multi-item CRs (each item needs interpretation against the baseline). *light* for 1–3 item CRs.

## Outputs

| Output                       | Path                                                                |
| ---------------------------- | ------------------------------------------------------------------- |
| Proposed delta               | `<run-dir>/re/change-request/proposed-delta.json`         |
| Previewed post-CR set        | `<run-dir>/re/change-request/post-cr-requirements.json`   |
| Traceability map             | `<run-dir>/re/change-request/traceability.json`           |
| Summary                      | `<run-dir>/re/change-request/summary.md`                  |

`proposed-delta.json` shape:

```json
{
  "run_id": "...",
  "cr_id": "TICKET-1234",
  "baseline_path": "...",
  "generated_at": "ISO-8601",
  "items": [
    { "action": "ADD",       "new_id": "RE-0020", "rationale": "...", "requirement": { /* full attribute set */ } },
    { "action": "MODIFY",    "id": "RE-0007",   "fields_changed": ["text", "priority"], "before": {}, "after": {} },
    { "action": "SUPERSEDE", "id": "RE-0011",   "replaced_by": ["RE-0021", "RE-0022"], "rationale": "..." },
    { "action": "REMOVE",    "id": "RE-0014",   "rationale": "..." },
    { "action": "NO-CHANGE", "id": "RE-0003",   "note": "CR references but proposes no edit" }
  ],
  "tally": { "add": 0, "modify": 0, "supersede": 0, "remove": 0, "no_change": 0 }
}
```

`post-cr-requirements.json` mirrors the `RequirementsSet` shape but augments each requirement with optional fields: `status` (`active | superseded | removed`), `superseded_by[]`, `supersedes_id[]`, `cr_origin`, `change_history[]`. Active-status requirements are functionally indistinguishable from a fresh extraction.

## Error Handling

- **`cr_id` missing or empty** — fail with `{ error: "cr_id_required" }`. Untraceable changes are forbidden.
- **`baseline_path` missing or schema-invalid** — fail with `{ error: "baseline_invalid" }`. Use `re/extract-requirements` for greenfield runs.
- **CR document empty or not parseable** — fail with `{ error: "cr_unparseable" }`. Capture the raw CR in the error so the caller can repair.
- **Conflicting CR items on the same `id`** — fail with `{ error: "cr_internal_conflict", id, conflicting_actions }`. The user reconciles in the CR.
- **`SUPERSEDE` references an `id` already marked `superseded` in the baseline** — fail with `{ error: "supersede_chain_overflow", id }`. Multi-hop supersession requires explicit chain handling, deferred to v1.2.
- **Empty CR (no items)** — succeed as a no-op: emit empty delta, unchanged post-CR set, summary noting the no-op. Don't fail.

## Definition of Done

1. Every CR item is classified into exactly one action.
2. Every changed requirement has a `change_history[]` entry citing `cr_id`.
3. Every `ADD` has a fresh, non-colliding id.
4. Every `SUPERSEDE` has both `superseded_by[]` on the old requirement and `supersedes_id[]` on the replacement(s).
5. The previewed post-CR set validates against the (Phase 1+) `RequirementsSet` schema (extended for the optional CR fields).
6. The traceability map covers every changed requirement.
7. `summary.md` is ≤ 200 words and lists tally by action plus the headline scope of the CR.

## What this skill does NOT do

- **Does not apply the change to `<artifacts-dir>/re/`.** That promotion is the orchestrator's job after PLAN & APPROVE.
- **Does not re-run validation, scoring, or governance.** Those are explicit downstream actions in the planner's revised plan.
- **Does not version-bump `<artifacts-dir>/re/requirements.json`.** Versioning is a separate concern (Phase 4+) — for v1.1, the post-CR set replaces the baseline on promotion; the change history lives on each requirement.
