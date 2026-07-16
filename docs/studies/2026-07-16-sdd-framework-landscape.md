# SpecOrigin — Spec-Driven Development Framework Landscape

- **Date:** 2026-07-16
- **Type:** landscape study (web survey, public sources only)
- **Purpose:** identify the comparison set for positioning SpecOrigin against existing spec-driven / AI-SDLC frameworks; feed a future comparison table in methodology docs.
- **Starting point:** author-known frameworks were OpenSpec, Spec Kit, Superpowers. This study widens the set.

---

## 1. Summary

The spec-driven development (SDD) space has grown to 10–15 named frameworks plus a long tail. Published comparisons converge on four distinct philosophies:

1. **Delta-specs** — describe only what changes; archive into a source of truth (OpenSpec).
2. **Constitution-first** — project-wide rules defined once, every spec inherits them (Spec Kit).
3. **Role-agent simulation** — a simulated agile team of specialized agents (BMAD-METHOD).
4. **IDE-enforced / spec-as-source** — the workflow or the spec itself is the primary artifact, code is output (Kiro, Tessl).

Recommended comparison columns for SpecOrigin docs: **OpenSpec, Spec Kit, BMAD, Kiro, Tessl, Superpowers** — these cover all four philosophies plus the skills-library approach; everything else is a variant of one of them. The resulting matrix is in [§3](#3-comparison-matrix).

SpecOrigin differentiators against the whole set: the **governance envelope / inline gate enforcement** (risk→gate coupling, ADR-008) and the **multi-scope planner consultation model** (stateless scope planners with declared cross-scope triggers). No surveyed framework has an equivalent of either.

---

## 2. Closest peers (natural comparison set)

| Framework | One-line characterization | Comparison axis vs. SpecOrigin |
| --- | --- | --- |
| **OpenSpec** | Delta specs — describe only the change; completed changes archive into a growing source-of-truth. ~52k GitHub stars mid-2026. Strong for brownfield. | Change/spec lifecycle vs. SpecOrigin's canonical sources + build pipeline |
| **Spec Kit** (GitHub) | Spec-first with a project-wide "constitution" that every spec inherits. Suits scaling teams wanting explicit roles. | Constitution vs. SpecOrigin's profiles + governance envelope |
| **BMAD-METHOD** | Simulates a full agile team: 12+ role agents (Analyst, PM, Architect, UX, QA, Dev, Scrum Master, Tech Writer), versioned artifacts per agent. MIT, v6.x shipping spring 2026. Structurally the nearest analog. | Role agents vs. meta-orchestrator + stateless scope planners + skills |
| **Kiro** (AWS) | VS Code fork with SDD built into the IDE: feature description → EARS-notation requirements → technical design → trackable tasks. | IDE-enforced workflow vs. runtime-agnostic promptware |
| **Tessl** | Spec-as-source: the specification is the primary artifact, code is generated output. | Philosophical contrast to canonical-sources → runtime-artifacts model |
| **GSD** ("Get Shit Done") | Lightweight spec workflow for solo / small teams; recurs in the same published comparisons as OpenSpec and Spec Kit. | Minimal-ceremony end of the spectrum |
| **Agent OS** (Builder Methods) | Standards + product docs + spec workflow layered over Cursor / Claude Code. | "Conventions as versioned artifacts" axis |
| **cc-sdd**, **Spec Kitty** | Smaller Kiro-style spec workflows for Claude Code / multi-tool use. | Footnote-level variants |

## 3. Comparison matrix

SpecOrigin column grounded in [`docs/concept.md`](../concept.md) and ADR-001/002/006/008; peer columns derive from the public sources in §8 — cells for Kiro and Tessl in particular are secondary-source claims, not hands-on findings.

| Dimension | **SpecOrigin** | OpenSpec | Spec Kit | BMAD-METHOD | Kiro | Tessl | Superpowers |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Core philosophy** | Methodology-grounded full-SDLC orchestration (`source → spec → implementation → product`) | Delta specs: describe only the change | Constitution-first: project rules every spec inherits | Simulated agile team of role agents | SDD enforced inside the IDE | Spec-as-source: spec is primary, code is output | Engineering process shipped as skills: enforced brainstorm → plan → TDD → review |
| **Spec model / lifecycle** | Durable per-scope JSON specs as the contract; implementation derived and kept consistent via governance checks | Change deltas, archived into a growing source of truth | Per-feature spec + plan + tasks under one constitution | Versioned artifacts per role agent | Per feature: EARS requirements → design doc → tracked tasks | Spec is the maintained artifact; code regenerated from it | Design doc + written plan (bite-sized tasks, exact file paths); no durable spec contract |
| **SDLC scope coverage** | 7 scopes: re / arch / sec / dev / qa / ux / pm, + bridge + integration layers | Requirements / change level | Requirements → plan → tasks | Broad: analyst, PM, architect, UX, dev, QA, tech-writer roles | Requirements → design → implementation tasks | Spec → code | Dev workflow (design → implement → review); no upstream re/sec/ux/pm scopes |
| **Orchestration model** | Meta-orchestrator + 8 stateless scope planners + skills; declared cross-planner consultation triggers | Single agent, prompt conventions | Single agent, slash-command workflow | 12+ persona agents handing off artifacts | IDE-embedded agent | Platform-managed | Fresh subagent per plan task; two-stage review (spec compliance, then code quality) |
| **Governance / gates** | Inline gate enforcement with risk→gate coupling (ADR-008); PLAN & APPROVE before execution | Human review of deltas | Constitution as guardrail + human review | Per-agent checklists, human in loop | Task-level approval in IDE | Spec review | Phase gates: next phase blocked until prior completes; TDD (red-green-refactor) enforced |
| **Methodology grounding** | Explicit: IREB CPRE-FL, iSAQB CPSA-F, ISTQB CTFL, UXQB CPUX-F, IPMA ICB 4.0 per scope | None explicit | None explicit | Agile/Scrum role model | EARS requirements notation | None explicit | Author's engineering practice |
| **Runtime coupling** | Runtime-neutral (Claude Code, Cursor, Copilot Agent Mode; ADR-002) | Multi-tool | Multi-tool CLI | Multi-tool | Kiro IDE only (VS Code fork) | Tessl platform | Multi-host since v5.0: Claude Code, Cursor, Gemini CLI, Copilot CLI, Codex, OpenCode |
| **Configuration** | 4-axis profiles: industry × technology × delivery style × audience | — | Constitution | Expansion packs / team configs | Steering files | — | Per-skill conventions |
| **Beyond specs (bridge)** | Rendered diagrams, source/test code, wireframes, clickdummy; integration push to Jira/GitHub/Figma (planned, ADR-006/007) | Code via the coding assistant | Code via the coding assistant | Docs + code via role agents | Code in the IDE | Generated code | Code via Claude Code |
| **Brownfield fit** (per literature) | Designed for both; derives specs from existing source documents | Strong (primary recommendation) | Leans greenfield | Dedicated brownfield mode | Moderate | Leans greenfield | N/A |
| **Target team size** (per literature) | Solo → mid-size team (audience profile axis) | Solo / small | Scaling teams | Multi-team enterprise | Individual IDE users | Platform teams | Individual |
| **License / status** | Private, pre-release (Phase 0+) | OSS, ~52k stars mid-2026 | OSS (GitHub) | OSS MIT, v6.x | Commercial (AWS) | Commercial | OSS, ~225k stars mid-2026; in official Claude Code plugin marketplace |

Reading of the matrix: SpecOrigin is alone in three rows — **methodology grounding**, **governance/gates** (risk→gate coupling), and **multi-scope planner orchestration with declared consultation triggers**. Its nearest structural neighbor is BMAD (breadth of roles), but BMAD encodes breadth as personas while SpecOrigin encodes it as stateless planners + skills under one orchestrator; its nearest philosophical neighbor on spec durability is Tessl, but Tessl is platform-bound while SpecOrigin is runtime-neutral. On gate enforcement Superpowers is the closest in spirit — phase-gated, subagent-reviewed — but its gates are process-sequence gates within the dev scope, whereas SpecOrigin's are risk-derived governance gates across all scopes.

## 4. Adjacent (compare on one axis only)

- **Taskmaster** (claude-task-master) — PRD → executable task graph. Overlaps with PLAN & APPROVE / action-list composition; no spec governance.
- **Claude Flow**, **SuperClaude** — multi-agent orchestration layers on Claude Code. Comparable on orchestration, not on spec lifecycle.
- **Superpowers** (obra/Jesse Vincent) — examined in depth as a matrix column (§3). Process-enforcement framework shipped as skills: brainstorm → git worktree → written plan → subagent-per-task TDD implementation → fresh-agent review, with each phase gated on the previous. The dominant skills framework by adoption (~225k stars, official Claude Code plugin marketplace, multi-host since v5.0). Compares to SpecOrigin on the skills layer and on gating discipline; has no upstream SDLC scopes, no methodology grounding, and no durable spec contract — its plan artifacts are consumed by execution, not maintained as a source of truth.
- **Beads**, **Feature-Driven-Flow**, **Intent** — planning/task systems named in the 30+ framework map; not independently assessed here.

## 5. Out of scope

General agent frameworks (CrewAI, LangGraph, AutoGen, OpenDevin/Devika) and AI IDEs as such (Cursor, Windsurf) — orchestration substrates or editors, not SDLC methodologies.

## 6. Meta-resources

- [specs.md/compare](https://specs.md/compare/overview) — living comparison matrix of spec-driven tools.
- [From Prompt to Process: a Process Taxonomy and Comparative Assessment of Frameworks Supporting AI Software Development Agents](https://arxiv.org/pdf/2606.04967) (arXiv) — academic taxonomy SpecOrigin could be positioned against or cite.
- [spec-compare](https://github.com/cameronsjo/spec-compare) — research repo comparing Spec-Kit, Spec Kitty, BMad, OpenSpec, Kiro, Tessl incl. git-worktree analysis and decision frameworks.

## 7. Selection guidance found in the literature

- Brownfield → OpenSpec (primary), selective BMAD brownfield mode.
- Greenfield → BMAD or Spec Kit viable.
- Solo/small team → GSD or OpenSpec; scaling team with explicit roles → Spec Kit; multi-team enterprise → BMAD.
- Key differentiator per Augment Code: whether specs are *static planning documents* or *operational infrastructure* agents execute against (spec lifecycle, orchestration scope). SpecOrigin sits firmly on the operational-infrastructure side.

## 8. Sources

- [BMAD vs Spec Kit vs OpenSpec — Reenbit](https://reenbit.com/bmad-vs-spec-kit-vs-openspec-choosing-your-spec-driven-ai-framework/)
- [6 Best Spec-Driven Development Tools for AI Coding in 2026 — Augment Code](https://www.augmentcode.com/tools/best-spec-driven-development-tools)
- [Spec Kit vs BMAD vs OpenSpec: Choosing an SDD Framework in 2026 — DEV Community](https://dev.to/willtorber/spec-kit-vs-bmad-vs-openspec-choosing-an-sdd-framework-in-2026-d3j)
- [9 Best AI Tools for Spec-Driven Development in 2026 — MarkTechPost](https://www.marktechpost.com/2026/05/08/9-best-ai-tools-for-spec-driven-development-in-2026-kiro-bmad-gsd-and-more-compare/)
- [A Map of 30+ Agentic Coding Frameworks — Medium (Vishal Mysore)](https://medium.com/@visrow/spec-driven-development-is-eating-software-engineering-a-map-of-30-agentic-coding-frameworks-6ac0b5e2b484)
- [Spec-driven AI coding: Spec-kit, BMAD, Agent OS and Kiro — Medium (Tim Wang)](https://medium.com/@tim_wang/spec-kit-bmad-and-agent-os-e8536f6bf8a4)
- [I Tested Three Spec-Driven AI Tools — ranthebuilder.cloud](https://ranthebuilder.cloud/blog/i-tested-three-spec-driven-ai-tools-here-s-my-honest-take/)
- [obra/superpowers — GitHub](https://github.com/obra/superpowers)
- [Superpowers: How I'm using coding agents — Jesse Vincent](https://blog.fsck.com/2025/10/09/superpowers/)
- [Superpowers: a skills framework that pulls coding agents back into engineering process — knightli.com](https://knightli.com/en/2026/05/15/obra-superpowers-agentic-skills-framework/)

---

*Provenance note: all content in this study derives from public web sources listed above and from SpecOrigin's own design documents. No proprietary material was consulted.*
