# Integration-layer manifest

> **Status:** Phase A — first three integration skills authored 2026-05-11.
> **Note:** This file is currently hand-maintained; once `build-integration-manifest.ts` exists (per ADR-007 Phase B), this will become build-generated like `.specorigin/skills/MANIFEST.md`.

## By target system

### GitHub

| Skill | Operation | Idempotency | Consumes |
|---|---|---|---|
| `integration/github/create-issues` | Create GitHub issues from tasks | `keyed-by-source-id` | `dev/decompose-tasks/tasks.json` |

Shared helper: `integration/github/client/` (auth: PAT or GitHub App; Octokit-flavored client; rate-limit via `X-RateLimit-*`).

### Jira

| Skill | Operation | Idempotency | Consumes |
|---|---|---|---|
| `integration/jira/create-tickets` | Create epics + stories from charter + tasks | `keyed-by-source-id` | `pm/charter/charter.json`, `dev/decompose-tasks/tasks.json` |

Shared helper: `integration/jira/client/` (auth: Atlassian PAT / Basic auth; JQL search for idempotency lookups via custom-field `spor-source-id`).

### Confluence

| Skill | Operation | Idempotency | Consumes |
|---|---|---|---|
| `integration/confluence/publish` | Publish pages (generic; batched input) | `keyed-by-content-hash` | Any markdown / HTML / json artifact via `publish_set[]` parameter |

Shared helper: `integration/confluence/client/` (shares Atlassian auth with Jira; storage-format conversion; attachment helper).

## Phase B/C roadmap (per ADR-007 §Adoption plan)

Phase B integration skills (after integration.planner ships):
- `integration/github/open-prs` — open PRs from Wave B emit-* output
- `integration/github/push-workflows` — push CI workflow YAML + CODEOWNERS
- `integration/github/sync-labels` — sync label set from policies
- `integration/github/publish-releases` — draft releases from pm/schedule milestones
- `integration/jira/sync-burndown` — sync sprints + story points from pm/schedule
- `integration/jira/push-risks` — create Risk-type issues from pm/risk-register
- `integration/jira/link-adrs` — add remote-link to ADR Confluence pages
- `integration/confluence/publish-adrs` — one page per ADR (composition over `publish`)
- `integration/confluence/publish-architecture` — bundle Wave A renders into multi-section page

Phase C — Linear (alt-Jira), Figma (publish wireframe / clickdummy renders), additional targets per demand.
