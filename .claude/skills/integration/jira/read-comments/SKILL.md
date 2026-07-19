---
name: integration-jira-read-comments
description: Pull Jira comment threads for a set of ticket keys into the run dir. Read-only. Ticket bodies state what; comments state why — carries the unwritten context useful for re/extract-requirements on brownfield Jira-driven projects.
metadata:
  canonical_name: integration/jira/read-comments
  layer: integration
  target_system: jira
  consumes: []
  consumes_helper: jira/client
  emits_external: false
  idempotency: read-only
  audit_trail: required
  produces:
  - integration/jira/read-comments/data/comments-by-ticket.json
  kind: capability
  exec: llm
---
# `integration/jira/read-comments`

## When to Use

Use this skill to **pull comment threads** for a set of Jira tickets. Ticket bodies describe *what* needs to be done; comment threads describe *why* — design discussions, alternatives considered, reviewer pushback, post-implementation retros. This is high-value source for `re/extract-requirements` reverse-engineering scenarios.

Position: typically after `jira/read-tickets` (which produces the ticket-key list to read comments for) or invoked directly with a specific ticket-key list.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.ticket_keys[]` (**required**) — list of Jira issue keys (e.g. `["PROJ-100", "PROJ-101", "PROJ-150"]`). Source the list from a prior `read-tickets` run's data file OR pass explicitly.
- `parameters.max_comments_per_ticket` (optional; default `100`) — safety cap per ticket. Most tickets have <20 comments; the cap protects against runaway threads.
- `parameters.since` (optional) — ISO timestamp; only return comments created/updated since this point. Useful for delta reads.
- Config: `integrations.jira.base_url` in `specorigin/configs/project.yaml`. Auth via the Atlassian Remote MCP Server (see `../client/README.md`).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Operations

1. **Per ticket key**, call `client.issue.getComments({ key, maxResults, startAt })`.
2. **Paginated fetch** when comments > 100 per ticket — Jira paginates at 100; client continues until per-ticket cap or no more.
3. **ADF → markdown conversion** for each comment body — same converter as `read-tickets`.
4. **Filter by `since`** (when provided) — drop comments older than the timestamp at the client side (Jira's API doesn't support comment-level since filtering directly).
5. **Write data** — emit `data/comments-by-ticket.json` as an object keyed by ticket key, each value is the array of comments with `author`, `created`, `updated`, `body_markdown`, `body_adf` (raw), `visibility` (if restricted).
6. **Record outcome** in manifest with the ticket-key list + counts per ticket + rate-limit observations.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Provenance manifest | `<run-dir>/integration/jira/read-comments/manifest.json`         |
| Human summary       | `<run-dir>/integration/jira/read-comments/summary.md`            |
| Pulled data         | `<run-dir>/integration/jira/read-comments/data/comments-by-ticket.json` |

Manifest records per-ticket comment counts + total + rate-limit at end + any per-ticket fetch failures.

## Idempotency

`read-only`. Re-runs at later timestamps produce updated snapshots.

## Quality gates

- **ticket_list_non_empty** — `ticket_keys[]` non-empty
- **per_ticket_fetch_success_check** — record any per-ticket failures (e.g. permission-denied on restricted tickets) without aborting the run
- **secret_hygiene_check** — no token / email leaked
- **rate_limit_check** — warn when quota near exhaustion
- **adf_conversion_check** — count comments with ADF downgrade warnings

## Definition of Done

1. Pre-conditions verified
2. Per-ticket fetches performed; partial failures recorded
3. ADF bodies converted to markdown
4. `since` filter applied (when present)
5. `data/comments-by-ticket.json` emitted
6. Manifest records per-ticket counts + failures
7. `summary.md` ≤ 200 words; no secrets
8. Quality gates ran

## Limitations

- **Restricted comments may fail per-ticket** — comments with visibility restrictions return permission-denied for non-authorized users. The skill records the failure and continues; downstream consumers see the gap.
- **No reply-thread structure.** Jira comments are flat (no nesting); reply context is conveyed via inline @mentions and quote-replies in the body text. The skill preserves the body as-is.
