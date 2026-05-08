# SpecOrigin cross-scope manifest

The meta-orchestrator and scope-planners read this file to discover what is available without pre-loading every planner spec or SKILL.md body. **Name + one-line description per entry.** Detailed bodies are loaded only when needed.

**Authority:** [ADR-001 §Roles-and-contracts](../../docs/decisions/ADR-001-specorigin-architecture.md). The manifest is the lightweight discovery surface; chaining logic lives in planners, not here.

## Planners

| Planner          | Description                                                                                  | Status       |
| ---------------- | -------------------------------------------------------------------------------------------- | ------------ |
| `re/planner`     | Stateless planner for the requirements-engineering scope. Consults `sec/planner` on triggers. | Phase 1      |
| `arch/planner`   | Stateless planner for the architecture scope. Consults `sec/planner` on triggers.            | Phase 2 (stub) |
| `sec/planner`    | Stateless planner for security. Primary for standalone reviews; consulted from `re/`+`arch/`. | Phase 2 (stub) |
| `dev/planner`    | Development scope planner.                                                                   | v2 (deferred) |
| `qa/planner`     | Quality assurance scope planner.                                                             | v2 (deferred) |
| `ux/planner`     | User-experience scope planner.                                                               | v3 (deferred) |
| `pm/planner`     | Project-management scope planner.                                                            | v3 (deferred) |

## Skills

### `re/` — requirements engineering

| Skill                          | Description                                                                                       | Status       |
| ------------------------------ | ------------------------------------------------------------------------------------------------- | ------------ |
| `re/extract-requirements`      | Extract structured requirements from source documents (PDFs, transcripts, brownfield baselines).  | Phase 1      |
| `re/validate-requirements`     | Apply the SpecOrigin requirements-validation rule set; emit a defect list.                        | Phase 1 (stub) |
| `re/business-use-cases`        | Derive Business Use Cases from a validated requirements set.                                      | Phase 1 (stub) |
| `re/quality-scorer`            | Score a requirements set against the SpecOrigin RE quality rubric.                                | Phase 1 (stub) |
| `re/governance-check`          | Final gate: completeness, traceability, and policy gates declared in `configs/re/`.               | Phase 1 (stub) |
| `re/clarification-handler`     | Resolve outstanding ambiguities flagged by validation; update the requirements set.               | Phase 1 (stub) |

### `arch/` — architecture

*Phase 2 deliverable. ~10 skills planned. Specifics resolved in Phase 2.*

### `sec/` — security

*Phase 2 deliverable. ~6 skills planned (policy-check, threat-model, compliance-check, plus tool-wrapper skills for SAST/SCA/secret-scan). Specifics resolved in Phase 2.*

### v2 / v3 scopes

*`dev/`, `qa/` (v2), `ux/`, `pm/` (v3) — deferred. Architecture supports them from day 1 per ADR-001 §Roles-and-contracts; implementation phased.*

## Update protocol

- The manifest is **hand-edited**, not generated. Adding a skill or planner under `.specorigin/{skills,planners}/` requires a corresponding manifest line in the same change.
- CI lints the manifest against the actual `.specorigin/` tree. A skill or planner that exists on disk but not here, or vice versa, is a CI failure.
- Status values: `Phase N` (active), `Phase N (stub)` (placeholder authored, real content in flight), `vN (deferred)`, or `superseded by <ref>`.
