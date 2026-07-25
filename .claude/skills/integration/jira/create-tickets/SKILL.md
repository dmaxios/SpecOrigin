---
name: integration-jira-create-tickets
description: Create Jira epics (from pm/charter sections) + stories (from dev/decompose-tasks), with epic→story linkage. Phase A keystone.
metadata:
  canonical_name: integration/jira/create-tickets
  layer: integration
  target_system: jira
  consumes:
  - pm/charter/charter.json
  - dev/decompose-tasks/tasks.json
  - pm/schedule/schedule.json
  consumes_helper: jira/client
  emits_external: true
  idempotency: keyed-by-source-id
  audit_trail: required
  produces:
  - integration/jira/create-tickets/manifest.json
  kind: capability
  exec: llm
---
# `integration/jira/create-tickets`

## When to Use

Use this skill to **create Jira epics + stories** from the project's charter and task decomposition. Epics map to charter sections / workstreams; stories map to tasks; each story is linked to its parent epic. 

Position: after `pm/charter` + `dev/decompose-tasks` (mandatory) and optionally `pm/schedule` (for sprint / fix-version assignment). Operator-invoked manually until integration.planner ships.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.dry_run` (optional; default `false`) — enumerate planned operations without API calls. Strongly recommended for first runs (Jira creates are harder to undo than GitHub issues).
- `parameters.max_operations` (optional; default `200`) — safety cap.
- `parameters.project_key` (optional; defaults to `integrations.jira.project_key` from `<framework-root>/specorigin/configs/project.yaml`) — target Jira project.
- Config: `integrations.jira.{base_url, project_key, source_id_field}` in `<framework-root>/specorigin/configs/project.yaml`. Auth handled by the Atlassian Remote MCP Server (one-time OAuth; see `../client/README.md`).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Operations

The skill processes in two passes — epics first (so stories can reference them), then stories.

### Pass 1 — Epics from charter

For every charter section in `charter.json.workstreams[]` (or equivalent grouping):

1. **Idempotency lookup** — `client.lookupBySourceId(project_key, "charter-section:<section-id>")` → existing epic key or null.
2. **Create epic** (when none) via `client.issue.create`:
   - `issueType: "Epic"`
   - `summary`: section title
   - `description`: ADF from markdown — section goal + scope + success criteria from charter
   - `customFields[<source_id_field>] = "charter-section:<section-id>"` (idempotency key)
   - `labels`: `spor-managed`, `spor-source-run:<run-id>`
3. **Update epic** when existing but content drifted (compare `description` hash via embedded `<!-- spor-source-hash -->` comment in description; on mismatch, update and record `status: updated`).
4. Record outcome.

### Pass 2 — Stories from tasks

For every task in `tasks.json`:

1. **Idempotency lookup** — `client.lookupBySourceId(project_key, "task:<task-id>")` → existing story key or null.
2. **Resolve parent epic** — look up the epic created in Pass 1 by the task's `charter_section_id`; fall back to "no parent" when unmappable (logged as warning).
3. **Create story** (when none) via `client.issue.create`:
   - `issueType: "Story"` (or `"Task"` when configured; respect project's preferred default)
   - `summary`: task summary
   - `description`: ADF from markdown — acceptance criteria, source-artifact refs, DoD
   - `parentKey`: the epic key from Pass 1 (Jira Cloud uses `parent` field for new-style epic linkage; Server uses `Epic Link` custom field — client abstracts both)
   - `customFields[<source_id_field>] = "task:<task-id>"`
   - `labels`: `spor-managed`, `spor-target:<target_type>`, plus policy labels from `dev/code-review-policy`
   - `fixVersion` (optional): when `pm/schedule` links the task to a release version, set it
   - `assignee` (optional): when `tasks.json` carries `owner_jira_account_id`, set; otherwise unassigned
4. **Update story** on drift (same hash mechanism as epics).
5. Record outcome.

## Idempotency strategy

`keyed-by-source-id` via the `<source_id_field>` custom field. The source-id pattern:

- Epics: `charter-section:<section-id>`
- Stories: `task:<task-id>`

JQL lookup (handled by client):
```
project = <KEY> AND "SpecOrigin Source ID" = "<source-id>"
```

This is more robust than encoding the id in the summary (which operators routinely edit). Custom field is searchable + indexed in Jira.

## Auth + rate-limit + ADF conversion

All handled by `../client/`. See `integration/jira/client/README.md` for setup, JQL helper contract, and the markdown → ADF converter sibling skills use for description bodies.

## Partial-success

Per the integration contract. The two-pass design means a Pass-1 failure (epic create) can leave Pass-2 unable to set `parentKey` for stories in that section. Behavior: log the missing-parent warning, create the story without a parent, mark the operation `status: created_partial` (a partial-success variant). Re-running picks up the failed epic in Pass 1 and the planner sees the orphaned stories on Pass 2 idempotency lookup → updates their parent via `client.issue.update`.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Audit manifest     | `<run-dir>/integration/jira/create-tickets/manifest.json`         |
| Human summary      | `<run-dir>/integration/jira/create-tickets/summary.md`            |

**Manifest shape**: per-operation `result.status` values: `created` | `exists` | `updated` | `created_partial` (story without parent) | `failed` | `skipped`.

## Quality gates

- **operation_coverage_check** — every charter section has an epic operation; every task has a story operation.
- **parent_linkage_check** — every story whose task references a `charter_section_id` is linked to its parent epic (or recorded as `created_partial` with rationale).
- **idempotency_field_check** — every create / update operation set `customFields[<source_id_field>]`.
- **secret_hygiene_check** — no token / email / PAT leaked into manifest or summary.
- **partial_success_check** — non-zero exit on any `failed`; `created_partial` does NOT trigger non-zero (it's a recoverable degradation; re-run fixes it).

## Definition of Done

1. Pre-conditions verified (env vars; custom-field configured; charter + tasks resolvable).
2. Pass 1: epics created / updated; idempotency lookups performed.
3. Pass 2: stories created / updated; parent-linkage applied where possible.
4. Manifest covers every charter section + every task.
5. `summary.md` ≤ 200 words; no secrets.
6. Quality gates ran.
7. Exit code reflects state.

## Limitations + future work

- **No deletion on task removal.** Removed tasks leave open stories. Sweep is operator's call (out of scope).
- **No issue-type customization.** Skill creates `Epic` + `Story`; projects using custom hierarchies (Initiative → Epic → Story) need a Phase B parametrization.
- **ADF lossy from advanced markdown.** Footnotes, math, embedded HTML degrade; client emits warnings into the manifest.
- **No sprint assignment.** `pm/schedule` sprint linkage is Phase B (`integration/jira/sync-burndown`).
- **No remote-link to ADRs.** Cross-link to Confluence ADR pages is `integration/jira/link-adrs` (Phase B).

The keystone establishes the per-source-id idempotency pattern and the two-pass hierarchy create — enough for Phase A's contract proof.
