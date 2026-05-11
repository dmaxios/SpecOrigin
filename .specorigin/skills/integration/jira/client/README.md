# `integration/jira/client/`

Shared API client + JQL helper for all `integration/jira/*` skills. **Not a skill** (no SKILL.md); imported by sibling skills via `consumes_helper: jira/client`.

## Transport

Standard transport: **Atlassian Remote MCP Server** (preview). A single MCP server covers both Jira Cloud + Confluence Cloud; `jira/client` and `confluence/client` route through the same server with one OAuth authorization. The MCP server holds the Atlassian OAuth session — the framework never sees auth tokens.

### Setup

One-time per Atlassian workspace:

1. Configure the Atlassian Remote MCP Server in your MCP host (Claude Desktop, Claude Code, or compatible MCP runtime).
2. Authorize the server when prompted (browser OAuth flow against your Atlassian Cloud account).
3. Verify the server appears in your MCP host's tool list and responds to a probe call.

After that, no per-skill setup is required for auth — the framework reads the MCP session from the host.

### Required configuration (operational, not auth)

In `.specorigin/configs/project.yaml` under `integrations.jira`:

```yaml
integrations:
  jira:
    enabled: true
    base_url: "https://your-org.atlassian.net"   # for manifest URL construction
    project_key: "PROJ"
    source_id_field: "customfield_10042"          # see "One-time project setup" below
```

### One-time project setup (required for keyed-by-source-id idempotency)

Sibling skills using `keyed-by-source-id` rely on a Jira **custom field** that stores the SpecOrigin source ID (the task / charter-section / risk id from the consumed artifact). The operator creates this field once per Jira project:

- **Field name:** `SpecOrigin Source ID` (any human-readable name; client looks up by id)
- **Field type:** Short text
- **Searchable:** yes (required for JQL lookup)
- **Configured for issue types:** Epic, Story, Task, Bug, Risk (whichever sibling skills create)

Record the custom-field id (e.g. `customfield_10042`) in `project.yaml` under `integrations.jira.source_id_field`.

### Out of scope for this version

Alternative transports — REST direct (PAT / Bearer), community / self-hosted MCP servers — are not implemented. Add later when an environment (Server / Data Center, MCP-unavailable runtime) requires one. Adding a new transport would extend the `client/` implementation without changing any skill code.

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

Atlassian also enforces **per-account concurrent-request limits**; the MCP server handles concurrency internally.

## ADF (Atlassian Document Format) helpers

Jira `description` and `comment.body` fields use ADF (a JSON document tree), not markdown. The client provides bidirectional converters:

```
client.adf.fromMarkdown(md: string) → ADF JSON           // writes use this
client.adf.toMarkdown(adf: ADF JSON) → string            // reads use this
client.adf.heading, client.adf.paragraph, client.adf.codeBlock, ...
```

`fromMarkdown` is lossy for advanced markdown (footnotes, math). `toMarkdown` is lossy for advanced ADF (panels, expand macros, embedded plugins) — those degrade to `<!-- ADF: <type> -->` markers with body preserved as inline markdown where possible. Read skills surface conversion-warning counts in their manifests.

## Secret hygiene

The framework never sees an Atlassian token — the MCP server holds the OAuth session. Skill manifests + summaries record no credentials.

## Versioning

Jira Cloud REST API v3 (via the MCP server's abstraction).

## Sibling skills

- `create-tickets/` — write (live)
- `read-tickets/`, `read-comments/` — reads (live)
- `sync-burndown/`, `push-risks/`, `link-adrs/`, `comment-test-results/`, `read-sprints/` — Phase B/C
