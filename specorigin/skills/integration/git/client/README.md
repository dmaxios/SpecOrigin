# `integration/git/client/`

Deterministic git helper for all `integration/git/*` skills. **Not a skill** (no SKILL.md); imported by sibling skills via `consumes_helper: git/client`.

The **only** path by which the framework touches a target's code tree (ADR-010 D3): everything outside the target's `.specorigin/` + `docs/specorigin/` surface goes through branch → commit → PR, never direct file emission.

## Safety invariants (enforced in code)

- **Branch namespace** — all writes operate on `specorigin/`-prefixed branches; base branches are never written directly. Out-of-namespace requests are refused with a `failed` manifest record.
- **Idempotency** — `ensure-branch` keyed by branch name (exists → `skipped`); `commit-paths` keyed by content (empty staged diff → `skipped`). Safe re-runs after partial failure per ADR-007.
- **dry-run** — enumerates the operation as a `planned` manifest record without touching the repo. Default-on at first dispatch per the orchestrator's safety defaults.
- **One manifest record per operation** on stdout; the invoking skill collects records into its `manifest.json` and appends ledger entries via `scripts/append-integration-ledger.ts`.

## Transport

Local operations use `git` directly against the target working tree. `open-pr` uses the **`gh` CLI** (same credential model as `github/client`: OS keychain via `gh auth login`; no tokens in env or manifests). No remote configured → the operation fails cleanly with a surfaced error and **no retry** (`max_attempts: 1` per integration-write policy).
