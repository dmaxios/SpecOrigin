---
name: integration-jira-read-tickets
description: Pull Jira tickets matching a JQL query into the run dir. Read-only. Returns full ticket bodies (description converted from ADF to markdown) + status + labels + custom fields + linked-issue refs. Counterpart to integration/jira/create-tickets.
metadata:
  canonical_name: integration/jira/read-tickets
  layer: integration
  target_system: jira
  consumes: []
  consumes_helper: jira/client
  emits_external: false
  idempotency: read-only
  audit_trail: required
  produces:
  - integration/jira/read-tickets/data/tickets.json
  kind: capability
  exec: llm
---
# `integration/jira/read-tickets`

## When to Use

Use this skill to **pull Jira tickets** matching a JQL query into the run dir. Brownfield projects often have years of existing tickets describing requirements, bugs, and decisions — pulling them in lets `re/extract-requirements` and `re/reverse-engineering` use them as primary source material.

Position: anytime; no upstream artifact dependency. Typically a first-pass read on a brownfield project before `re/intake-triage`.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.jql` (**required**) — Jira Query Language string. Examples:
  - `project = PROJ AND status != Closed`
  - `project = PROJ AND labels = "needs-spec" ORDER BY created DESC`
  - `project = PROJ AND "Epic Link" = PROJ-100`
- `parameters.max_results` (optional; default `500`) — safety cap.
- `parameters.fields` (optional) — list of fields to fetch. Default: `["summary", "description", "status", "labels", "issuetype", "priority", "components", "fixVersions", "assignee", "reporter", "created", "updated", "parent", "issuelinks", "customfield_*"]`. Limiting fields reduces API payload.
- `parameters.include_attachments_index` (optional; default `false`) — when `true`, include each ticket's attachment metadata (filename, size, mediaType, url) but NOT the attachment bodies. Use `confluence/read-attachments` analog (TBD) or direct download for bodies.
- Config: `integrations.jira.{base_url, project_key, source_id_field?}` in `specorigin/configs/project.yaml`. Auth via the Atlassian Remote MCP Server (see `../client/README.md`).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Operations

1. **Validate JQL** — pass to `client.search.jql({ jql, fields, maxResults: 100, startAt })` for the first page; client validates server-side.
2. **Paginated fetch** — Jira returns `total` + `issues[]` per page; client paginates by `startAt` until `total` reached or `max_results` cap.
3. **ADF → markdown conversion** — for each ticket's `description` field (returned as ADF JSON), convert to markdown via `client.adf.toMarkdown(adf)`. Preserves headings, lists, links, code blocks; advanced ADF nodes (panels, expand) downgrade with a `<!-- ADF: <type> -->` marker.
4. **Resolve custom fields** — when `<source_id_field>` is set, expand the field-id reference to a friendly name in the output (e.g. `customfield_10042` → `spor_source_id`). Other custom fields stay as `customfield_<id>` unless a project-specific mapping is provided.
5. **Write data** — emit `data/tickets.json` as an array of full ticket objects.
6. **Record outcome** in manifest with the JQL + counts + rate-limit observations.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Provenance manifest | `<run-dir>/integration/jira/read-tickets/manifest.json`          |
| Human summary       | `<run-dir>/integration/jira/read-tickets/summary.md`             |
| Pulled data         | `<run-dir>/integration/jira/read-tickets/data/tickets.json`      |

Manifest records `query.jql`, `result.total`, `result.pages_fetched`, `result.truncated_at_max_results`, `result.adf_conversion_warnings` (count of tickets whose description had advanced ADF nodes downgraded).

## Idempotency

`read-only`. Re-runs produce a fresh snapshot at read time.

## Auth + rate-limit + ADF conversion

Per `../client/`. Jira rate limits vary by plan; the client honors `Retry-After` and caps concurrent requests at 4 by default.

## Quality gates

- **jql_validity_check** — server-side JQL validation; malformed query fails fast with the error surfaced
- **secret_hygiene_check** — no token / email leaked
- **rate_limit_check** — warn when remaining quota near exhaustion at end
- **truncation_disclosure** — warn when `truncated_at_max_results: true`
- **adf_conversion_check** — count tickets with ADF nodes that downgraded; surface count in summary

## Definition of Done

1. Pre-conditions verified (env; JQL provided)
2. Paginated fetch performed
3. ADF descriptions converted to markdown
4. Custom fields resolved (when source-id field configured)
5. `data/tickets.json` emitted
6. Manifest records query + counts + conversion warnings
7. `summary.md` ≤ 200 words; no secrets
8. Quality gates ran

## Limitations

- **No comment pull.** Comments live in `jira/read-comments` (sibling skill); reading tickets + comments in one shot would balloon API calls + payload. Run both when comments are needed.
- **No worklog data.** Worklog entries (time tracking) require separate API calls — deferred to demand.
- **ADF lossy round-trip.** Advanced ADF nodes (panels, expands, embedded macros) downgrade to markdown comments. Counts reported in manifest.
