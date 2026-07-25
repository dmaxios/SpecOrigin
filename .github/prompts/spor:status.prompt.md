---
mode: agent
description: Progress on a change, plan, or run.
tools:
- run_in_terminal
- read_file
---
# `/spor:status`

Report the current state of in-progress SpecOrigin work.

## Usage

```
/spor:status [run-id]
```

If `run-id` is omitted, reports on the most recent run.

## Procedure

1. Resolve `run-id` (default: most recent under `.specorigin/state/runs/`).
2. Read `.specorigin/state/runs/<run-id>/plan.json` (the approved plan) and any per-action output directories.
3. Compute action statuses:
   - **pending** — output directory does not exist
   - **in_progress** — output directory exists but the skill's `Definition of Done` is not satisfied
   - **complete** — Definition of Done satisfied
   - **failed** — error file present
4. Report:
   - Run id, started-at timestamp
   - Total actions, count by status
   - Currently executing action (if any)
   - Last gate verdict (if any inline gates have fired)
   - Open clarifications (if the plan was approved with `clarifications_needed[]` carried over)
   - Path to the run summary if complete

## Notes

- This command is read-only.
- Pair with `/spor:show run <run-id>` for the full picture; `status` is the at-a-glance summary.
