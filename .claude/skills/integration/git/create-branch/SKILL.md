---
name: integration-git-create-branch
description: Create (or reuse) the run's specorigin/<run-id> work branch in the target repo. First step of every governed workspace write.
metadata:
  canonical_name: integration/git/create-branch
  layer: integration
  target_system: git
  consumes: []
  consumes_helper: git/client
  emits_external: true
  idempotency: keyed-by-source-id
  audit_trail: required
  produces:
  - integration/git/create-branch/manifest.json
  kind: capability
  exec: llm
---
# `integration/git/create-branch`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## When to Use

First action of any workspace-write chain (ADR-010 D3): establish the namespace branch all subsequent commits and the PR ride on. Idempotent — an existing branch is reused (`skipped`), so re-runs after partial failure are safe.

## Prerequisites

- `parameters.workspace_root` — the target repo (from `resolve-roots.ts`).
- `parameters.run_id` — active run id; the branch is `specorigin/<run-id>` (source-id idempotency key).
- `parameters.dry_run` (default `true`) — enumerate without touching the repo.
- `parameters.base_branch` (default from `project.yaml integrations.git.base_branch`, else `main`).

## Skill Execution

1. `npx tsx <framework-root>/specorigin/skills/integration/git/client/git-client.ts ensure-branch --target <workspace_root> --branch specorigin/<run-id> --base <base_branch> [--dry-run]`
2. Collect the manifest record; append a ledger entry via `scripts/append-integration-ledger.ts` (live writes carry the `approval` block per ADR-007).

## Outputs

| Artifact | Path |
|---|---|
| Operation manifest | `<run-dir>/integration/git/create-branch/manifest.json` |

## Error Handling

`failed` record (namespace violation, missing base) → surface to the operator; no silent retry (`max_attempts: 1`).

## Definition of Done

Manifest records exactly one operation with outcome `created`, `skipped`, or `planned`; ledger appended for live writes.
