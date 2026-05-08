---
mode: agent
description: Bootstrap SpecOrigin layout in a project (creates .specorigin/, docs/, spor/, default config).
tools:
- run_in_terminal
- create_file
- read_file
---
# `/specorigin:init`

Bootstrap SpecOrigin in the current repository.

## Procedure

1. Confirm the working directory is a git repository (or offer to `git init` if not).
2. Create the canonical layout if missing:
   - `.specorigin/{meta,planners,skills,commands/_shared,workflows,templates,configs,schemas,scripts}/`
   - `docs/{decisions,design,reference}/`
   - `spor/{sources,artifacts,runs,archive}/`
3. Write default `.specorigin/configs/specorigin.yaml` and `.specorigin/configs/project.yaml` from framework defaults, customising:
   - `project.name` (prompt user)
   - `project.description` (prompt user)
   - `data_root` (prompt; default `spor`)
4. Write a starter `.specorigin/configs/build.yaml` (tool-vocabulary mapping for the build step).
5. Print the next-step hint: run `/specorigin:plan` to start a planning session.

## Notes

- This command is idempotent: re-running on an existing layout updates only missing files; never overwrites user-edited content.
- If the user already has a `docs/` or `spor/` with content, prompt before merging.
