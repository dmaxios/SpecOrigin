---
name: integration-git-commit-artifacts
description: Commit promoted artifacts (docs/specorigin + .specorigin evidence) onto the run's spor/ branch in the target repo. Content-keyed; identical re-runs skip.
metadata:
  canonical_name: integration/git/commit-artifacts
  layer: integration
  target_system: git
  consumes: []
  consumes_helper: git/client
  emits_external: true
  idempotency: keyed-by-content-hash
  audit_trail: required
  produces:
  - integration/git/commit-artifacts/manifest.json
  kind: capability
  exec: llm
---
# `integration/git/commit-artifacts`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## When to Use

After `spor:promote` has landed accepted artifacts in the target's `docs/specorigin/` tree: commit that surface (plus anchor evidence) onto the run's `specorigin/<run-id>` branch. Never commits outside the promoted/evidence surface; never writes on base branches.

## Prerequisites

- `parameters.workspace_root`, `parameters.run_id`, `parameters.dry_run` (default `true`).
- `parameters.paths[]` — repo-relative paths to commit; typically `docs/specorigin` and `.specorigin/audit`. The branch `specorigin/<run-id>` must exist (`integration/git/create-branch`).

## Skill Execution

1. `npx tsx <framework-root>/specorigin/skills/integration/git/client/git-client.ts commit-paths --target <workspace_root> --branch specorigin/<run-id> --paths <p1,p2> --message "specorigin: promote run <run-id>" [--dry-run]`
2. Collect the manifest record; append the ledger entry (live writes carry `approval`).

## Outputs

| Artifact | Path |
|---|---|
| Operation manifest | `<run-dir>/integration/git/commit-artifacts/manifest.json` |

## Error Handling

Empty staged diff → `skipped` (content idempotency), not an error. `failed` → surface; no silent retry.

## Definition of Done

One manifest record; outcome `created` (commit sha recorded), `skipped`, or `planned`; ledger appended for live writes.
