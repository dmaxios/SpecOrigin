---
name: specorigin:freeze
description: Promote an executed plan to a static WorkflowDescriptor for reuse.
tools: [read, write]
---

# `/specorigin:freeze`

Promote the result of a PLAN & APPROVE round to a reusable workflow file under `.specorigin/workflows/<scope>/<name>.workflow.yaml`. The frozen file conforms to `schemas/WorkflowDescriptor.schema.yaml` (single schema for live and frozen forms).

## Procedure

1. Locate the source `PlannerOutput`:
   - Default: most recent successful run's `spor/runs/<run-id>/plan.json`.
   - Or: `--plan PATH`.
2. Prompt the user (or accept arg) for:
   - `name` (lowercase, hyphen-separated, unique within the workflow library)
   - `trigger` (slash command form: `/specorigin:<name>` or scope-prefixed)
   - `description` (one-line)
3. Drop the live-only fields from `PlannerOutput`:
   - `clarifications_needed[]` (resolved at plan time)
   - `confidence` (re-derived per use)
4. Copy `actions[]`, `metadata.consulted_planners` (lifted to `planner_lineage[]`), and any inline gate declarations.
5. Add freeze metadata:
   - `frozen_at` (ISO-8601 now)
   - `frozen_from_run_id`
   - `planner_versions` (semver of each contributing planner at freeze time)
   - `schema_version` (current `WorkflowDescriptor` schema version)
6. Validate the result against `schemas/WorkflowDescriptor.schema.yaml`.
7. Write to `.specorigin/workflows/<scope>/<name>.workflow.yaml`. Refuse to overwrite an existing workflow without `--force`.
8. Run `specorigin:build` to emit any runtime-specific artifacts that reference the new workflow.

## Notes

- A frozen workflow can be re-thawed for editing by re-invoking the originating planners against the same scope; freeze is one-way through the file boundary, not a one-way decision.
- Declarative gates and conditional `when:` expressions in actions are preserved verbatim — the meta-orchestrator dispatches against a frozen workflow with the same uniform retry / error handling as a live `PlannerOutput`.
