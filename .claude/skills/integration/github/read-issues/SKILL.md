---
name: integration-github-read-issues
description: Pull GitHub issues (filtered by state / labels / milestone / assignee / since) into the run dir. Read-only — no external writes. Provenance manifest records query parameters + each issue's id + URL + read timestamp.
metadata:
  canonical_name: integration/github/read-issues
  layer: integration
  target_system: github
  consumes: []
  consumes_helper: github/client
  emits_external: false
  idempotency: read-only
  audit_trail: required
  produces:
  - integration/github/read-issues/data/issues.json
  kind: capability
  exec: llm
---
# `integration/github/read-issues`

## When to Use

Use this skill to **pull GitHub issues** from a repository into the run dir, where downstream skills (typically `re/reverse-engineering`, `re/extract-requirements`, or `pm/risk-register`) can consume them as input. Reads are *augmentation* for brownfield projects: existing issues describe bugs / features / requests the team has already articulated; the framework re-uses them rather than asking the user to re-state.

Position: anytime; no upstream artifact dependency. Operator-invoked manually, or by the integration.planner when scope-planners signal a read-input need.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.query` (optional) — issue filter:
  ```json
  {
    "state": "open" | "closed" | "all",
    "labels": ["bug", "needs-triage"],
    "assignee": "octocat",
    "milestone": "v1.0",
    "since": "2026-01-01T00:00:00Z",
    "creator": "octocat",
    "mentioned": "octocat"
  }
  ```
  Default: `{ "state": "open" }`.
- `parameters.max_results` (optional; default `500`) — safety cap on issues pulled. Pagination handled transparently by the client.
- `parameters.include_comments` (optional; default `false`) — when `true`, fetch each issue's comments inline. **Adds N+1 API calls** — use sparingly; prefer `read-issues` standalone + a separate run reading specific issues' comments via direct API.
- Env: `GITHUB_REPOSITORY="owner/repo"` (auth via `gh` CLI; see `../client/README.md`).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Operations

1. **Construct query** from `parameters.query` — translate to GitHub REST `/repos/{owner}/{repo}/issues` parameters.
2. **Paginated fetch** via `client.issues.list` — fetch pages of 100 until `max_results` reached or no more pages. Client transparently honors `X-RateLimit-*` headers; pauses on rate-limit; records remaining quota in manifest.
3. **Filter out pull requests** — GitHub's issues API returns both issues + PRs; PRs are read by `read-prs` instead. Drop entries with `pull_request` key set.
4. **Optional comments** — when `include_comments: true`, for each issue call `client.issues.listComments({ issue_number })` and attach to the issue object.
5. **Write data** — emit `data/issues.json` as an array of full issue objects (id, number, title, body, labels, assignees, state, created_at, updated_at, milestone, html_url, plus `comments` array when included).
6. **Record outcome** in `manifest.json` with the query + result counts + rate-limit observations + the data path.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Provenance manifest | `<run-dir>/integration/github/read-issues/manifest.json`         |
| Human summary       | `<run-dir>/integration/github/read-issues/summary.md`            |
| Pulled data         | `<run-dir>/integration/github/read-issues/data/issues.json`      |

**Manifest shape**:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "integration",
  "skill": "integration/github/read-issues",
  "target_system": "github",
  "repository": "owner/repo",
  "operation": "read",
  "query": { "state": "open", "labels": ["bug"] },
  "result": {
    "total_count": 42,
    "pages_fetched": 1,
    "data_path": "<run-dir>/integration/github/read-issues/data/issues.json",
    "rate_limit_remaining_at_end": 4998,
    "truncated_at_max_results": false
  },
  "summary": { "read": 42, "failed": 0, "skipped": 0 }
}
```

## Idempotency

`read-only` — reads have no external side effects. Re-running with the same query yields a snapshot at the new read time; manifests are timestamped so consumers can detect staleness. The skill does NOT compare current vs prior runs (that's a higher-level concern).

## Auth + rate-limit

Handled by `../client/`. The client pauses on rate-limit exhaustion + records remaining quota; the skill emits the final quota in the manifest so operators can plan large reads.

## Quality gates

- **query_well_formed_check** — `parameters.query` validates against GitHub REST filter schema; unknown keys flagged
- **secret_hygiene_check** — no token / app key leaked into manifest or summary or `data/issues.json`
- **rate_limit_check** — if remaining quota at end < 100, emit a warning in summary (next read may fail)
- **truncation_disclosure** — when `truncated_at_max_results: true`, warn in summary (some matching issues were dropped)

## Definition of Done

1. Pre-conditions verified (env vars; repository accessible)
2. Query constructed + paginated fetch performed
3. PRs filtered out
4. `data/issues.json` emitted
5. Manifest records query + counts + rate-limit + truncation status
6. `summary.md` ≤ 200 words; no secrets
7. Quality gates ran

## Limitations

- **No reaction / project-column data.** The skill pulls issue bodies + labels + assignees; emoji reactions and project-board columns require separate API calls (deferred to demand).
- **No deletion mirroring.** When an issue is deleted on GitHub, it disappears from subsequent reads but is not flagged. Compare manifests across runs to detect drops.
