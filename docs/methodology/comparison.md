# SpecOrigin vs. the SDD framework landscape

- **Type:** living comparison (update as peers evolve)
- **Source:** [2026-07-16 landscape study](../studies/2026-07-16-sdd-framework-landscape.md) (public sources cited there); SpecOrigin column grounded in ADR-001/002/006/008/009/010/011.

SpecOrigin column grounded in [`docs/concept.md`](../concept.md) and ADR-001/002/006/008; peer columns derive from the public sources in §8 — cells for Kiro and Tessl in particular are secondary-source claims, not hands-on findings.

| Dimension | **SpecOrigin** | OpenSpec | Spec Kit | BMAD-METHOD | Kiro | Tessl | Superpowers |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Core philosophy** | Methodology-grounded full-SDLC orchestration (`source → spec → implementation → product`) | Delta specs: describe only the change | Constitution-first: project rules every spec inherits | Simulated agile team of role agents | SDD enforced inside the IDE | Spec-as-source: spec is primary, code is output | Engineering process shipped as skills: enforced brainstorm → plan → TDD → review |
| **Spec model / lifecycle** | Durable per-scope JSON specs as the contract; implementation derived and kept consistent via governance checks | Change deltas, archived into a growing source of truth | Per-feature spec + plan + tasks under one constitution | Versioned artifacts per role agent | Per feature: EARS requirements → design doc → tracked tasks | Spec is the maintained artifact; code regenerated from it | Design doc + written plan (bite-sized tasks, exact file paths); no durable spec contract |
| **SDLC scope coverage** | 7 scopes: re / arch / sec / dev / qa / ux / pm, + bridge + integration layers | Requirements / change level | Requirements → plan → tasks | Broad: analyst, PM, architect, UX, dev, QA, tech-writer roles | Requirements → design → implementation tasks | Spec → code | Dev workflow (design → implement → review); no upstream re/sec/ux/pm scopes |
| **Orchestration model** | Orchestrator + 8 stateless scope planning-skills + skills; declared cross-planner consultation triggers | Single agent, prompt conventions | Single agent, slash-command workflow | 12+ persona agents handing off artifacts | IDE-embedded agent | Platform-managed | Fresh subagent per plan task; two-stage review (spec compliance, then code quality) |
| **Governance / gates** | Inline gate enforcement with risk→gate coupling (ADR-008); PLAN & APPROVE before execution | Human review of deltas | Constitution as guardrail + human review | Per-agent checklists, human in loop | Task-level approval in IDE | Spec review | Phase gates: next phase blocked until prior completes; TDD (red-green-refactor) enforced |
| **Methodology grounding** | Explicit: IREB CPRE-FL, iSAQB CPSA-F, ISTQB CTFL, UXQB CPUX-F, IPMA ICB 4.0 per scope | None explicit | None explicit | Agile/Scrum role model | EARS requirements notation | None explicit | Author's engineering practice |
| **Runtime coupling** | Runtime-neutral (Claude Code, Cursor, Copilot Agent Mode; ADR-002) | Multi-tool | Multi-tool CLI | Multi-tool | Kiro IDE only (VS Code fork) | Tessl platform | Multi-host since v5.0: Claude Code, Cursor, Gemini CLI, Copilot CLI, Codex, OpenCode |
| **Configuration** | 4-axis profiles: industry × technology × delivery style × audience | — | Constitution | Expansion packs / team configs | Steering files | — | Per-skill conventions |
| **Beyond specs (bridge)** | Rendered diagrams, source/test code, wireframes, clickdummy; integration push to Jira/GitHub/Figma (planned, ADR-006/007) | Code via the coding assistant | Code via the coding assistant | Docs + code via role agents | Code in the IDE | Generated code | Code via Claude Code |
| **Brownfield fit** (per literature) | Designed for both; derives specs from existing source documents | Strong (primary recommendation) | Leans greenfield | Dedicated brownfield mode | Moderate | Leans greenfield | N/A |
| **Target team size** (per literature) | Solo → mid-size team (audience profile axis) | Solo / small | Scaling teams | Multi-team enterprise | Individual IDE users | Platform teams | Individual |
| **License / status** | Private, pre-release (Phase 0+) | OSS, ~52k stars mid-2026 | OSS (GitHub) | OSS MIT, v6.x | Commercial (AWS) | Commercial | OSS, ~225k stars mid-2026; in official Claude Code plugin marketplace |

Reading of the matrix: SpecOrigin is alone in three rows — **methodology grounding**, **governance/gates** (risk→gate coupling), and **multi-scope planner orchestration with declared consultation triggers**. Its nearest structural neighbor is BMAD (breadth of roles), but BMAD encodes breadth as personas while SpecOrigin encodes it as stateless planners + skills under one orchestrator; its nearest philosophical neighbor on spec durability is Tessl, but Tessl is platform-bound while SpecOrigin is runtime-neutral. On gate enforcement Superpowers is the closest in spirit — phase-gated, subagent-reviewed — but its gates are process-sequence gates within the dev scope, whereas SpecOrigin's are risk-derived governance gates across all scopes.

## Update log

- **2026-07-19** — extracted from the landscape study into the methodology docs (the study's stated purpose). SpecOrigin column reflects v0.5.0: planning as skills (ADR-011), operation modes incl. workbench + plugin + MCP (ADR-010 WP1–6), fully-declared DAG.
