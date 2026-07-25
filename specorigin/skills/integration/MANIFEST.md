# Integration-layer manifest

> **Status:** Phase A complete (3 write keystones + 6 read skills authored 2026-05-11).
> **Note:** This file is currently hand-maintained; once `build-integration-manifest.ts` exists, this will become build-generated like `specorigin/skills/MANIFEST.md`.

## By target system

### GitHub

| Skill | Operation | Direction | Idempotency | Consumes |
|---|---|---|---|---|
| `integration/github/create-issues` | Create GitHub issues from tasks | write | `keyed-by-source-id` | `dev/decompose-tasks/tasks.json` |
| `integration/github/read-issues` | Pull GitHub issues into run dir | read | `read-only` | (none) |
| `integration/github/read-prs` | Pull PRs + review threads into run dir | read | `read-only` | (none) |

Shared helper: `integration/github/client/` (auth: PAT or GitHub App; Octokit-flavored client; rate-limit via `X-RateLimit-*`).

### Jira

| Skill | Operation | Direction | Idempotency | Consumes |
|---|---|---|---|---|
| `integration/jira/create-tickets` | Create epics + stories from charter + tasks | write | `keyed-by-source-id` | `pm/charter/charter.json`, `dev/decompose-tasks/tasks.json` |
| `integration/jira/read-tickets` | Pull tickets matching JQL into run dir | read | `read-only` | (none) |
| `integration/jira/read-comments` | Pull comment threads for a ticket-key list | read | `read-only` | (none — takes `ticket_keys[]` parameter; often chained after `read-tickets`) |

Shared helper: `integration/jira/client/` (auth: Atlassian PAT / Basic auth; JQL search; ADF ↔ markdown conversion).

### Confluence

| Skill | Operation | Direction | Idempotency | Consumes |
|---|---|---|---|---|
| `integration/confluence/publish` | Publish pages (generic; batched input) | write | `keyed-by-content-hash` | Any markdown / HTML / json artifact via `publish_set[]` parameter |
| `integration/confluence/read-pages` | Pull pages matching CQL / space / id list | read | `read-only` | (none) |
| `integration/confluence/read-attachments` | Download page attachments (PDFs, Docs, etc.) | read | `read-only` | (none — takes `page_ids[]` or `space_key`) |

Shared helper: `integration/confluence/client/` (shares Atlassian auth with Jira; storage ↔ markdown conversion; attachment helper).

## Read vs write contract

**Write skills** (`emits_external: true`):
- Mandatory idempotency strategy (source-id / content-hash / natural-key).
- `dry_run: true` default on first invocation.
- Manifest records every external operation's outcome (`created` / `exists` / `updated` / `failed`).
- 5 meta-enforced safety defaults on top of skill-side safety (see orchestrator §Integration-layer dispatch).

**Read skills** (`emits_external: false`, `idempotency: read-only`):
- No external side effects; no `dry_run` needed.
- Pull data into `.specorigin/state/runs/<run-id>/integration/<target>/<skill>/data/...` (provenance: each read is a point-in-time snapshot).
- Manifest records the query parameters + result counts + rate-limit observations as a provenance trail.
- `max_results` / `max_files` / `max_file_size_mb` caps replace the write-side `max_operations` safety.
- Downstream skills (`re/extract-requirements`, `re/reverse-engineering`, `pm/risk-register`) consume the run-dir data as input alongside user-uploaded sources.

## Phase B/C roadmap

Phase B integration skills (after integration.planner ships):
- `integration/github/open-prs` — open PRs from Wave B emit-* output
- `integration/github/push-workflows` — push CI workflow YAML + CODEOWNERS
- `integration/github/sync-labels` — sync label set from policies
- `integration/github/publish-releases` — draft releases from pm/schedule milestones
- `integration/github/read-releases` — pull release notes for pm/decision-log reconstruction
- `integration/jira/sync-burndown` — sync sprints + story points from pm/schedule
- `integration/jira/push-risks` — create Risk-type issues from pm/risk-register
- `integration/jira/link-adrs` — add remote-link to ADR Confluence pages
- `integration/jira/read-sprints` — pull sprint history for pm/schedule reconstruction
- `integration/confluence/publish-adrs` — one page per ADR (composition over `publish`)
- `integration/confluence/publish-architecture` — bundle Wave A renders into multi-section page
- `integration/confluence/read-space` — pull whole-space catalog for orientation

Phase C — Linear (alt-Jira), Figma (publish wireframe / clickdummy renders), additional targets per demand.
