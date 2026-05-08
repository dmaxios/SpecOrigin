---
mode: agent
description: Show details of a single run, plan, artifact, or workflow.
tools:
- read_file
- run_in_terminal
---
# `/specorigin:show`

Render a single item under SpecOrigin's project-data layout in human-readable form.

## Usage

```
/specorigin:show <kind> <id> [--format text|json]
```

Where `kind` matches `/specorigin:list` kinds (`run`, `plan`, `artifact`, `workflow`, `skill`, `planner`).

## Procedure

1. Resolve `<kind>` and `<id>` to a path on disk.
2. Read the file and surrounding context (e.g., for a run id: the plan, all action outputs, the run summary).
3. Render summary view:
   - **Run:** plan, action statuses, gate verdicts, final summary path.
   - **Plan:** full `PlannerOutput` rendered as a numbered action list with rationale and dependencies.
   - **Workflow:** `WorkflowDescriptor` with planner lineage, gate config, and a Mermaid block (if optional `mermaid:` field is present) for the action graph.
   - **Skill:** SKILL.md content with When-to-Use / Prerequisites / Outputs prominent.
   - **Planner:** planner spec with declared trigger rules and consultation allowlist.
   - **Artifact:** the promoted artifact body, with provenance (originating run id, freeze date if any).
4. With `--format json`, emit the underlying machine-readable object instead.

## Notes

- This command is read-only. It does not modify the item being shown.
- For very large artifacts (e.g., a full architecture spec), surface a table of contents and offer a follow-up read for sections.
