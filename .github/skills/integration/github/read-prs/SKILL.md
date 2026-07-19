---
name: integration-github-read-prs
description: Pull GitHub pull requests (filtered by state / base / head / since) including PR body + review comments. Read-only. PR descriptions + review threads carry decision rationale that's primary input for re/reverse-engineering on brownfield projects.
metadata:
  canonical_name: integration/github/read-prs
  layer: integration
  target_system: github
  consumes: []
  consumes_helper: github/client
  emits_external: false
  idempotency: read-only
  audit_trail: required
  produces:
  - integration/github/read-prs/data/prs.json
  kind: capability
  exec: llm
---
# `integration/github/read-prs`

## When to Use

Use this skill to **pull GitHub pull requests** + their review threads into the run dir. PRs carry the "why" behind code changes — decision rationale, design alternatives considered, reviewer pushback, post-merge notes. This is high-value source material for `re/reverse-engineering` on brownfield projects where the codebase exists but the docs don't.

Position: anytime; no upstream artifact dependency. Typically followed by `re/reverse-engineering` consuming the pulled PRs as additional context alongside the source tree.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.query` (optional) — PR filter:
  ```json
  {
    "state": "open" | "closed" | "merged" | "all",
    "base": "main",
    "head": "owner:feature-branch",
    "since": "2026-01-01T00:00:00Z",
    "sort": "created" | "updated" | "popularity" | "long-running"
  }
  ```
  Default: `{ "state": "merged", "sort": "updated" }`.
- `parameters.max_results` (optional; default `200`) — safety cap on PRs pulled.
- `parameters.include_reviews` (optional; default `true`) — pull each PR's review comments. Adds N API calls — disable when only PR bodies are needed.
- `parameters.include_diff_stats` (optional; default `false`) — pull the PR's diff stats (files-changed, additions, deletions). Useful for reverse-engineering scope analysis; off by default to save quota.
- Env: `GITHUB_REPOSITORY="owner/repo"` (auth via `gh` CLI; see `../client/README.md`).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Operations

1. **Construct query** from `parameters.query` — translate to GitHub REST `/repos/{owner}/{repo}/pulls` parameters.
2. **Paginated fetch** via `client.pulls.list` — pages of 100 until `max_results` or no more pages.
3. **Per PR** (when `include_reviews: true`):
   - Fetch reviews via `client.pulls.listReviews({ pull_number })`
   - Fetch review comments via `client.pulls.listReviewComments({ pull_number })`
   - Fetch issue comments (PR-thread comments) via `client.issues.listComments({ issue_number })`
   - Merge into the PR object as `reviews[]` + `review_comments[]` + `issue_comments[]`
4. **Per PR** (when `include_diff_stats: true`):
   - Fetch via `client.pulls.get({ pull_number })` to capture `additions` / `deletions` / `changed_files` / `commits` counts
5. **Write data** — emit `data/prs.json` as an array of enriched PR objects.
6. **Record outcome** in manifest with query + result counts + rate-limit observations.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Provenance manifest | `<run-dir>/integration/github/read-prs/manifest.json`            |
| Human summary       | `<run-dir>/integration/github/read-prs/summary.md`               |
| Pulled data         | `<run-dir>/integration/github/read-prs/data/prs.json`            |

Manifest shape parallels `github/read-issues` with `target_system: github` + `operation: "read"`. Each entry records the PR number, title, head/base refs, merge state, plus aggregated counts (`reviews_count`, `review_comments_count`, `issue_comments_count`).

## Idempotency

`read-only`. Re-runs produce a fresh snapshot.

## Auth + rate-limit

Per `../client/`. Note: reading N PRs with reviews + comments costs ~3N API calls. For repos with 1000+ PRs, expect rate-limit pauses. Use `since` to delta-fetch.

## Quality gates

- **query_well_formed_check** — query validates against PR list filter schema
- **secret_hygiene_check** — no token / app key leaked
- **rate_limit_check** — warn in summary when quota at end < 100
- **truncation_disclosure** — warn when `truncated_at_max_results: true`
- **review_completeness_check** — when `include_reviews: true`, every fetched PR has `reviews[]`, `review_comments[]`, `issue_comments[]` arrays (may be empty) — partial-fetch failures recorded per PR

## Definition of Done

1. Pre-conditions verified
2. Query constructed + paginated fetch performed
3. Review threads pulled when `include_reviews: true`
4. Diff stats pulled when `include_diff_stats: true`
5. `data/prs.json` emitted
6. Manifest records query + counts + rate-limit + per-PR enrichment status
7. `summary.md` ≤ 200 words; no secrets
8. Quality gates ran

## Limitations

- **No diff body.** Full diff content is large and rarely needed; the skill records counts only. Downstream consumers fetch full diffs directly when warranted.
- **No CI status.** Workflow run results require separate API calls (`actions.listWorkflowRunsForRepo`) — out of scope for this skill.
