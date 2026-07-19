# ADR-011: Planning as skills — planners repackaged, meta dispatches directly

- **Status:** Accepted
- **Date:** 2026-07-18
- **Deciders:** Project author
- **Supersedes:** — (amends ADR-001 §Roles-and-contracts packaging structure)
- **Superseded by:** —
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts (three roles; meta = mechanism, planners = cognition — the role split is **kept**, only the packaging changes); [ADR-005](ADR-005-prompt-cache-strategy.md) (envelope cost); [ADR-009](ADR-009-skill-taxonomy.md) (the permissive packaging doctrine this ADR applies to planners); [ADR-010](ADR-010-operation-modes.md) (M3 needs planning à la carte); [operation-modes concept study](../studies/2026-07-17-operation-modes-concept.md)

## Context

Planners currently occupy their own packaging type (`planners/<scope>.planner.md`, emitted as runtime agents). Three pressures converge against that:

1. **M3 (skills-only plugin mode, ADR-010)** wants planning à la carte: a plugin user invoking `re/plan` and receiving a plan their host agent follows. A planner locked in an agent packaging type cannot ship in a skill pack.
2. **Token cost.** Planner-as-agent forces the isolated-subagent dispatch mode always, even for light single-scope goals where inline planning is cheaper. Skills get a dispatch-mode decision per invocation (inline / subagent / parallel — the `spor:execute` doctrine); planners should too.
3. **ADR-009 already made the doctrinal move.** "SKILL.md may carry agency; the contract is frontmatter, not file type." A planner is, in ADR-009 terms, a **capability that produces a `PlannerOutput` artifact** — `kind: capability, exec: llm`, schema-validated output. It fits the skill mold.

The earlier objections to folding planners into skills (consultation independence, context isolation, cache strategy) conflated **packaging with invocation**: all three are properties of *how a planning unit is dispatched*, not of *what file type it lives in*. A planning-skill dispatched in a fresh subagent context has identical independence and isolation to a planner-agent. What must be protected is the dispatch discipline — hence D3 below.

Structural survey (2026-07-17): all 8 planner bodies share an identical 8-section skeleton (114–176 lines); scope-specific substance concentrates in `Planning logic` and `Cross-planner consultation triggers`. The 8 planners are already one protocol + 8 doctrine packs.

## Decision

### D1 — Repackage: `planners/<scope>.planner.md` → `skills/<scope>/plan/SKILL.md`

Each planning unit becomes a skill with frontmatter `kind: capability`, `exec: llm`, `produces: <scope>/plan/planner-output.json` (per `PlannerOutput.schema.yaml`). The **role split of ADR-001 is unchanged**: meta = mechanism, planning cognition = in the planning-skills, work = in the other skills. Only the packaging boundary moves; the architectural boundary is now carried by frontmatter contract, per ADR-009.

### D2 — The meta dispatches planning-skills directly (no intermediate planner-agent)

For a PLAN round the meta selects the primary scope's `plan` skill, dispatches it, honours its consultation requests, and composes the result — the same mechanics as today, minus one packaging indirection. An intermediate "single planner agent that uses planning-skills" is rejected (Alternatives, A): its routing/composition duties duplicate the meta's PLAN & APPROVE mechanism and add an envelope layer to every plan.

### D3 — Consultations are always isolated dispatches (doctrine)

The independent-verdict property — and sec's block-on-timeout authority specifically — lives entirely in the consulted scope reasoning in a fresh context. **A consultation is never inlined**; inline consultation is the plan judging itself. Pinned as a sentence in the meta-orchestrator body and by a doctrine test. The consultation *policy* (1-hop limit, per-round caps, per-planner timeout verdicts) stays in `configs/specorigin.yaml`, enforced by the meta, unchanged.

### D4 — Dispatch mode by weight

Primary planning dispatches follow the standard skill dispatch-mode decision: **inline** for light, single-scope goals (the token win motivating this ADR); **single-shot subagent** for state-rich planning (everything a planner reads would otherwise land in the meta's context and be re-paid every subsequent turn). The `spor:plan` command documents the same inline/subagent criteria `spor:execute` uses for skills.

### D5 — Trigger declarations move to frontmatter

Cross-planner consultation triggers become structured frontmatter of the planning-skills (`consults:` with trigger conditions), replacing prose sections. The meta reads them mechanically; the landscape-study differentiator (declared multi-scope consultation) survives in the declarations + D3's isolation discipline, not in file type.

### D6 — Shared protocol factored, caps preserved

The common 8-section protocol skeleton is factored into `templates/_shared/` include blocks (existing include-expansion machinery); each planning-skill carries only its scope doctrine. The planner line caps (≤200 target) carry over as caps on the planning-skills; the `planner-invocability` doctrine (`user-invocable: false` in envelope builds, single-conductor discipline) follows the files — the test is migrated, not dropped.

### D7 — Standalone planning for M3

Planning-skills may declare `standalone: true` (ADR-010 D5): invoked à la carte they produce an **advisory plan** for the host agent — no PLAN & APPROVE, no dispatch authority, clearly labeled as such in the output. In envelope mode nothing changes: plans bind only through the meta's approval flow.

## Implementation notes

- Build: `.github/agents/<scope>-planner.agent.md` emissions are replaced by skill emissions; `build.yaml` planner target rows retire; the meta remains the only emitted agent besides the runtime's own defaults.
- Migration is file moves + frontmatter + include factoring; the `PlannerOutput` schema, consultation config, and circuit-breaker logic are untouched.
- Sequencing (ADR-010 execution plan): before the plugin build target (Phase C), so planner files migrate once; independent of workbench Phase A.

## Alternatives considered

### A. Single planner-agent using planning-skills

Middleman: its routing, consultation protocol, and composition duplicate the meta's PLAN & APPROVE mechanism; every plan pays meta + planner-agent + N skill envelopes. Rejected.

### B0. Status quo — 8 planner-agents

Locks the expensive dispatch mode for every plan, blocks M3 planning à la carte, and maintains a packaging type whose only remaining function is signaling a boundary that frontmatter now carries. Rejected.

### C. One merged planning-skill for all scopes

Same failure as a single planner prompt: all scopes' doctrine paid on every invocation, and consultation collapses into self-judgment within one context. Rejected — scope-per-skill with D3 isolation is the point.

## Consequences

### Positive

- Planning ships in M3 skill packs; `<scope>/plan` becomes part of the adoption funnel.
- Light plans get cheap inline dispatch; heavy plans keep isolation — cost follows weight instead of packaging.
- One packaging mechanism (skills) for all cognition; planner protocol factored once.
- Consultation model preserved and made *more* explicit (structured `consults:` frontmatter instead of prose).

### Negative / risks

- The file-type signal ("planners are not skills") disappears; mitigated by frontmatter contract + migrated doctrine tests (D6).
- Inline planning done carelessly on heavy goals bloats the meta's context; mitigated by D4's documented criteria.
- Consultation isolation now depends on doctrine + test rather than packaging impossibility; D3's test is therefore load-bearing, not decorative.

## Adoption plan

Single migration work package (see the operation-modes execution plan, WP1): factor shared blocks → move files + frontmatter → rewire meta/`spor:plan` → migrate build targets and doctrine tests → full CI. Promotion of this ADR to Accepted follows the migration landing green.

## Amendment history

- **2026-07-18** — Initial draft (author confirmed Option B, 2026-07-18).
- **2026-07-18 (rename)** — The conductor renamed **meta-orchestrator → orchestrator**: with planners repackaged as skills there is no lower orchestration tier for "meta-" to refer to. Canonical file now `specorigin/orchestrator/orchestrator.md`; build kind, lock scope, config caps key, and emissions follow. `RunLock.meta_orchestrator_hash` keeps its v1 field name for recorded-lock validity (renames at schema v2 with ADR-010 D4). "Conductor" remains the prose metaphor.
- **2026-07-18 (migration)** — Two findings from the WP1 landing: (1) the planned factoring commit was **empty** — no planner section is verbatim-identical across the 8 bodies (structure is shared, text is scope-tailored), so there was nothing the include mechanism could extract without changing bytes; D6's factoring applies only if the prose is ever deliberately harmonized. (2) Identity scheme: planning-skill identities are `<scope>/plan`; `PlannerOutput`/`RunLock` patterns accept legacy `<scope>/planner` so recorded runs stay valid. `specorigin/planners/` removed entirely. Status → Accepted (CI green incl. migrated doctrine tests).
