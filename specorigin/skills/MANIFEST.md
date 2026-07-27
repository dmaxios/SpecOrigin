# SpecOrigin cross-scope manifest

The orchestrator reads this file to discover which **planners** exist and which scopes they cover. It is deliberately *not* a per-skill catalog: work-skill selection belongs to the scope-planners (ADR-011), and each planner reads its own slice.

Per ADR-005's Tier-1 declaration this file carries **planners + one summary line per scope** — it is prompt-cache prefix re-read on every model call, so per-skill detail lives in the slices (Tier 2), never here.

**Per-scope slices:** `specorigin/skills/<scope>/MANIFEST.md` — name + one-line description + status per skill, plus that scope's applicability block.

**Profiles:** customization artifacts for industry + technology + delivery axes are catalogued in [`profiles/MANIFEST.md`](../profiles/MANIFEST.md). Planners read project pinning from `<framework-root>/specorigin/configs/project.yaml` and inject `parameters.industry_profile_path` / `parameters.tech_profile_path` / `parameters.delivery_profile_path` into actions whose skills declare profile sensitivity.

## Planners

| Planner | Description | Status |
| --- | --- | --- |
| `re/plan` | Stateless planner for the requirements-engineering scope. Emits ordered action lists composed of `re/*` skill invocations. Consults `sec/plan` on declared trigger conditions. | v1 |
| `arch/plan` | Stateless planner for the architecture scope. Emits ordered action lists composed of `arch/*` skill invocations. Consults `sec/plan` on declared trigger conditions. | v1 |
| `sec/plan` | Stateless planner for the security scope. Primary planner for standalone security reviews; consulted from re/ and arch/ on declared trigger conditions. | v1 |
| `dev/plan` | Stateless planner for the development scope. Emits ordered action lists composed of `dev/*` skill invocations. Consults `arch/plan` on architectural-precommit triggers and `sec/plan` on security-design triggers. | v2 |
| `qa/plan` | Stateless planner for the quality-assurance scope. Emits ordered action lists composed of `qa/*` skill invocations. Consults `dev/plan` for implementation surface and `sec/plan` for security-test triggers. | v2 |
| `ux/plan` | Stateless planner for the user-experience scope. Emits ordered action lists composed of `ux/*` skill invocations. Consults `re/plan`, `arch/plan`, `qa/plan` on declared triggers. | v3 |
| `pm/plan` | Stateless planner for the project-management scope. Emits ordered action lists composed of `pm/*` skill invocations. Consults all v1+v2 planners on cross-cutting triggers. | v3 |

## Scopes

| Scope | Discipline | Skills | Slice |
| --- | --- | --- | --- |
| `re/` | requirements engineering | 18 | [`re/MANIFEST.md`](re/MANIFEST.md) |
| `arch/` | architecture | 31 | [`arch/MANIFEST.md`](arch/MANIFEST.md) |
| `sec/` | security | 13 | [`sec/MANIFEST.md`](sec/MANIFEST.md) |
| `dev/` | development | 32 | [`dev/MANIFEST.md`](dev/MANIFEST.md) |
| `qa/` | quality assurance | 19 | [`qa/MANIFEST.md`](qa/MANIFEST.md) |
| `ux/` | user experience | 24 | [`ux/MANIFEST.md`](ux/MANIFEST.md) |
| `pm/` | project management | 14 | [`pm/MANIFEST.md`](pm/MANIFEST.md) |

## Applicability

Skills below are **aspect-gated** (ADR-012 D3): applicable only when the project's effective tech profile declares the named aspect with a value other than `none`. Every skill not listed here is universally applicable.

Do not emit an action for a gated skill whose aspect is unmet. When the user's goal implies one, surface that it was skipped and why — a silent omission reads as "nothing to do here".

- `agent_runtime` — `arch/agent-topology`, `arch/context-architecture`, `dev/emit-agent-definition`, `dev/emit-harness-config`, `dev/emit-prompt`, `dev/emit-skill`, `dev/prompt-standard`, `qa/adversarial-suite`, `qa/emit-evals`, `qa/eval-dataset`, `qa/eval-design`, `sec/agentic-threat-model`, `ux/conversation-design`
- `eval_runner` — `qa/emit-evals`
- `frontend` — `dev/emit-state`, `dev/emit-ui`, `dev/emit-view`, `ux/emit-a11y-test-config`

## Update protocol

- **Generated.** This file is emitted by `<framework-root>/specorigin/scripts/build-manifest.ts` from each SKILL.md / planner.md frontmatter plus statuses sidecar `<framework-root>/specorigin/configs/skill-statuses.yaml`. Hand-editing is detected by `npm run build:check` and fails CI.
- Adding a skill/planner: author the SKILL.md/planner.md, register its status in `skill-statuses.yaml`, run `npm run build` (or specifically `npm run build:manifest`).
- Status values: SDLC scope version — `vN` (live), `vN.M` (incremental addition within version N), `vN (stub)` (placeholder authored, real content in flight), `vN (planned)` (scope identified, authoring deferred), `vN (deferred)`, or `superseded by <ref>`.
