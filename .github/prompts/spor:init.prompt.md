---
mode: agent
description: Bootstrap SpecOrigin layout in a project (creates specorigin/, docs/, spor/, default config).
tools:
- run_in_terminal
- create_file
- read_file
---
# `/spor:init`

Bootstrap SpecOrigin in the current repository.


## Separated targets (workbench mode, ADR-010)

When initializing a target that is NOT this framework repo, do not materialize the framework — create only the **target anchor**, and only with explicit user consent:

```bash
npx tsx specorigin/scripts/bootstrap-anchor.ts <target-dir> --yes
```

Creates `.specorigin/` (declaration + framework pin + `audit/` + `state/{runs,archive}/`) and `docs/specorigin/sources/`. Without `--yes` the script refuses and creates nothing — never bootstrap as a silent side effect of being pointed at a repo.

## Procedure

1. Confirm the working directory is a git repository (or offer to `git init` if not).
2. Create the canonical layout if missing:
   - `specorigin/{meta,planners,skills,commands,workflows,templates,configs,schemas,scripts}/`
   - `docs/{decisions,design,reference}/`
   - `spor/{sources,artifacts,runs,archive}/`
3. Write default `specorigin/configs/specorigin.yaml` and `specorigin/configs/project.yaml` from framework defaults, customising:
   - `project.name` (prompt user)
   - `project.description` (prompt user)
   - `data_root` (prompt; default `spor`)
4. Write a starter `specorigin/configs/build.yaml` (tool-vocabulary mapping for the build step).
5. Print the next-step hint: run `/spor:plan` to start a planning session.

## Notes

- This command is idempotent: re-running on an existing layout updates only missing files; never overwrites user-edited content.
- If the user already has a `docs/` or `spor/` with content, prompt before merging.
