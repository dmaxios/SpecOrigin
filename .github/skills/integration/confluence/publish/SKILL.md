---
name: integration-confluence-publish
description: Generic Confluence page publisher — takes a batched publish_set parameter and creates / updates pages by title with content-hash idempotency. Phase A keystone.
metadata:
  canonical_name: integration/confluence/publish
  layer: integration
  target_system: confluence
  consumes: []
  consumes_helper: confluence/client
  emits_external: true
  idempotency: keyed-by-content-hash
  audit_trail: required
  produces:
  - integration/confluence/publish/manifest.json
  kind: capability
  exec: llm
---
# `integration/confluence/publish`

## When to Use

Use this skill to **publish framework artifacts as Confluence pages**. It is intentionally **generic**: any markdown / HTML / json artifact under `<run-dir>/` can be the source. The operator (or, in Phase B, the integration.planner) supplies a batched `publish_set` parameter — one entry per page to create or update.

This is the third Phase A keystone. It exercises the `keyed-by-content-hash` idempotency strategy (vs `keyed-by-source-id` used by the GitHub + Jira keystones).

Position: anytime after the artifacts to publish exist. Composable by other skills in Phase B (`publish-adrs`, `publish-architecture`, `publish-risks` will be thin wrappers that build the `publish_set` then delegate here).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.dry_run` (optional; default `false`) — enumerate operations without API calls.
- `parameters.max_operations` (optional; default `100`) — safety cap.
- `parameters.publish_set[]` (**required**) — list of page descriptors. Each entry:
  ```json
  {
    "source_path": "<run-dir>/pm/charter/charter.md",
    "space_key": "ENG",
    "page_title": "Project Charter — <project-name>",
    "parent_page_title": null,
    "source_format": "markdown",
    "labels": ["spor-managed", "charter"]
  }
  ```
- `parameters.default_space_key` (optional; defaults to `integrations.confluence.default_space` from `<framework-root>/specorigin/configs/project.yaml`) — fallback when an entry omits `space_key`.
- Config: `integrations.confluence.{base_url, default_space, mermaid_macro?}` in `<framework-root>/specorigin/configs/project.yaml`. Auth via the Atlassian Remote MCP Server (see `../client/README.md`).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Operations

For every entry in `publish_set`:

1. **Read source** — load `source_path`; convert format → Confluence storage XHTML via `client.format.markdownToStorage` (or pass-through when `source_format: "html"` or `"storage"`).
2. **Compute content hash** — SHA-256 over the rendered storage body (post-conversion). Embed as a hidden comment at the top of the body: `<!-- spor-content-hash: <sha256> -->`. Comment is preserved across Confluence's storage round-trips.
3. **Idempotency lookup** — `client.lookupByTitle(space_key, page_title)` → existing page metadata or null.
4. **Branch on existence + drift**:
   - **No page exists** → `client.content.create({ spaceKey, type: "page", title, parentId?, body, representation: "storage" })` → `status: created`.
   - **Page exists, hash matches** → `status: exists` (skip; no API write).
   - **Page exists, hash differs** → `client.content.update({ id, version: existing+1, title, body, representation: "storage" })` → `status: updated`.
5. **Resolve parent** — when `parent_page_title` is set, the client looks up its id; if unresolvable, the page is created at the space root and a warning is logged (`status: created_warning` with `reason: parent_not_found`).
6. **Apply labels** — `client.content.addLabels({ id, labels })` after create / update; idempotent on Confluence side (duplicate label adds are no-ops).
7. **Upload attachments (optional)** — when `source_format: "markdown"` and the rendered storage references local images (e.g. Mermaid → PNG fallback when no Mermaid macro), the client uploads them as page attachments + rewrites references; idempotency by filename + content hash.
8. **Record outcome** in `manifest.json`.

## Idempotency strategy

`keyed-by-content-hash` — page identity is `(space_key, page_title)` (Confluence's natural uniqueness); content drift is detected via the embedded `<!-- spor-content-hash -->` comment. Re-running with the same `publish_set` produces zero API writes if no content changed.

Note: if an operator manually edits a published page in Confluence, the next framework run sees a hash mismatch and **overwrites** the manual edit. This is intentional for "framework-owned" pages but means operators should not hand-edit pages this skill manages. Phase B may add a "framework-owned region" marker (similar to GitHub keystone's `<!-- spor-edit-boundary -->`) to allow manual notes outside the managed region.

## Auth + rate-limit + format conversion

All handled by `../client/`. The markdown → storage converter covers headings, lists, code (with language hints), tables, images, links. Advanced markdown (footnotes, math) degrades; the client surfaces warnings into the manifest.

**Mermaid handling**: when `CONFLUENCE_MERMAID_MACRO=true` (operator has the Mermaid plugin installed), Mermaid blocks become `<ac:structured-macro ac:name="mermaid">`. Otherwise the client renders via `kroki` (when `CONFLUENCE_KROKI_URL` set) and attaches PNGs; otherwise the `.mmd` source is attached and a fallback `<pre>` block is embedded.

## Partial-success

Per the integration contract. Per-entry failures are recorded; processing continues. Non-zero exit on any failure. Re-runs use content-hash to skip successes and retry failures.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Audit manifest     | `<run-dir>/integration/confluence/publish/manifest.json`          |
| Human summary      | `<run-dir>/integration/confluence/publish/summary.md`             |

**Manifest shape**. Per-operation `result.status` values: `created` | `exists` | `updated` | `created_warning` (parent missing) | `failed` | `skipped`. Each operation entry records the `source_path`, the `content_hash`, and the resolved page id + URL.

## Quality gates

- **operation_coverage_check** — every entry in `publish_set` has a manifest entry; counts add up.
- **content_hash_present_check** — every `created` / `updated` operation embedded the hash comment in the body.
- **secret_hygiene_check** — no token / email / PAT leaked.
- **partial_success_check** — non-zero exit on any `failed`; `created_warning` (missing parent) does NOT trigger non-zero (recoverable; operator can re-run after fixing parent hierarchy).

## Definition of Done

1. Pre-conditions verified (env; `publish_set` non-empty; sources resolvable).
2. Per-entry idempotency lookup performed.
3. Create / update / skip per entry; content hash embedded.
4. Parent resolution attempted; warnings logged.
5. Attachments uploaded when referenced.
6. Manifest covers every `publish_set` entry.
7. `summary.md` ≤ 200 words; no secrets.
8. Quality gates ran.
9. Exit code reflects state.

## Composition pattern (Phase B preview)

This skill is designed to be composed by thinner per-artifact skills:

```
integration/confluence/publish-charter   → builds publish_set with one entry → delegates to publish
integration/confluence/publish-adrs      → builds publish_set with one entry per ADR → delegates
integration/confluence/publish-risks     → builds publish_set with one entry (risk page) → delegates
integration/confluence/publish-architecture → builds publish_set with multi-section page from arch renders
```

In Phase B, these thin wrappers ship in `integration/confluence/<name>/` directories alongside this generic publisher. The wrappers know *which* artifacts and *how* to title pages; this generic skill knows *how to publish*. Separation of concerns favors composition over mega-skills.

## Limitations + future work

- **Mermaid via plugin or kroki only.** Without one of those, diagrams degrade to attached `.mmd` files — not ideal but functional.
- **No framework-owned region boundary.** Whole page is framework-owned. Phase B may introduce a boundary so operators can add notes below it.
- **No move-on-rename.** If `page_title` changes between runs, the old page persists and a new one is created. Renames are a destructive operation (operator's call).
- **No space provisioning.** Skill assumes target space exists. Creating spaces is out of scope.

The keystone exercises content-hash idempotency, batched input, and the composability pattern that Phase B will build on.
