---
name: integration-github-create-issues
description: Create GitHub issues from dev/decompose-tasks (one issue per task; labels + milestone linkage). First integration-layer keystone.
metadata:
  canonical_name: integration/github/create-issues
  layer: integration
  target_system: github
  consumes:
  - dev/decompose-tasks/tasks.json
  - pm/schedule/schedule.json
  - dev/code-review-policy/policy.json
  consumes_helper: github/client
  emits_external: true
  idempotency: keyed-by-source-id
  audit_trail: required
  produces:
  - integration/github/create-issues/manifest.json
  kind: capability
  exec: llm
---
# `integration/github/create-issues`

## When to Use

Use this skill to **create GitHub issues** from the project's task decomposition — one issue per task in `dev/decompose-tasks/tasks.json`, with labels derived from `target_type` + policy tags + milestone linkage from `pm/schedule`. This is the **first integration-layer keystone**; it establishes the contract that the other targets follow.

Position: after `dev/decompose-tasks` (the spec output) and optionally after `pm/schedule` (for milestone linkage). Operator-invoked manually until the integration.planner ships in Phase B.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.dry_run` (optional; default `false`) — when `true`, the skill enumerates the planned operations into the manifest but performs no external API calls. Recommended for first runs.
- `parameters.max_operations` (optional; default `200`) — safety cap on external writes per run. If `tasks.json` has more tasks than this cap, the skill processes the first N (sorted by task id) and records the rest as `skipped: cap_exceeded`.
- Env: `GITHUB_REPOSITORY="owner/repo"` (auth is handled by the `gh` CLI after `gh auth login` — see `../client/README.md` for setup).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Operations

For every task in `tasks.json`:

1. **Idempotency lookup** — call `client.search.issuesAndPullRequests` with query:
   ```
   repo:<owner>/<repo> is:issue label:"spor-task:<task-id>"
   ```
   The `spor-task:<task-id>` label is the idempotency key. Lookup returns: existing issue (→ `status: exists`) or none (→ proceed to create).
2. **Create issue** (when not existing) via `client.issues.create`:
   - **Title**: task summary (truncated to GitHub's 256-char cap if needed).
   - **Body**: structured markdown with sections:
     - `## Acceptance criteria` (from task's linked criteria ids, resolved against `qa/acceptance-criteria/criteria.json` when present)
     - `## Source artifacts` (links back to `<run-dir>/...` paths)
     - `## Definition of Done` (from task's `definition_of_done` field)
     - `<details><summary>Metadata</summary>` block with task id, target_type, estimate, source-run-id
   - **Labels**:
     - `spor-task:<task-id>` — idempotency key (mandatory).
     - `target:<target_type>` — one of `api`, `view`, `ui`, `business-logic`, `data-access`, `worker`, `state`, `lib`.
     - `priority:<task.priority>` — when set on the task.
     - Policy-driven labels from `dev/code-review-policy.labels[]` (e.g. `needs-review`).
   - **Assignees** (optional): when `tasks.json` carries `owner_github_handle`, assign; otherwise leave unassigned.
   - **Milestone**: when `pm/schedule.json` links the task to a milestone with a `github_milestone_id`, set it.
3. **Update issue** (when existing but body content has drifted) — call `client.issues.update`. The skill compares the existing body's `<!-- spor-source-hash: ... -->` comment against the new content's hash; on mismatch, update and record `status: updated`; on match, record `status: exists`.
4. **Record outcome** in `manifest.json`.

## Idempotency strategy

`keyed-by-source-id` — the task id from `tasks.json` is the stable identity. The label `spor-task:<task-id>` carries the key on the GitHub side; lookup is via the search API. The skill **never** uses the issue number to look up (numbers are GitHub-assigned and unstable across rename scenarios); the label is canonical.

## Auth + rate-limit

Handled by `../client/`. See `integration/github/client/README.md` for env-var setup, PAT scopes, and the rate-limit contract.

## Partial-success

The skill continue on per-task failure; record `status: failed` with `error.reason` (`{ status_code, message }`); emit non-zero exit when any failure occurred. Re-runs with the same `tasks.json` retry only the failed ones (idempotency keys skip the successes).

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Audit manifest     | `<run-dir>/integration/github/create-issues/manifest.json`        |
| Human summary      | `<run-dir>/integration/github/create-issues/summary.md`           |

**Manifest shape**:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "integration",
  "skill": "integration/github/create-issues",
  "target_system": "github",
  "repository": "owner/repo",
  "operations": [
    {
      "type": "create_issue",
      "idempotency_key": "spor-task:T0001",
      "source_artifact_ref": "<run-dir>/dev/decompose-tasks/tasks.json#T0001",
      "params": { "title": "...", "labels": [...] },
      "result": { "status": "created", "id": "42", "url": "https://github.com/owner/repo/issues/42" }
    }
  ],
  "summary": { "created": N, "exists": N, "updated": N, "failed": N, "skipped": N }
}
```

**Summary** (`summary.md`) — ≤ 200 words, lists totals + every `failed` operation with reason. No tokens or PII appear in summary.

## Quality gates

- **operation_coverage_check** — every task in `tasks.json` (up to `max_operations`) has a corresponding manifest entry; counts add up (`tasks_count == created + exists + updated + failed + skipped`).
- **idempotency_label_check** — every `create` / `update` operation included the `spor-task:<task-id>` label in params.
- **secret_hygiene_check** — no Authorization header, no PAT, no email leaked into manifest or summary.
- **partial_success_check** — when any operation failed, the skill emits non-zero exit code; when all succeeded, zero.

## Definition of Done

1. Pre-conditions verified (env vars set; `tasks.json` resolvable; `client/` helper imported).
2. Per-task idempotency lookup performed before create.
3. Each task produces exactly one operation entry in manifest.
4. Labels include the canonical `spor-task:<id>` plus target-type + policy labels.
5. Milestone linkage applied when `pm/schedule` declares one.
6. `summary.md` ≤ 200 words; no secrets.
7. Quality gates ran.
8. Exit code reflects partial-success state.

## Limitations + future work

- **No issue body re-render below the `<details>` Metadata block.** Manual edits to the issue body *outside* the framework-emitted regions are preserved (the skill diffs only the framework-owned region). The framework-owned region is the body up to `<!-- spor-edit-boundary -->`; below that marker, the skill never overwrites. (Implementing this requires more body parsing than the keystone needs; tracked for Phase B.)
- **No issue closure on task removal.** When a task disappears from `tasks.json`, the corresponding issue is left open — closure is a destructive operation and warrants explicit operator confirmation (out of scope for Phase A).
- **No cross-link to PRs.** When `integration/github/open-prs` ships (Phase B), PRs created from emit-* output will reference their parent issue by URL; this skill does not currently emit that linkage.

These are intentional Phase A limitations; the contract is sound for the keystone scope.
