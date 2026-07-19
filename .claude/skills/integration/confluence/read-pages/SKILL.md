---
name: integration-confluence-read-pages
description: Pull Confluence pages matching a CQL query (or space + title pattern) into the run dir. Read-only. Page bodies converted from Confluence storage XHTML to markdown. Counterpart to integration/confluence/publish.
metadata:
  canonical_name: integration/confluence/read-pages
  layer: integration
  target_system: confluence
  consumes: []
  consumes_helper: confluence/client
  emits_external: false
  idempotency: read-only
  audit_trail: required
  produces:
  - integration/confluence/read-pages/data/pages.json
  kind: capability
  exec: llm
---
# `integration/confluence/read-pages`

## When to Use

Use this skill to **pull Confluence pages** into the run dir. Project specs, architecture overviews, and decision records frequently live in Confluence; pulling them in is the first step for `re/extract-requirements` reverse-engineering on Confluence-anchored projects.

Position: anytime; no upstream dependency. Pair with `confluence/read-attachments` (sibling) when specs are stored as attached PDFs/Docs rather than rendered pages.

## Prerequisites

- `parameters.run_id` — active run id.
- **Query specification** (one of the following required):
  - `parameters.cql` — Confluence Query Language string (e.g. `space = ENG AND title ~ "architecture"`)
  - `parameters.space_key` + optional `parameters.title_pattern` — pull all pages in a space, optionally filtered by title substring
  - `parameters.page_ids[]` — explicit list of page ids to fetch
- `parameters.max_results` (optional; default `200`) — safety cap.
- `parameters.include_body` (optional; default `true`) — when `true`, fetch page bodies; when `false`, fetch metadata only (id / title / space / labels / parent_id / created / updated).
- `parameters.body_format` (optional; default `markdown`) — `markdown` (storage → markdown via client), `storage` (raw XHTML), or `both` (preserve both representations).
- Config: `integrations.confluence.{base_url, default_space?}` in `specorigin/configs/project.yaml`. Auth via the Atlassian Remote MCP Server (see `../client/README.md`).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Operations

1. **Build query** from one of the three input modes:
   - CQL → pass directly to `client.content.search({ cql, expand })`
   - space + title pattern → CQL `space = "<key>" AND type = "page"` plus title-substring filter applied client-side
   - page_ids → loop over `client.content.get({ id, expand })` calls
2. **Paginated fetch** — Confluence paginates at 25 by default; the client raises to 100 + auto-paginates until `max_results`.
3. **Storage → markdown** (when `body_format` includes markdown) — convert via `client.format.storageToMarkdown(xhtml)`. Coverage: headings, paragraphs, lists, code, tables, images, links. Macro nodes (`<ac:structured-macro>`) downgrade to `<!-- macro: <name> -->` markers with the macro body preserved as inline markdown when possible.
4. **Labels + parent_id** — fetch labels via `client.content.getLabels({ id })` when not already in the page object; resolve `parent_id` to `parent_page_title` for human readability.
5. **Write data** — emit `data/pages.json` as an array of page objects: id, title, space_key, version, parent_id, parent_page_title, labels, body_markdown, body_storage (when requested), created, updated, version_by.
6. **Record outcome** in manifest.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Provenance manifest | `<run-dir>/integration/confluence/read-pages/manifest.json`      |
| Human summary       | `<run-dir>/integration/confluence/read-pages/summary.md`         |
| Pulled data         | `<run-dir>/integration/confluence/read-pages/data/pages.json`    |

Manifest records the input mode (cql / space / page_ids) + the resolved query + result counts + macro-downgrade warnings + rate-limit observations.

## Idempotency

`read-only`. Re-runs at later times produce updated snapshots.

## Quality gates

- **query_provided_check** — exactly one of cql / space_key / page_ids provided
- **cql_validity_check** — server-side CQL validation when cql mode is used
- **secret_hygiene_check** — no token / email leaked
- **rate_limit_check** — warn when quota near exhaustion
- **truncation_disclosure** — warn when `truncated_at_max_results: true`
- **macro_downgrade_check** — count pages with macro nodes that downgraded; surface count in summary

## Definition of Done

1. Pre-conditions verified
2. Query resolved + paginated fetch performed
3. Body conversion applied per `body_format`
4. Labels + parent resolution performed
5. `data/pages.json` emitted
6. Manifest records query + counts + macro warnings
7. `summary.md` ≤ 200 words; no secrets
8. Quality gates ran

## Limitations

- **No attachments.** Page attachments require `confluence/read-attachments` (sibling skill); reading them inline would balloon API calls + storage.
- **No version history.** Only the current version is fetched. Page history requires separate `client.content.history` calls (deferred to demand).
- **Macros downgrade.** Confluence macros (Jira issues, gliffy diagrams, embedded videos) don't have markdown equivalents — recorded as comment markers.
