# `integration/confluence/client/`

Shared API client + content-format helper for all `integration/confluence/*` skills. **Not a skill** (no SKILL.md); imported by sibling skills via `consumes_helper: confluence/client`.

## Transport

Standard transport: **Atlassian Remote MCP Server** (preview). A single MCP server covers both Jira Cloud + Confluence Cloud; `jira/client` and `confluence/client` share the same server with one OAuth authorization. The MCP server holds the Atlassian OAuth session — the framework never sees auth tokens.

### Setup

If you've already set up the MCP server for `integration/jira/client/`, no additional setup is needed — the same server covers Confluence.

Otherwise, one-time per Atlassian workspace:

1. Configure the Atlassian Remote MCP Server in your MCP host.
2. Authorize via browser OAuth flow against your Atlassian Cloud account.
3. Verify the server appears in your MCP host's tool list.

### Required configuration (operational, not auth)

In `.specorigin/configs/project.yaml` under `integrations.confluence`:

```yaml
integrations:
  confluence:
    enabled: true
    base_url: "https://your-org.atlassian.net/wiki"   # for manifest URL construction
    default_space: "ENG"
    mermaid_macro: true   # true when the operator has the Mermaid plugin installed
```

`mermaid_macro` controls how the `publish` skill renders Mermaid diagrams: with the plugin → `<ac:structured-macro ac:name="mermaid">`; without → falls back to attached PNG (via kroki, when configured) or attached `.mmd` source.

### Out of scope for this version

Alternative transports — REST direct (API token / PAT), community / self-hosted MCP servers — are not implemented. Add later when an environment (Server / Data Center, MCP-unavailable runtime) requires one.

## Client contract

**Writes:**
```
client.content.create({ spaceKey, type, title, parentId?, body, representation })
client.content.update({ id, version, title, body, representation })
client.content.addLabels({ id, labels })
client.attachment.add({ contentId, file, comment? })
```

**Reads:**
```
client.content.get({ id?, spaceKey?, title?, expand? })         // get-by-id or get-by-title
client.content.search({ cql, expand?, limit?, start? })         // CQL search; paginated
client.content.getLabels({ id })
client.content.history({ id })                                  // version history (Phase B)
client.attachment.list({ contentId, limit?, start? })           // paginated
client.attachment.download({ id })                              // → file stream
client.space.get({ spaceKey })
```

`type` is `"page"` (most common) or `"blogpost"`. `representation` is `"storage"` (Confluence XHTML), `"wiki"` (legacy markup), or `"editor"` (rich text JSON). Sibling skills prefer `"storage"` for predictable round-trips.

## Storage-format conversion

Confluence Cloud's page body is **storage format** — a constrained XHTML variant with embedded macros. The client provides bidirectional converters:

```
client.format.markdownToStorage(md: string) → storage XHTML  // writes use this
client.format.storageToMarkdown(xhtml: string) → markdown    // reads use this
```

Coverage: headings (`<h1>`–`<h6>`), paragraphs, lists, code blocks (with language hints → `<ac:structured-macro ac:name="code">`), links, images, tables, basic emphasis. Advanced markdown (footnotes, math, embedded HTML beyond the supported subset) is escaped to a `<ac:macro>` warning block — caller is alerted via the manifest.

For **Mermaid diagrams** embedded in markdown, the client emits a `<ac:structured-macro ac:name="mermaid">` block when `integrations.confluence.mermaid_macro: true`. Otherwise, Mermaid blocks degrade to attached `.mmd` source files (fallback).

## Idempotency support (page lookup)

Sibling skills using `keyed-by-content-hash` rely on a deterministic page-title pattern:

```
client.lookupByTitle(spaceKey, title) → existing page metadata | null
```

The skill compares the existing page's content (hashed) against the new content (hashed); on mismatch → `update`, on match → `exists` (skip), on absent → `create`.

The client embeds a hidden `<!-- spor-content-hash: <sha256> -->` comment at the top of the storage body so re-runs can read the hash from the page directly without re-fetching the full body.

## Page hierarchy

Sibling skills can pass `parentId` (or `parent_page_title`, which the client resolves to an id) to nest pages. Useful for ADR catalogs (parent: "Architecture Decision Records" → children: one ADR page each).

## Rate-limit handling

Same pattern as Jira client (same Atlassian quotas):
- Honor `Retry-After`.
- Exponential backoff: 1s base, factor 2, max 60s, 5 retries.
- The MCP server handles concurrency internally.

## Attachment handling

Attachments (PNGs, .mmd files, PDFs) are uploaded after the page is created/updated. The client tracks attachment idempotency by filename — re-uploads are skipped when the file's content hash matches the existing attachment's hash.

## Secret hygiene

The framework never sees an Atlassian token — the MCP server holds the OAuth session. Skill manifests + summaries record no credentials.

## Versioning

Confluence Cloud REST API v2 (via the MCP server's abstraction).

## Sibling skills

- `publish/` — write (live; generic page publisher, batched input)
- `read-pages/`, `read-attachments/` — reads (live)
- `publish-adrs/`, `publish-architecture/`, `publish-risks/`, `publish-personas/`, `read-space/` — Phase B/C
