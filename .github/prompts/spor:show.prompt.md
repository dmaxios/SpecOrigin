---
mode: agent
description: Inspect SpecOrigin work — at-a-glance progress of the latest run, or details of a single run, plan, artifact, or workflow.
tools:
- read_file
- run_in_terminal
---
# `/spor:show`

**Path tokens.** Prompt surfaces never hardcode data paths (ADR-010 D1). Tokens resolve via `specorigin/scripts/resolve-roots.ts` from the defaults in [`specorigin/configs/paths.yaml`](../../specorigin/configs/paths.yaml) — anchored targets map to the `.specorigin/` placement map, legacy embedded to the `data_root` layout: `<runs-root>` (all runs), `<run-dir>` (= `<runs-root>/<run-id>`), `<sources-dir>`, `<artifacts-dir>` (promoted, human-facing), `<audit-dir>` (WORM), `<archive-dir>`. `<framework-root>` is the framework repo itself (absolute; from the same resolver) — file-access references to canonical framework files are always `<framework-root>/specorigin/…`, never CWD-relative: in workbench mode the session runs in the *target*, where a bare `specorigin/` does not exist. The orchestrator resolves once at bootstrap and supplies concrete paths at dispatch. Emitted *code* is staged under `<run-dir>/<scope>/<skill-name>/` and lands in the workspace source tree only via governed integration — never under `<artifacts-dir>` or `.specorigin/`.

Render a single item under SpecOrigin's project-data layout in human-readable form.

## Usage

```
/spor:show [kind] [id] [--format text|json]
/spor:show routing [--session <id> | --all] [--limit N] [--format text|json]
```

Where `kind` matches `/spor:list` kinds (`run`, `plan`, `artifact`, `workflow`, `skill`, `planner`). With no arguments (or `run` without an id), shows the **at-a-glance progress** of the most recent run.

## Routing view

`/spor:show routing` renders the route-attribution ledger — which turns SpecOrigin handled and which the host model answered alone. Run [`scripts/show-routing.ts`](../../specorigin/scripts/show-routing.ts) and present its output; the reconciliation (several records per turn, most specific wins) is the script's job, not yours.

**On most surfaces this is the only attribution an operator ever sees.** The live statusline renders in the Claude Code terminal CLI only — not in the VS Code extension ([claude-code#55643](https://github.com/anthropics/claude-code/issues/55643)) and not in Copilot. Say so if a user asks why they see nothing live; a blank indicator there means *this surface cannot display it*, never *nothing ran*.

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
