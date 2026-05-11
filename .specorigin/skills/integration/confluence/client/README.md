# `integration/confluence/client/`

Shared auth + API client + content-format helper for all `integration/confluence/*` skills. **Not a skill** (no SKILL.md); imported by sibling skills via `consumes_helper: confluence/client`.

## Transport options

Pick one based on your environment; skills don't care which is in use:

| Transport | When | Setup | Secrets visible to framework |
|---|---|---|---|
| **Atlassian Remote MCP Server** *(default; preview)* | Confluence Cloud (the modal case) | Operator authorizes the MCP server via Atlassian OAuth once (same flow covers Jira) | None — MCP server holds the session |
| **REST direct** | Server / Data Center, or when MCP isn't available | Create API token at `id.atlassian.com/manage-profile/security/api-tokens` (same token works for Jira); export env vars | Yes (API token or PAT) |
| **Community / self-hosted MCP server** | Server / Data Center where you've set up a third-party MCP server | Per the chosen server's setup docs | Depends on server |

The Atlassian Remote MCP Server is a **single server covering both Jira + Confluence**. When configured, both `jira/client` and `confluence/client` share the same MCP transport — one OAuth flow covers both products.

**Default: `mcp`.** Assumes Cloud + the Atlassian Remote MCP Server is configured for the workspace. When MCP isn't available, the client fails fast with an actionable error pointing at the MCP setup OR at setting `CONFLUENCE_TRANSPORT=rest` and providing API-token env vars.

Operator overrides via env var `CONFLUENCE_TRANSPORT=mcp | rest`. The skill-facing client contract (below) is identical across transports.

## Auth pattern (REST transport)

Confluence Cloud (Atlassian Cloud) uses the same **email + API token** as Jira (single Atlassian account, single token works across products):

```bash
export CONFLUENCE_BASE_URL="https://your-org.atlassian.net/wiki"
export CONFLUENCE_USER_EMAIL="you@example.com"
export CONFLUENCE_API_TOKEN="..."
export CONFLUENCE_DEFAULT_SPACE="ENG"      # default space-key for sibling skills
```

The same `JIRA_API_TOKEN` value can be reused (one Atlassian token covers both products) — operators may set `CONFLUENCE_API_TOKEN=$JIRA_API_TOKEN` to avoid duplication.

For Confluence Server / Data Center:

```bash
export CONFLUENCE_BASE_URL="https://confluence.your-corp.com"
export CONFLUENCE_PAT="..."                # Bearer
export CONFLUENCE_DEFAULT_SPACE="ENG"
```

Mode auto-detection mirrors the Jira client.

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

`type` is `"page"` (most common) or `"blogpost"`. `representation` is `"storage"` (Confluence XHTML) or `"wiki"` (legacy markup) or `"editor"` (rich text JSON). Sibling skills should prefer `"storage"` for predictable round-trips.

## Storage-format conversion

Confluence Cloud's page body is **storage format** — a constrained XHTML variant with embedded macros. The client provides bidirectional converters:

```
client.format.markdownToStorage(md: string) → storage XHTML  // writes use this
client.format.storageToMarkdown(xhtml: string) → markdown    // reads use this
```

Coverage: headings (`<h1>`–`<h6>`), paragraphs, lists, code blocks (with language hints → `<ac:structured-macro ac:name="code">`), links, images, tables, basic emphasis. Advanced markdown (footnotes, math, embedded HTML beyond the supported subset) is escaped to a `<ac:macro>` warning block — caller is alerted via the manifest.

For **Mermaid diagrams** embedded in markdown, the client emits a `<ac:structured-macro ac:name="mermaid">` block when the operator has the Mermaid plugin enabled in Confluence (signaled via `CONFLUENCE_MERMAID_MACRO=true`). Without the plugin, Mermaid blocks are converted to attached images via a server-side `kroki` render (when `CONFLUENCE_KROKI_URL` is set) or attached as raw `.mmd` files (fallback).

## Idempotency support (page lookup)

Sibling skills using `keyed-by-content-hash` rely on a deterministic page-title pattern:

```
client.lookupByTitle(spaceKey, title) → existing page metadata | null
```

The skill compares the existing page's content (hashed) against the new content (hashed); on mismatch → `update`, on match → `exists` (skip), on absent → `create`.

The client embeds a hidden `<!-- spor-content-hash: <sha256> -->` comment at the top of the storage body so re-runs can read the hash from the page directly without re-fetching the full body.

## Page hierarchy

Sibling skills can pass `parentId` (or `parent_page_title` which the client resolves to id) to nest pages. Useful for ADR catalogs (parent: "Architecture Decision Records" → children: one ADR page each).

## Rate-limit handling

Same pattern as Jira client (same Atlassian quotas):
- Honor `Retry-After`.
- Exponential backoff: 1s base, factor 2, max 60s, 5 retries.
- Concurrency cap: 4 in-flight (configurable via `CONFLUENCE_MAX_CONCURRENT`).

## Attachment handling

Attachments (PNGs, .mmd files, PDFs) are uploaded after the page is created/updated. The client tracks attachment idempotency by filename — re-uploads are skipped when the file's content hash matches the existing attachment's hash.

## Secret hygiene

Token never logged. Authorization headers redacted from error messages.

## Versioning

Confluence Cloud REST API v2 (stable; `/wiki/api/v2/...`). Confluence Server REST API legacy (`/rest/api/...`); client auto-detects and adapts paths.

## Sibling skills

- `publish/` — Phase A write (live; generic page publisher, batched input)
- `read-pages/`, `read-attachments/` — Phase A+ reads (live)
- `publish-adrs/`, `publish-architecture/`, `publish-risks/`, `publish-personas/`, `read-space/` — Phase B/C
