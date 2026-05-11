# `integration/jira/client/`

Shared auth + API client + JQL helper for all `integration/jira/*` skills. **Not a skill** (no SKILL.md); imported by sibling skills via `consumes_helper: jira/client`.

## Transport options

Pick one based on your environment; skills don't care which is in use:

| Transport | When | Setup | Secrets visible to framework |
|---|---|---|---|
| **Atlassian Remote MCP Server** *(default; preview)* | Jira Cloud (the modal case) | Operator authorizes the MCP server via Atlassian OAuth once | None — MCP server holds the session |
| **REST direct** | Server / Data Center, or when MCP isn't available | Create API token at `id.atlassian.com/manage-profile/security/api-tokens`; export env vars | Yes (API token or PAT) |
| **Community / self-hosted MCP server** | Server / Data Center where you've set up a third-party MCP server | Per the chosen server's setup docs (usually PAT-authenticated to Jira) | Depends on server |

The Atlassian Remote MCP Server is a **single server covering both Jira + Confluence**. When the operator configures it, both `jira/client` and `confluence/client` route through the same MCP transport — one OAuth flow covers both products.

**Default: `mcp`.** Assumes Cloud + the Atlassian Remote MCP Server is configured for the workspace. When MCP isn't available, the client fails fast with an actionable error pointing at the MCP setup OR at setting `JIRA_TRANSPORT=rest` and providing API-token env vars.

Operator overrides via env var `JIRA_TRANSPORT=mcp | rest`. The skill-facing client contract (below) is identical across transports.

## Auth pattern (REST transport)

Atlassian Jira Cloud uses **email + API token** via HTTP Basic auth. Operator generates an API token at <https://id.atlassian.com/manage-profile/security/api-tokens> and exports:

```bash
export JIRA_BASE_URL="https://your-org.atlassian.net"
export JIRA_USER_EMAIL="you@example.com"
export JIRA_API_TOKEN="..."
export JIRA_PROJECT_KEY="PROJ"      # default project for sibling skills
```

For Jira Server / Data Center (self-hosted), the same client uses Personal Access Token via Bearer auth:

```bash
export JIRA_BASE_URL="https://jira.your-corp.com"
export JIRA_PAT="..."                # Bearer token (Jira Server only)
export JIRA_PROJECT_KEY="PROJ"
```

Mode auto-detected: `JIRA_PAT` set → Server (Bearer); else `JIRA_API_TOKEN` + `JIRA_USER_EMAIL` → Cloud (Basic).

## One-time project setup (required for idempotency)

Sibling skills using `keyed-by-source-id` rely on a Jira **custom field** that stores the SpecOrigin source ID (the task / charter-section / risk id from the consumed artifact). The operator creates this custom field once per Jira project:

- **Field name:** `SpecOrigin Source ID` (or any name; the client looks up by id)
- **Field type:** Short text
- **Searchable:** yes (required for JQL lookup)
- **Configured for issue types:** Epic, Story, Task, Bug, Risk (whichever sibling skills need)

The custom-field ID (e.g. `customfield_10042`) is exported:

```bash
export JIRA_SOURCE_ID_FIELD="customfield_10042"
```

Without this field, sibling skills fall back to encoding the source ID in the summary prefix (`[spor:T0001]`) which is fragile and not recommended.

## Client contract

**Writes:**
```
client.issue.create({ project, issueType, summary, description, parentKey?, labels?, customFields? })
client.issue.update({ key, fields })
client.issueLink.create({ inwardIssue, outwardIssue, type })
client.attachment.add({ issueKey, file })
```

**Reads:**
```
client.issue.get({ key, fields? })
client.issue.getComments({ key, maxResults?, startAt? })                  // paginated
client.search.jql({ jql, fields?, maxResults?, startAt? })                // paginated; also used for source-id idempotency lookups
```

Phase B additions: `sprint.create`, `sprint.move`, `sprint.list` (read), `version.create`, `remoteLink.create` (for ADR cross-links).

## JQL idempotency lookup

For `keyed-by-source-id` skills, the client wraps a helper:

```
client.lookupBySourceId(projectKey, sourceId) → existing issue key | null
// JQL: project = $projectKey AND "SpecOrigin Source ID" = "$sourceId"
```

This is the canonical way sibling skills detect "did we already create this?" — they call `lookupBySourceId` before `issue.create`.

## Rate-limit handling

Atlassian rate limits vary by plan; the client treats `429` + `503` as backoff signals:

1. Honors `Retry-After` header (Atlassian sets it).
2. Backs off exponentially when `Retry-After` absent: base 1s, factor 2, max 60s, max 5 retries.
3. Surfaces persistent failures to the caller.

Atlassian also uses **per-account concurrent-request limits**; the client caps in-flight requests at 4 by default (configurable via `JIRA_MAX_CONCURRENT`).

## ADF (Atlassian Document Format) helpers

Jira `description` and `comment.body` fields use ADF (a JSON document tree), not markdown. The client provides bidirectional converters:

```
client.adf.fromMarkdown(md: string) → ADF JSON           // writes use this
client.adf.toMarkdown(adf: ADF JSON) → string            // reads use this
client.adf.heading, client.adf.paragraph, client.adf.codeBlock, ...
```

`fromMarkdown` is lossy for advanced markdown (footnotes, math). `toMarkdown` is lossy for advanced ADF (panels, expand macros, embedded plugins) — those degrade to `<!-- ADF: <type> -->` markers with body preserved as inline markdown where possible. Read skills surface conversion-warning counts in their manifests.

## Secret hygiene

The client never logs the API token / PAT / email. Authorization headers stripped from error messages.

## Versioning

Jira Cloud REST API v3 (stable). Jira Server API v2 (the only version available there; client auto-degrades when targeting Server).

## Sibling skills

- `create-tickets/` — Phase A write (live)
- `read-tickets/`, `read-comments/` — Phase A+ reads (live)
- `sync-burndown/`, `push-risks/`, `link-adrs/`, `comment-test-results/`, `read-sprints/` — Phase B/C
