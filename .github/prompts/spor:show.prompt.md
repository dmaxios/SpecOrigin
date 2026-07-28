---
mode: agent
description: Inspect SpecOrigin work — at-a-glance progress of the latest run, or details of a single run, plan, artifact, or workflow.
tools:
- read_file
- run_in_terminal
---
# `/spor:show`

**Path tokens.** Prompt surfaces never hardcode data paths (ADR-010 D1). Tokens resolve via `specorigin/scripts/resolve-roots.ts` from the defaults in [`specorigin/configs/paths.yaml`](../../specorigin/configs/paths.yaml) — anchored targets map to the `.specorigin/` placement map, legacy embedded to the `data_root` layout: `<runs-root>` (all runs), `<run-dir>` (= `<runs-root>/<run-id>`), `<sources-dir>`, `<artifacts-dir>` (promoted, human-facing), `<audit-dir>` (WORM), `<archive-dir>`. `<framework-root>` is the framework repo itself (absolute; from the same resolver) — file-access references to canonical framework files are always `<framework-root>/specorigin/…`, never CWD-relative: in workbench mode the session runs in the *target*, where a bare `specorigin/` does not exist. The orchestrator resolves once at bootstrap and supplies concrete paths at dispatch. Emitted *code* is staged under `<run-dir>/<scope>/<skill-name>/` and lands in the workspace source tree only via governed integration — never under `<artifacts-dir>` or `.specorigin/`.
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

Render a single item under SpecOrigin's project-data layout in human-readable form.

## Usage

```
/spor:show [kind] [id] [--format text|json]
```

Where `kind` matches `/spor:list` kinds (`run`, `plan`, `artifact`, `workflow`, `skill`, `planner`). With no arguments (or `run` without an id), shows the **at-a-glance progress** of the most recent run.

## Procedure

0. **No id given** → progress view of the most recent run: read its `plan.json` + per-action output dirs; compute per-action status (**pending** — no output dir; **in_progress** — dir exists, `Definition of Done` unsatisfied; **complete** — DoD satisfied; **failed** — error file present); report run id, started-at, counts by status, currently executing action, last gate verdict, open clarifications, and the summary path if complete.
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
- Absorbs the former `/spor:status` (retired 2026-07-25): the no-id progress view is the old status behavior.
