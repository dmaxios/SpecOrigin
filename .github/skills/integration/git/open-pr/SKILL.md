---
name: integration-git-open-pr
description: Open the pull request from the run's specorigin/ branch to the base branch via gh. The human merge decision stays in the target repo's review flow.
metadata:
  canonical_name: integration/git/open-pr
  layer: integration
  target_system: git
  consumes: []
  consumes_helper: git/client
  emits_external: true
  idempotency: upsert-by-natural-key
  audit_trail: required
  produces:
  - integration/git/open-pr/manifest.json
  kind: capability
  exec: llm
---
# `integration/git/open-pr`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## When to Use

Final step of the workspace-write chain: raise `specorigin/<run-id>` → base as a PR. The framework never merges — landing the change is the target repo's own review decision (JUDGE beyond JUDGE).

## Prerequisites

- `parameters.workspace_root`, `parameters.run_id`, `parameters.dry_run` (default `true`).
- Commits present on `specorigin/<run-id>`; a configured remote + `gh auth` on the operator workstation.

## Skill Execution

1. `npx tsx <framework-root>/specorigin/skills/integration/git/client/git-client.ts open-pr --target <workspace_root> --branch specorigin/<run-id> --title "SpecOrigin: run <run-id>" --base <base_branch> [--dry-run]`
2. Collect the manifest record; append the ledger entry (live writes carry `approval`).

## Outputs

| Artifact | Path |
|---|---|
| Operation manifest | `<run-dir>/integration/git/open-pr/manifest.json` |

## Error Handling

No remote / auth failure → `failed` record surfaced to the operator; no silent retry. An already-open PR for the branch is the natural key — treat as `skipped`.

## Definition of Done

One manifest record; outcome `created` (PR URL in detail), `skipped`, or `planned`; ledger appended for live writes.
