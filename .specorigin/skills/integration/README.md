# Integration layer

This directory holds the **integration layer** — skills that push framework artifacts into external systems (GitHub, Jira, Confluence, Linear, Figma, etc.) where the team already works. The integration layer is the third of three layers in SpecOrigin's architecture (see [ADR-006](../../../docs/decisions/ADR-006-implementation-bridge.md) + [ADR-007](../../../docs/decisions/ADR-007-integration-layer.md)).

## Directory shape

```
skills/integration/
├── README.md                  ← this file
├── MANIFEST.md                ← per-target index (build-generated; consumed by integration.planner)
├── <target-system>/           ← one directory per target (github, jira, confluence, ...)
│   ├── client/                ← shared auth + API client + rate-limit helper (NOT a skill)
│   │   └── README.md          ← describes the helper contract for sibling skills
│   ├── <skill-1>/SKILL.md     ← per-operation integration skill
│   ├── <skill-2>/SKILL.md
│   └── README.md              ← target overview + auth setup
```

The `client/` directory inside each target is **not a skill** (no SKILL.md). It's a shared helper that sibling skills import via the `consumes_helper: <target>/client` frontmatter field.

## Skill contract (summary; full contract in ADR-007)

Every integration skill declares this frontmatter:

```yaml
---
name: integration/<target>/<skill>
description: <operation>
layer: integration
target_system: <target>
consumes:
  - <upstream-artifact-path>
consumes_helper: <target>/client
emits_external: true              # mandatory for layer: integration
idempotency: keyed-by-source-id   # | keyed-by-content-hash | upsert-by-natural-key
audit_trail: required             # mandatory; emits manifest.json
---
```

Three idempotency strategies are allowed (declared per skill, no mixing within a skill):

- **`keyed-by-source-id`** — preferred when source artifacts have stable IDs (tasks, charter sections). Skill encodes the source ID in the external entity (label, custom field, title prefix) and looks it up to detect existing entities.
- **`keyed-by-content-hash`** — for content-publishing integrations (Confluence pages, Figma assets) where identity = content shape. Re-runs skip when hash matches.
- **`upsert-by-natural-key`** — when the target system has built-in upsert by a natural key (Linear's `externalUserId`; labels by name in GitHub).

Every skill emits **`manifest.json`** with per-operation outcome:

```json
{
  "run_id": "...",
  "layer": "integration",
  "skill": "integration/<target>/<skill>",
  "target_system": "<target>",
  "operations": [
    { "type": "...", "idempotency_key": "...", "params": {...}, "result": { "status": "created|exists|updated|failed", "id": "...", "url": "..." } }
  ],
  "summary": { "created": N, "exists": N, "updated": N, "failed": N, "skipped": N }
}
```

## Partial-success semantics (mandatory)

Integration skills continue processing remaining operations after a single failure. Failures are recorded in the manifest with `status: failed` and an error reason. Non-zero exit when any operation failed (caught by governance-check). Re-runs use idempotency keys to skip successes and retry only failures.

## Authentication

Per-target `client/` documents the auth pattern (PAT, OAuth2, GitHub App, etc.). **Secrets never appear in skill outputs** — not in manifest, not in summary, not anywhere under `spor/runs/<run-id>/`. The operator provides credentials via environment variables; the client reads them on demand.

## Phase A status (2026-05-11)

Three keystone skills (the smallest viable proof of the contract):

| Target | Skill | Idempotency | Status |
|---|---|---|---|
| GitHub | `integration/github/create-issues` | `keyed-by-source-id` | Phase A keystone |
| Jira | `integration/jira/create-tickets` | `keyed-by-source-id` | Phase A keystone |
| Confluence | `integration/confluence/publish` | `keyed-by-content-hash` | Phase A keystone |

Phase B (integration.planner + 2 more skills) and Phase C (Linear / Figma / additional targets) per ADR-007 §Adoption plan.

## See also

- [ADR-007](../../../docs/decisions/ADR-007-integration-layer.md) — full integration-layer contract
- [ADR-006](../../../docs/decisions/ADR-006-implementation-bridge.md) — bridge layer (artifacts the integration layer pushes)
- Per-target README.md inside each `<target>/` directory
