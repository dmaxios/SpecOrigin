---
name: integration-confluence-read-attachments
description: Pull Confluence page attachments (PDFs, Word docs, images, etc.) into the run dir. Read-only. Source specs often live as attached files rather than rendered pages — this skill brings them into `<run-dir>/` where re/extract-requirements can consume them.
metadata:
  canonical_name: integration/confluence/read-attachments
  layer: integration
  target_system: confluence
  consumes: []
  consumes_helper: confluence/client
  emits_external: false
  idempotency: read-only
  audit_trail: required
  produces:
  - integration/confluence/read-attachments/data/attachments.json
  kind: capability
  exec: llm
---
# `integration/confluence/read-attachments`

## When to Use

Use this skill to **download Confluence page attachments** into the run dir. Many teams attach the canonical spec (Word doc, PDF, slide deck, Excel sheet) to a Confluence page rather than re-typing it as a rendered page. This skill pulls those attachments so downstream skills can read the actual files.

Position: typically after `confluence/read-pages` (which identifies which pages have attachments worth pulling) or invoked directly with a page-id list.

## Prerequisites

- `parameters.run_id` — active run id.
- **Source specification** (one of):
  - `parameters.page_ids[]` — explicit list of pages whose attachments to pull
  - `parameters.space_key` — pull attachments from every page in a space (large; use with `mime_types` filter)
- `parameters.mime_types[]` (optional) — filter to specific MIME types: `["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]` etc. Default: all types.
- `parameters.filename_pattern` (optional) — regex; only download files matching the pattern (case-insensitive).
- `parameters.max_files` (optional; default `100`) — safety cap on attachments downloaded.
- `parameters.max_file_size_mb` (optional; default `50`) — per-file size cap; larger files are recorded in the manifest with `status: skipped_too_large`.
- Config: `integrations.confluence.base_url` in `specorigin/configs/project.yaml`. Auth via the Atlassian Remote MCP Server (see `../client/README.md`).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Operations

1. **Resolve attachment list** — per page id (or per page in space), call `client.attachment.list({ contentId: <page_id> })` to get all attachments with metadata (id, title, mediaType, fileSize, version, downloadUrl).
2. **Filter** by `mime_types`, `filename_pattern`, and `max_file_size_mb`.
3. **Download** each remaining attachment via `client.attachment.download({ id })` — write to `data/files/<page-slug>/<filename>`.
4. **Compute content hash** (SHA-256) of each downloaded file; record in manifest. Idempotent re-runs can skip downloads when hash matches existing.
5. **Write attachment index** — `data/attachments.json` listing every attachment with: page_id, page_title, attachment_id, filename, mediaType, fileSize, sha256, local_path (relative to run dir), version, uploaded_by, uploaded_at.
6. **Record outcome** in manifest.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Provenance manifest | `<run-dir>/integration/confluence/read-attachments/manifest.json` |
| Human summary       | `<run-dir>/integration/confluence/read-attachments/summary.md`   |
| Attachment index    | `<run-dir>/integration/confluence/read-attachments/data/attachments.json` |
| Downloaded files    | `<run-dir>/integration/confluence/read-attachments/data/files/<page-slug>/<filename>` |

Manifest records: source mode (page_ids / space), filter parameters, total attachments matched, downloaded count, skipped-too-large count, total bytes downloaded, rate-limit at end.

## Idempotency

`read-only`. Re-runs detect existing downloaded files by sha256 + filename match and skip re-download (records `status: cached`). Set `parameters.force_redownload: true` to override.

## Quality gates

- **source_provided_check** — exactly one of page_ids / space_key provided
- **secret_hygiene_check** — no token / email leaked
- **size_cap_disclosure** — when any file exceeded `max_file_size_mb`, surface the list in summary
- **filename_safety_check** — filenames sanitized (no path traversal, no shell metacharacters); originals preserved in the attachments.json index
- **disk_usage_disclosure** — total bytes downloaded reported in summary so operators can see disk impact

## Definition of Done

1. Pre-conditions verified
2. Attachment list resolved per page
3. Filtering applied (mime, pattern, size)
4. Downloads performed (or skipped per cache); content hashes recorded
5. `data/attachments.json` index emitted
6. Manifest records source + filters + counts + disk usage
7. `summary.md` ≤ 200 words; no secrets
8. Quality gates ran

## Limitations

- **No virus scan.** Downloaded files are not scanned. Operators with security policies should treat the data dir as untrusted until scanned.
- **No version history.** Only the current version of each attachment is downloaded.
- **No nested-page recursion.** When using `space_key`, top-level pages only — child pages require explicit handling via `read-pages` first to enumerate them.
- **Authenticated re-download.** Pre-signed download URLs from Confluence expire; the client re-resolves them at fetch time.
