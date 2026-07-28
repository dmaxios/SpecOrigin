---
mode: agent
description: Bootstrap SpecOrigin layout in a project (embedded framework copy, or the .specorigin/ target anchor for separated targets).
tools:
- run_in_terminal
- create_file
- read_file
---
# `/spor:init`

**Route attribution (ADR-019).** Announce what answered, once per turn, before anything else:

```
▸ [SpecOrigin] · governed · re/plan → 6 actions · run 20260728-141203-inventory-api
▸ [SpecOrigin] · operational · spor:show
▸ [Native AI] · no SpecOrigin skill covers this · ungoverned
```

| Class | Announce it when | Cite |
| --- | --- | --- |
| `governed` | a plan was approved and dispatched | the primary planner + run id |
| `operational` | a `spor:*` command ran — tooling, no methodology | the command |
| `native` | you declined to dispatch (see *Declining to dispatch*) | the reason |

`standalone` is recorded by the skill, not here. `degraded` is reserved until [ADR-014](../../docs/decisions/ADR-014-dependency-modes-and-coverage.md) lands, so **a run with unsatisfied soft edges currently announces as `governed`** — say so if it matters to the reader.

Record every announced turn: `npx tsx <framework-root>/specorigin/scripts/append-routing-ledger.ts <record.json> --audit-dir <audit-dir>`.

**Banner and record are written together or neither is.** A banner naming a run id whose run-dir does not exist is a claim with nothing behind it; a routed turn with no record is indistinguishable from an unrouted one, which is the whole inference the ledger exists to support. **One banner per turn, never per action** — PLAN & APPROVE already itemizes the actions.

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
   - `.specorigin/{audit,state/{runs,archive}}/` + `docs/specorigin/sources/` (the ADR-010 placement map)
3. Write default `specorigin/configs/specorigin.yaml` and `specorigin/configs/project.yaml` from framework defaults, customising:
   - `project.name` (prompt user)
   - `project.description` (prompt user)
   - `data_root` (prompt; default `spor`)
4. Write a starter `specorigin/configs/build.yaml` (tool-vocabulary mapping for the build step).
5. Print the next-step hint: run `/spor:plan` to start a planning session.

## Notes

- This command is idempotent: re-running on an existing layout updates only missing files; never overwrites user-edited content.
- If the user already has a `docs/` or `.specorigin/` with content, prompt before merging.
