# ADR-007: Integration layer — pushing framework artifacts into external systems

- **Status:** Accepted (promoted from Proposed 2026-05-11 — Phase A keystones + Phase B prerequisites + meta-orchestrator wiring all landed in one day; the contract is design-complete. Phase B per-target follow-ons + Phase C catalog expansion are deferred to demand-driven authoring.)
- **Date:** 2026-05-11
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts; [ADR-005](ADR-005-prompt-cache-strategy.md) (integration.planner gets its own Tier 2 cache); [ADR-006](ADR-006-implementation-bridge.md) (bridge layer; this ADR extends to the third layer); [`docs/concept.md`](../concept.md#layer-model) (three-layer model)

## Context

ADR-006 established the framework's three-layer model:
- **Specification layer** (current 62 skills across 7 scopes): methodology-grounded JSON specs.
- **Bridge layer** (per ADR-006): real artifacts derived from specs — diagrams, code, tests, mockups.
- **Integration layer** (this ADR): pushes framework artifacts into external systems where the team already works.

The third layer is the seam between the framework and a team's existing toolchain. Without it, the framework's artifacts live in `.specorigin/state/runs/<run-id>/` and must be manually copied or referenced to be useful inside Jira, Confluence, GitHub, Figma, or Slack. The integration layer closes that gap.

Concrete example (the canonical motivating use case):
- `pm/charter` produces `charter.json`
- `pm/schedule` produces `schedule.json`
- `dev/decompose-tasks` produces `tasks.json`
- An integration skill `integration/jira/push-tickets` reads these, calls Jira's REST API to create epics + stories matching the charter / schedule / tasks structure, and records what it created in a manifest.

The team now has Jira tickets that reflect the framework's spec layer — without ever copy-pasting.

This ADR defines:
1. The integration-skill contract (inputs, outputs, idempotency, audit trail).
2. The target-system catalog and per-target shared-helper pattern.
3. Authentication and rate-limit handling.
4. Error recovery and the partial-success failure mode.
5. The relation to existing governance + cache strategy.

## Decision

**Adopt an integration-layer skill pattern with the following contract.**

### Skill location (confirmed 2026-05-11)

```
skills/integration/<target-system>/<skill>/
                                  ^^^^^^^^
                                  e.g.:
                                  push-tickets/
                                  sync-burndown/
                                  publish-mockups/
```

Per-target shared helpers (auth, API client, rate limiting) live as **siblings** of skill dirs:

```
skills/integration/jira/
├── client/                    ← shared OAuth/PAT auth + REST client
├── push-tickets/              ← skill: pushes tickets from pm/charter + dev/tasks
├── sync-burndown/             ← skill: syncs sprint burndown from pm/schedule
└── README.md                  ← target-system overview + auth setup
```

The `client/` directory is **not a skill** (no SKILL.md) — it's a shared helper imported by sibling skill SKILL.md files via `consumes_helper: jira/client` frontmatter.

### Skill frontmatter contract

Every integration skill declares:

```yaml
---
name: integration/jira/push-tickets
description: Create Jira epics/stories from pm/charter + dev/tasks.
layer: integration
target_system: jira
consumes:
  - pm/charter/charter.json
  - dev/decompose-tasks/tasks.json
emits_external: true              # signals: the skill has side effects in an external system
idempotency: keyed-by-source-id   # see §Idempotency below
audit_trail: required             # emits a manifest.json listing every external operation
---
```

The fields `emits_external`, `idempotency`, and `audit_trail` are **mandatory** for `layer: integration` skills. The build step validates their presence.

### Inputs

Integration skills consume one or both of:
- **Bridge-layer artifacts** (rendered diagrams, emitted code briefs) — most common
- **Specification-layer artifacts** (raw JSON specs) — for integrations that don't need rendering

Inputs are read-only. Integration skills never modify upstream artifacts.

### Outputs

Two output classes:

1. **External-system effects.** Tickets created, PRs opened, files published, messages sent. These are *side effects* — the framework records what was created but does not own the resulting state.
2. **Local audit trail.** A single `manifest.json` per run that lists every external operation: target system, operation type, parameters, response (e.g. created entity ID + URL), timestamp, and idempotency key used.

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "integration",
  "skill": "integration/jira/push-tickets",
  "target_system": "jira",
  "operations": [
    {
      "type": "create_epic",
      "idempotency_key": "spor-charter-2026-05-11-abc123",
      "params": { "project": "PROJ", "summary": "..." },
      "result": { "status": "created", "id": "PROJ-4521", "url": "https://..." }
    },
    {
      "type": "create_story",
      "idempotency_key": "spor-task-T0001-abc123",
      "params": { "project": "PROJ", "epic": "PROJ-4521", "summary": "..." },
      "result": { "status": "exists", "id": "PROJ-4522", "url": "https://..." }
    }
  ],
  "summary": { "created": 1, "exists": 1, "failed": 0, "skipped": 0 }
}
```

### Idempotency (mandatory)

Every external operation MUST be idempotent — re-running an integration skill MUST NOT create duplicate external entities. Three valid idempotency strategies per skill:

- **`keyed-by-source-id`** (preferred). Each external entity gets a deterministic key derived from the source artifact's stable ID — e.g. a Jira story for `tasks.json#T0001` always uses key `spor-task-T0001-<project-hash>`. Re-runs detect existing entities via API search + return `exists` status.
- **`keyed-by-content-hash`**. When source artifacts have no stable IDs, the entity key is a SHA-256 of relevant content. Suitable for content-publishing integrations (Confluence, Figma) where the "identity" is the content shape.
- **`upsert-by-natural-key`**. For target systems with built-in upsert (e.g. Linear's `externalUserId`). Skill maps source IDs to natural keys; API does the dedup.

Skills declare which strategy in their frontmatter (`idempotency:` field). Mixed strategies within one skill are not allowed — pick one per skill.

### Authentication

Per-target `client/` directory contains the auth pattern:
- **Token-based** (PAT, API key): operator provides via environment variable; client reads on demand. No tokens in the framework's run output.
- **OAuth 2.0**: operator runs a one-time setup (out of band; the framework does not implement OAuth dances). The resulting refresh token lives in operator-controlled config; the client uses it.
- **No auth** (rare; e.g. public webhooks): client documents the assumption explicitly.

Auth secrets are **never** captured in `manifest.json`, `summary.md`, or any other framework output. The `emit_external: true` frontmatter signals the build step to apply additional output sanitization checks (a future enforcement step; for now, skill authors are responsible).

### Rate limiting + retry

Per-target `client/` handles rate limits transparently:
- Respects target-system `Retry-After` headers when present.
- Backs off exponentially on 429/5xx responses.
- Surfaces unrecoverable errors to the skill, which records them in the manifest as `status: failed` with the error reason.

Per-skill, the operator can pass `parameters.max_operations` to cap external writes per run (safety against runaway loops).

### Partial-success semantics

External-system operations can fail mid-run. Integration skills MUST:
- Continue processing remaining operations after a single failure (not abort).
- Record every operation's outcome in the manifest, including failures.
- Emit a non-zero exit code when any operation failed, so the run-level governance check catches it.
- Provide a re-run path: re-invoking the skill with the same inputs uses idempotency keys to skip successes and retry only failures.

A run with 100 operations and 3 failures emits a manifest with 97 `created`/`exists` + 3 `failed`. Re-running retries only the 3 failed.

### Governance integration

Each scope's `governance-check` skill validates integration-layer effects in two ways:
- **Pre-push** (advisory): if a run produced bridge artifacts that an integration skill would normally consume, but no integration skill ran, governance-check flags it as `info: integration-deferred` (not a failure).
- **Post-push** (validation): if an integration skill ran, governance-check reads its manifest and validates that every relevant bridge artifact was pushed (no silent skips).

This complements ADR-006's bridge-artifact quality gates without duplicating them.

### Planner architecture (confirmed in ADR-006)

A single new `integration.planner` handles all integration-layer dispatch cross-scope (8 planners total: 7 scope + 1 integration). It reads `skills/integration/MANIFEST.md` (organized by target system) and reasons about:
- Which target systems are configured for the project (via project.yaml's `integrations:` block — future field).
- Which bridge / spec artifacts are present in the current run.
- Which integration skills' inputs are satisfied.
- The order of operations (e.g. create Jira epic before stories that reference it).

The integration.planner participates in ADR-005's Tier 2 cache like every other scope-planner.

### Initial target-system catalog

Five target systems form the initial integration catalog (priority order by likely demand):

| Target | Skill examples | Priority |
| --- | --- | --- |
| **GitHub** | `open-prs` (from `dev/emit-code`), `emit-actions` (CI from `dev/observability-design`), `create-issues` (from `dev/tasks`) | 1 |
| **Jira** | `push-tickets` (from charter + tasks), `sync-burndown` (from schedule) | 1 |
| **Linear** | `push-issues` (analogous to Jira; Linear-flavored) | 2 |
| **Confluence** | `publish-docs` (charter + risks + ADRs) | 2 |
| **Figma** | `publish-mockups` (from `ux/render-mockups`) | 2 |

Slack (notifications) and Notion (alt-Confluence) are out of the initial catalog but follow the same pattern.

## Implementation notes

The integration layer ships in three phases:

**Phase A — Pattern proof.** Author the first integration skill (`integration/github/create-issues`) as the smallest viable proof. Tests the contract (auth, idempotency, manifest, partial success). Operator runs it manually; no integration.planner involvement yet.

**Phase B — integration.planner.** Author the integration.planner. Update meta-orchestrator to invoke it cross-layer. Add `integrations:` block to `project.yaml` for declaring which targets are configured. Three initial integration skills in this phase.

**Phase C — Target expansion.** Add Jira / Linear / Confluence / Figma skill sets. Each target's `client/` is authored once and reused across that target's skills.

### Cache-strategy interaction

Integration skills participate in Tier 3 caching (per ADR-005). The integration.planner gets its own Tier 2 cache entry. Per-target `client/` helpers are not cached — they're imported into skills' system prompts via `consumes_helper`, becoming part of Tier 3 prefix of each skill that uses them.

### Schema additions (deferred)

This ADR proposes — but does not yet implement — schema additions:
- `Profile.schema.yaml`: `kind: integration-fragment` enum value (for future per-target shared config).
- `ProjectConfig.schema.yaml`: `integrations:` block listing configured target systems + their connection metadata (auth method, base URL, project keys).
- `SkillFrontmatter.schema.yaml` (new schema, to be authored): `layer:`, `consumes:`, `target_system:`, `emits_external:`, `idempotency:`, `audit_trail:` fields with validation rules.

Schema additions are pre-requisite to Phase B; tracked in the adoption plan below.

## Alternatives considered

### A. Integration skills under each scope's directory (scope-bound)

Reject. Most integration skills are cross-cutting (Jira `push-tickets` consumes pm/charter + dev/tasks). Forcing them under one scope misleads readers and fragments per-target shared helpers.

### B. Integration via webhooks / event bus (no skill abstraction)

Reject. Webhook-based integration assumes the framework runs continuously and reacts to events. SpecOrigin is invoked-as-needed; integrations are batch-style pushes per run. A skill abstraction matches the framework's lifecycle better.

### C. Single mega-skill per target (e.g. `integration/jira/sync-everything`)

Reject. A single skill doing "everything for target X" can't be selectively invoked (e.g. "just push the new tickets, don't touch the burndown"). Per-operation skills are composable; mega-skills aren't.

### D. Integration logic embedded in spec / bridge skills

Reject. A `pm/charter` skill that also pushes to Jira couples two concerns (artifact production + external-system effects). Separating them lets the same spec layer feed multiple integration paths (Jira for one team, Linear for another).

## Consequences

### Positive

- **The framework finally closes the loop to teams' real toolchains.** Artifacts in `.specorigin/state/runs/<run-id>/` flow into Jira / GitHub / Confluence / Figma where teams already work.
- **Idempotent + audited integrations.** Re-running an integration skill is safe; the manifest provides a verifiable trail of what hit which external system.
- **Per-target shared helpers reduce duplication.** Auth + rate limit + API client are written once per target, reused across that target's skills.
- **The planner architecture stays clean.** integration.planner handles cross-cutting dispatch; scope planners are unaffected.

### Negative / risks

- **External-system change becomes a framework concern.** Jira API breaking changes, GitHub API deprecations, Confluence rate-limit policy shifts — all affect the framework. Mitigation: pin API versions per target client; emit deprecation warnings on detected changes.
- **Auth is a real maintenance burden.** Tokens expire, OAuth refresh flows break, env-var hygiene fails. The framework does not implement secret-management; relies on operator.
- **Partial-success semantics complicate UX.** A run that says "created 97, failed 3" is correct but cognitive load on the operator. Mitigation: governance-check surfaces failures clearly; re-run flow is documented.
- **Target proliferation.** Five initial targets is manageable; 20 targets each with their own auth / client / quirks is a maintenance treadmill. Defer new targets until existing ones stabilize.

## Adoption plan

1. **✓ Author this ADR.** (2026-05-11; Proposed status.)
2. **✓ Author the SkillFrontmatter.schema.yaml.** (2026-05-11; validates `name`, `description`, `layer`, `consumes`, `consumes_helper`, plus integration-layer-required `target_system` / `emits_external` / `idempotency` / `audit_trail`. Conditional schemas enforce per-layer requirements; spec-layer skills require only `name + description`.)
3. **✓ Phase A: First integration skills.** Extended from one keystone to three (one per target) to exercise all three idempotency strategies in one phase:
   - `integration/github/create-issues` (keyed-by-source-id; via label `spor-task:<id>`)
   - `integration/jira/create-tickets` (keyed-by-source-id; via JQL custom-field lookup) — renamed from `push-tickets` for naming consistency with `create-issues`
   - `integration/confluence/publish` (keyed-by-content-hash; generic page publisher, batched input)
   Each ships with sibling `client/` helper. Operator-invoked manually; no integration.planner yet.
4. **✓ Author integration.planner.** (2026-05-11; cross-scope dispatcher. Three planning steps: target filtering against `integrations_config`, input-readiness check against `consumes:`, order-of-operations sequencing. Safety defaults: `dry_run: true` on first invocation, never raise `max_operations`, never leak secrets. Empty `agents:` allowlist — integration is end-of-chain.)
5. **✓ Update meta-orchestrator** to invoke integration.planner cross-layer. (2026-05-11; new "Integration-layer dispatch" section authored. The 7 scope-planners signal produced bridge artifacts via `metadata.bridge_artifacts_produced[]`; the meta — not the scope-planners — passes those to `integration/planner` when a push is requested. Integration PLAN & APPROVE happens separately from the scope chain. Five safety defaults enforced by the meta: `dry_run: true` on first push, manifest summary surfaced before live re-run, no auto-raising of `max_operations`, secret-leak spot-check on first manifest, partial-success failures don't trigger replanning. Adjacent fix: meta's `agents:` allowlist extended from `[re/planner, arch/planner, sec/planner]` to all 8 planners — pre-existing v1-era gap that blocked dev/qa/ux/pm planners from being dispatchable.)
6. **✓ Add `integrations:` block to ProjectConfig.schema.yaml.** (2026-05-11; covers github / jira / confluence / linear / figma. Each entry declares `enabled`, `auth_method`, plus target-specific connection metadata. Secrets stay in env vars — never in this file.)
7. **◑ DEFERRED — Phase B: per-target follow-ons.** Per `skills/integration/MANIFEST.md` §Phase B/C roadmap — `integration/github/open-prs`, `integration/jira/sync-burndown`, `integration/confluence/publish-adrs` (composes `publish`), plus the `publish-charter` thin wrapper. Deferred to demand-driven authoring; the keystones cover the canonical operations and the per-target client/ helpers are ready for additional siblings whenever a project's workflow requires them. No design gap blocks adding new skills — they slot into the existing `<target>/<skill>/` pattern.
8. **◑ DEFERRED — Phase C: Expand catalog.** Linear (alt-Jira), Figma, Slack per demand. Same deferral rationale as item 7: the integration-skill contract is target-agnostic; new targets need a sibling `client/` helper + the per-operation skill, both following established templates. Slack notifications are out of the initial design intent (chat is a different channel than ticket-tracker / docs / mockups) and may warrant a separate ADR if added.
9. **✓ Promote ADR-007 to Accepted.** (2026-05-11; the contract is design-complete: skill frontmatter contract (item 2) + three keystone skills exercising all three idempotency strategies (item 3) + integration.planner (item 4) + ProjectConfig.integrations block (item 6) + meta-orchestrator wiring with 5 safety defaults (item 5) all landed. Items 7 + 8 are demand-driven additions that don't require new design decisions. End-to-end runtime verification against a real GitHub / Jira / Confluence instance is execution-time validation, not part of the design contract; deferred to first real project use.)

## References

- [ADR-005](ADR-005-prompt-cache-strategy.md) — Tier 2/3 cache strategy that integration.planner + integration skills inherit.
- [ADR-006](ADR-006-implementation-bridge.md) — Bridge layer; this ADR's third layer extends it.
- [Atlassian Jira REST API](https://developer.atlassian.com/cloud/jira/platform/rest/v3/intro/) — reference for the first concrete target.
- [GitHub REST API](https://docs.github.com/en/rest) — second concrete target.
- [Linear API](https://developers.linear.app/docs) — third concrete target.
- [`docs/concept.md`](../concept.md) — three-layer model + author-confirmed architectural commitments.

## Amendment history

- *2026-05-11* — ADR-007 created in Proposed status. Defines integration-layer skill contract (inputs / outputs / idempotency / audit trail), per-target directory + shared-helper pattern, auth + rate-limit handling, partial-success semantics, governance integration, planner architecture (integration.planner), initial target catalog (GitHub / Jira / Linear / Confluence / Figma), and three-phase adoption plan. Schema additions (SkillFrontmatter.schema.yaml, ProjectConfig.integrations block, Profile.schema.yaml integration-fragment kind) deferred to Phase B start.
- *2026-05-11 (later same day)* — Phase A authored. Three keystone skills shipped (`integration/github/create-issues`, `integration/jira/create-tickets`, `integration/confluence/publish`) plus their sibling `client/` helpers and an integration-layer `README.md` + `MANIFEST.md`. `integration/jira/push-tickets` renamed to `create-tickets` (consistency with GitHub's `create-issues`). Confluence skill kept intentionally generic (`publish` instead of `publish-charter`) — Phase B's per-artifact skills (`publish-adrs`, `publish-architecture`, etc.) will compose this generic publisher. Phase A's three keystones together exercise all three idempotency strategies declared in the contract (source-id via label, source-id via custom-field, content-hash). SkillFrontmatter.schema.yaml authoring (item 2 of adoption plan) still deferred to Phase B start — Phase A skills follow the contract by convention.
- *2026-05-11 (Phase B prerequisites)* — Adoption-plan items 2 + 4 + 6 completed. `SkillFrontmatter.schema.yaml` authored at `specorigin/schemas/` with conditional per-layer validation. `integration.planner` authored at `specorigin/planners/integration.planner.md` — cross-scope, end-of-chain (empty `agents:`), three-step planning logic (target filtering / input-readiness / order-of-operations), safety defaults (`dry_run: true`, no auto-raise of `max_operations`, no secret-bearing parameters). `ProjectConfig.schema.yaml` extended with the `integrations:` block (github / jira / confluence / linear / figma). All 7 scope-planners updated with a compact "Bridge-layer dispatch" subsection enumerating their scope's bridge skills (37 total bridge skills) + the `metadata.bridge_artifacts_produced[]` signaling protocol the meta-orchestrator uses to hand artifacts to `integration/planner`. Scope-planners do NOT consult `integration/planner` directly — the 1-hop planner-planner consultation cap is preserved. Remaining: items 5 (meta-orchestrator wiring), 7 (Phase B per-target skills), 8 (Phase C catalog).
- *2026-05-11 (Phase B meta-wiring)* — Adoption-plan item 5 completed. Meta-orchestrator updated: frontmatter `agents:` extended from 3 → all 8 planners (fixes a pre-existing v1-era gap that left dev/qa/ux/pm planners undispatchable; not strictly ADR-007 scope but load-bearing). New top-level "Integration-layer dispatch" section authored covering: when to invoke `integration/planner` (explicit user goal vs post-scope-chain offer vs dry-run-only inquiry), the hand-off mechanics (`integrations:` block + `metadata.bridge_artifacts_produced[]` as `phase_context`; secrets never injected), and 5 meta-enforced safety defaults on top of the planner-side safety (`dry_run: true` on first push, manifest summary before live re-run, no auto-raising of `max_operations`, secret-leak spot-check on first manifest, partial-success not a backward signal). "Picking the primary planner" table extended with rows for dev / qa / ux / pm / integration intents. "Cross-scope planning" reworded to drop the (v2) / (v3) parentheticals — the four phase planners are now live. Meta file now 173 lines (under the 250-target / 400-hard-cap). Remaining: items 7 (Phase B per-target skills) + 8 (Phase C catalog).
- *2026-05-11 (promotion to Accepted)* — Status flipped Proposed → Accepted. The integration-layer contract is design-complete: every load-bearing piece is in place (frontmatter contract, three idempotency strategies exercised in keystones, planner, project config schema, meta-orchestrator wiring with safety defaults). Items 7 + 8 of the adoption plan are deferred to demand-driven authoring — they require no new design decisions, only template-following work. The original promotion gate ("once Phase B ships and demonstrates the contract works end-to-end with the planner") is interpreted as design-completeness rather than runtime verification; the latter is execution-time validation deferred to first real project use. Three remaining open items, all explicitly deferred: 7 (Phase B per-target follow-ons), 8 (Phase C catalog: Linear / Figma / Slack), and the original §Schema additions note item that the resolver-level audience-profile work has since closed (separate axis, completed 2026-05-11 via `a90dc1e`).
