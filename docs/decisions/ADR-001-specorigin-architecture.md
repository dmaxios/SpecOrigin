# ADR-001: SpecOrigin Architecture and Provenance

- **Status:** Draft
- **Date:** 2026-05-08
- **Deciders:** Project author (SpecOrigin)
- **Supersedes:** —
- **Superseded by:** —

> **Naming.** `SpecOrigin` is the project's name. (Confirmed 2026-05-11; see amendment history.) Where the architecture genuinely depends on a name (CLI command, agent file name), this ADR uses `meta-orchestrator` as a neutral placeholder for the conductor role.

## Context

SpecOrigin is a runtime-neutral, spec-driven SDLC framework. The framework is composed of:

- A single user-facing **meta-orchestrator** that owns the conversation and dispatches work
- Per-scope **scope-planners** that own scope-specific planning cognition
- Per-scope **skills** that own execution

The framework targets the full SDLC across seven scopes — `re/` (requirements), `arch/` (architecture), `sec/` (security), `dev/` (development), `qa/` (quality), `ux/` (user experience), `pm/` (project management). v1 implements three scopes (`re/` + `arch/` + `sec/`); v2 adds `dev/` + `qa/`; v3 adds `ux/` + `pm/`. The architecture supports all seven from day 1.

This ADR is the **foundational decision** for SpecOrigin. It is the binding source of truth for:

1. The roles that exist (meta-orchestrator, scope-planner, skill) and their contracts
2. The cross-cutting consultation mechanism between planners
3. The single workflow schema (frozen planner output)
4. The runtime-neutrality requirement (Copilot + Claude Code parity, enforced by build step + CI)
5. The design principles that bind every Phase deliverable
6. The **provenance discipline** that governs what may and may not be authored into SpecOrigin

Subsequent ADRs (ADR-002 onward) refine, extend, or amend this decision. Where a Phase deliverable conflicts with this ADR, this ADR wins until amended.

The decision being recorded is *not* whether to build a spec-driven framework — that is the project mission. The decision is **the specific shape** of that framework: three roles, one consultation mechanism, one workflow schema, dual-runtime parity as a tested invariant, and provenance discipline that allows public OSS publication.

## Decision

SpecOrigin's foundational architecture is **meta-orchestrator + scope-planners + skills**, governed by the design principles, the cross-planner consultation contract, and the provenance discipline set out below.

### Roles and contracts

Three roles, three explicit contracts. Each role exists in exactly one canonical location under `.specorigin/`.

#### Meta-orchestrator (single, cross-scope)

- Single conductor file at `.specorigin/meta/meta-orchestrator.md`.
- **Owns:** conversation with the user, PLAN & APPROVE flow, cross-scope manifest reading, plan composition, dispatch (inline vs subagent), inline cross-cutting gate enforcement, project-data bootstrap.
- **Does not own:** scope-specific planning logic. Scope-specific cognition lives in scope-planners.
- **Prompt size cap:** ≤ 250 lines (target), ≤ 400 lines (hard cap). If the cap is exceeded, the architecture has leaked planning logic upward — the fix is moving responsibilities back into a scope-planner, not raising the cap.

#### Scope-planner (one per scope, stateless)

- One planner per scope at `.specorigin/planners/<scope>.planner.md`.
- **Owns:** scope-specific planning cognition. Given (user goal, phase context, available skills in this scope), emits an ordered action list.
- **Stateless:** invoked at PLAN time only; output is data, not control flow. Does not execute skills.
- **Prompt size cap:** ≤ 200 lines per planner (target). If a scope's planning legitimately needs more, split the planner into sub-specialists (e.g., `<scope>/planner-greenfield` + `<scope>/planner-brownfield`) — never raise the cap.
- **Tool surface:** the `agent` tool, restricted by an explicit `agents:` allowlist (declarative, not inferred). A planner cannot consult another instance of itself.

#### Skill (per scope, execution unit)

- Skills live at `.specorigin/skills/<scope>/<name>/SKILL.md`.
- **Owns:** execution of a single, well-scoped capability.
- **Skeleton (mandatory):** six sections — `When to Use`, `Prerequisites`, `Skill Execution`, `Outputs`, `Error Handling`, `Definition of Done`. Frontmatter has exactly two keys: `name`, `description`.
- **Self-contained:** domain methodology lives inside the skill (in `Skill Execution`) or — when shared across multiple skills — under `.specorigin/templates/` as a referenced template. There is no separate `instructions/` indirection layer.
- **Dispatched directly** by the meta-orchestrator at execute time (inline for light skills, single-shot subagent replicas for heavy skills, parallel replicas over N input units when fan-out is warranted).
- **Runtime-agnostic:** the same `SKILL.md` runs in Copilot Agent Mode and Claude Code.

#### Schemas (data contracts)

Every boundary between roles is mediated by an explicit schema in `.specorigin/schemas/`. Free-form data exchange between roles is forbidden (see `Design-Principles-Reference` → contract-driven). The four foundational schemas (Phase 0 deliverable):

- `PlannerOutput` — common output shape all planners emit: `actions[]` (skill ref + parameters + dependencies + rationale), `clarifications_needed[]`, `confidence`, `metadata`.
- `PlannerConsultationRequest` — primary planner's intent + draft action list + question being asked.
- `PlannerConsultationResponse` — recommended skills + dependencies + rationale + optional veto/warning.
- `WorkflowDescriptor` — frozen subset of `PlannerOutput` (drops `clarifications_needed[]`, `confidence`; otherwise identical). Single schema for both live planner emission and frozen workflow files.

#### PLAN & APPROVE

The meta-orchestrator presents the composed cross-scope action list to the user *before any skill executes*. The user may approve, request changes, or veto. Skill execution begins only after explicit approval. PLAN & APPROVE applies uniformly across scopes; it is not a per-scope feature.

#### FIRE & JUDGE

The user's approval at PLAN & APPROVE is itself the **fire** act — no separate gesture is required. Once approved, the meta-orchestrator runs the approved action list autonomously, without prompting the user for mid-run input. The user's next meaningful touch-point is evaluation of the completed run's artifacts — **judge** — at which point they accept the output, request a revision (which opens a new PLAN & APPROVE cycle with the completed artifacts as context), or reject. Revision can be **scoped** (e.g. "revise [WU-0007, MS-0003], accept the rest") rather than whole-run; the new PLAN & APPROVE cycle then targets only the named artifacts and preserves the accepted ones as fixed context.

> **Relationship to established terminology.** The FIRE phase is a **Human-on-the-Loop (HOTL)** execution period in the sense used in autonomous-systems literature (as opposed to Human-in-the-Loop / HITL, where the human approves each step). PLAN & APPROVE is the HITL gate; FIRE is the HOTL period that follows it. JUDGE is SpecOrigin's explicit name for the re-entry point that HOTL literature leaves implicit — the deliberate, post-run evaluation act that either closes the run or opens a new PLAN & APPROVE cycle. The term FIRE & JUDGE is SpecOrigin-original; the underlying HITL/HOTL distinction is industry-standard.

**Non-interactive execution contract.** Any clarification not resolved at PLAN & APPROVE time must block the dependent action, never interrupt the user mid-run. A deferred clarification is an explicit blocker recorded in the plan; it does not become a live mid-run prompt.

**Failures (gate or execution) trigger replanning, not improvisation.** When an inline gate fails, a governance check rejects an artifact, a subagent returns malformed output, or a skill execution times out, the meta-orchestrator re-invokes the relevant planner with the failure context. The revised plan is presented as a new PLAN & APPROVE round. The orchestrator never makes mid-run judgment calls on the user's behalf and never surfaces mid-run questions to the user; failures route through the same gate that the user already trusts.

**Environment-level prompts are out of scope of this contract.** Tool installation (`gitleaks`, `semgrep`, `trivy`, etc.), container OAuth / `claude /login`, vault unlock, host credential refresh — these are operator concerns handled before the run begins, not run-time interactions mediated by the orchestrator. The non-interactive contract governs orchestrator → user interactions during FIRE; it makes no promises about external tooling whose runtime requirements are an operator setup concern.

Together, PLAN & APPROVE and FIRE & JUDGE define SpecOrigin's human-interaction lifecycle: *design collaboratively, execute autonomously, evaluate deliberately*.

### §Cross-Planner-Consultation

Rather than the meta-orchestrator carrying mode-routing logic for cross-cutting concerns (e.g., security in normal pipelines vs standalone security review), planners consult one another directly. The meta picks one **primary planner** per user intent; the primary consults others when its declared trigger rules fire.

Three classes of cross-cutting interaction collapse into a single mechanism:

| User intent                                                            | Primary planner    | `sec/planner` consultation                                    |
| ---------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------- |
| Build/extend a system (normal SDLC pipeline)                           | `re/` or `arch/`   | Consulted on trigger (data sensitivity, regulatory, etc.)     |
| Run a standalone security review on an existing project                | `sec/`             | Not consulted — `sec/` is primary                             |
| Cross-cutting security gate fires during a normal pipeline (sec veto)  | Same as triggering | Re-invoked with veto context; consults `sec/` for remediation |

**Consultation contract.** A primary planner consults a peer by emitting a `PlannerConsultationRequest`; the consulted planner returns a `PlannerConsultationResponse`. The primary integrates the response into its own `PlannerOutput`. Both schemas are defined in `.specorigin/schemas/`.

**Trigger rules.** Each consulting planner declares **explicit, declarative rules** for when to consult others — short rule blocks (≤ 10 lines per planner), not free-form judgment. Initial v1 triggers for `re/planner` → `sec/planner` and `arch/planner` → `sec/planner`:

- Data sensitivity signals (PII, PHI, financial, credentials in scope)
- Regulatory framework mentions (GDPR, HIPAA, PCI-DSS, SOC2, ISO27001)
- Authentication / authorization in scope
- External integrations (third-party APIs, partner systems)
- User-tier or trust-boundary changes

Without explicit triggers, planners tend to consult on every goal "just to be safe," doubling envelope cost. Declarative triggers are the load-bearing constraint that keeps consultation cost bounded.

**Recursion cap.** A consulted planner **cannot consult further** (1-hop limit). This prevents consultation chains that blow envelope cost. Enforced declaratively via the `agents:` allowlist (consulted planners have an empty allowlist for further consultation in v1).

**Generalization.** Consultation is a general capability, not a security-specific feature. It generalizes to v2/v3 scopes (e.g., `dev/planner` consulting `arch/planner` for precommitted architectural decisions; `qa/planner` consulting `dev/planner` for implementation surface to test).

### §Workflows-as-Planner-Output

A workflow is a **frozen planner output**. There is one schema for both states:

- **Live state:** `PlannerOutput` (planner emission during a PLAN round, includes `clarifications_needed[]` and `confidence`).
- **Frozen state:** `WorkflowDescriptor` (file under `.specorigin/workflows/<scope>/<name>.workflow.yaml`, drops the live-only fields).

The `freeze` command promotes an executed `PlannerOutput` to a `WorkflowDescriptor` for reuse. The meta-orchestrator dispatches against either form with **uniform** retry / error / clarification handling — there is no separate state-machine engine, no per-workflow ceremony for transitions, retries, or error states. Errors and retries are handled uniformly by:

- Per-skill `Error Handling` section (Definition of Done + escalation)
- Meta-level uniform retry policy (configured in `.specorigin/configs/`)
- Planner re-invocation when a skill emits a recommendation that requires replanning

**Workflow library starts empty.** SpecOrigin v1 ships with no pre-authored static workflows. Workflows accumulate via the promotion path: run interactive mode, freeze the resulting plan, repeat for recurring patterns. The act of using SpecOrigin generates its workflow library.

### §Runtime-Neutrality

Runtime neutrality is a **tested invariant**, not a documentation claim. Three mechanisms enforce it:

1. **Single canonical source.** `.specorigin/` holds the hand-edited source of truth for every framework artifact (meta, planners, skills, commands, workflows, schemas, configs, templates, hooks). Runtime-specific files are never hand-edited.

2. **Build step.** `specorigin build` reads `.specorigin/` and emits runtime-specific artifacts:
   - **Copilot targets:** `.github/agents/`, `.github/prompts/`, `.github/instructions/`, hook frontmatter on agents.
   - **Claude Code targets:** `.claude/agents/`, `.claude/commands/`, `.claude/settings.json`.
   Generated artifacts are **committed** (not gitignored). CI fails if generated artifacts are out of sync with `.specorigin/`. An optional `specorigin watch` sibling auto-syncs on save during development.

3. **Dual-runtime CI gate.** CI runs a SpecOrigin-authored validation fixture through both runtimes and asserts artifact equivalence. If a SpecOrigin change works in one runtime but not the other, CI fails. This is a smoke test in Phase 0 and extends to the full v1 pipeline in subsequent phases.

**Runtime-neutral tool vocabulary.** Canonical files use generic verbs (`read`, `edit`, `bash`, `agent`); the build step maps them to runtime-specific tool names via a vocabulary table. Runtime concepts do not leak into source files.

**Hook lifecycle asymmetry is exposed where irreducible.** Some hooks (e.g., `SubagentStart` in Copilot, `PreToolUse` in Claude Code) do not fully map across runtimes. Such hooks carry an explicit `runtime: copilot-only` or `runtime: claude-only` tag in `.specorigin/hooks.yaml`; the build step honors them. Asymmetry is exposed, not hidden.

### §Design-Principles-Reference

Every Phase deliverable, gate predicate, and design choice is evaluated against the following principles. ADRs and new mechanisms must explicitly cite which principles drive the change and which (if any) are compromised. **Quality principles** are trade-off rules applied per decision; **architecture and implementation principles** are uniform constraints — deviations require an ADR amendment.

#### Quality principles (trade-off rules)

1. **Performance** — high throughput, low response time, low token consumption. Token-savings gates have a ≥ 30% floor (Phase 1) net of planner envelope cost; ≥ 50% stretch (Phase 1) and ≥ 65% stretch (Phase 3 E2E). Performance is a measured gate predicate, not an aspirational target.

2. **Simplicity** — KISS, no needless abstraction. One role per file; single workflow schema (no separate state-machine format); no dual-mode special cases. Every new mechanism must justify itself against the simpler alternative with a concrete user-facing benefit.

3. **Usability** — intuition for the user. PLAN & APPROVE before execution; FIRE & JUDGE after approval (non-interactive execution, human re-engages only at judgment); functional scope names (`re/arch/sec/...`) for discoverability; artifacts on disk so runs are inspectable; dual-runtime parity so the user picks their IDE.

**Trade-off rules.** Performance vs simplicity → simplicity unless measurement shows a > 30% gain. Simplicity vs usability → usability. Performance vs usability → usability. When all three pull together, the decision is easy. When they pull apart, the resolution is documented in the relevant ADR.

#### Architecture principles (structural commitments)

4. **Contract-driven** — every boundary between roles is mediated by an explicit schema in `.specorigin/schemas/`. Free-form data exchange between roles is forbidden. Adding a new boundary starts with the schema; the implementation follows the contract.

5. **Configuration-driven** — paths, limits, thresholds, and policies live in `.specorigin/configs/`. Project-data layout, hooks, consultation triggers, profile settings, retry policies — all in config. Behavior is parameterized at runtime, not hardcoded.

#### Implementation principles (coding discipline)

6. **No hardcoded fields** — values that could sensibly differ across projects go in config; hardcoding is the exception with explicit justification (true invariants, internal-only constants, performance-critical paths).

7. **Pattern-driven** — reuse established standards (JSON Schema, YAML, ADR-Nygard, semver, MCP, CloudEvents, PlantUML, BABOK, STRIDE) rather than inventing equivalents. Deviating from a standard pattern requires an ADR.

8. **Script-first for deterministic tasks** — deterministic transformations (parsing, validation, templating, format conversion, file moves, manifest aggregation, schema validation, build transforms) are scripts. LLM round-trips are reserved for genuine domain reasoning, content generation requiring judgment, and user-facing dialogue. Most of `specorigin build`, `specorigin watch`, schema validation, and manifest aggregation are scripts.

#### Composition

A quality trade-off cannot override an architecture commitment without an ADR amendment. A user-facing simplicity gain cannot override schema discipline. "But this could be done with an LLM call" is not a justification when a script suffices. In practice, all eight principles align in the same direction for most decisions; tensions are documented when they occur.

### §Provenance

SpecOrigin is an **independent original work** in the AI-assisted SDLC field. The author is separately involved professionally with a proprietary project in the same field; SpecOrigin's goals, design, and architecture are developed independently and do not derive from any proprietary work. The framework synthesizes publicly-published methodologies, industry-standard patterns, and the author's own ideas.

This clause is **binding** for every Phase deliverable in this project. Any deliverable that violates these rules is not accepted into the repository.

#### Allowed (idea-level reuse + industry standards)

- **General architectural patterns** that are not specific to any one product or proprietary system: multi-phase agent SDLC, planner/skill role separation, single-shot specialists with orchestrator-dispatched parallelism, PLAN & APPROVE before execution, FIRE & JUDGE as the non-interactive execution + deferred-judgment contract, cross-planner consultation as a general capability, contract-driven boundaries, artifact-on-disk discipline.
- **Industry-standard concepts and methodologies:** BABOK, IREB CPRE, iSAQB CPSA, STRIDE, ADR format per Nygard, ISTQB CTFL, UXQB CPUX, IPMA ICB, NIST SSDF, DDD vocabulary per Evans / Vernon, OWASP, CloudEvents, PlantUML, MCP, JSON Schema, semver, OpenSpec lifecycle vocabulary.
- **The author's own ideas** developed independently of any proprietary work.
- **Public-domain ideas** generally (anything not under copyright or trade secret).

#### Not allowed (artifact-level copying)

- **Specific instruction files, prompts, agent definitions, schemas, templates, fixtures, or tests** copied or paraphrased from any proprietary source. Every artifact in `.specorigin/` is authored fresh; the act of authoring derives expressions from public-domain ideas, and the resulting files are SpecOrigin's own.
- **Proprietary terminology.** No elemental, methodology, agent, or product names from any proprietary source. SpecOrigin's vocabulary uses functional names (`re/arch/sec/dev/qa/ux/pm`) and SpecOrigin-original terms.
- **ADR numbers from any proprietary source as authority.** SpecOrigin's ADR sequence starts fresh from ADR-001 (this document). Prior ADR numbers from any proprietary source are not citable; reference instead the underlying public-domain idea or industry pattern.
- **Vendored fixtures, demo data, or measurement baselines from any proprietary source.** The Phase 0 validation fixture and Phase 1 baseline state-machine implementation are SpecOrigin-authored.

#### Documented separation

This section (§Provenance) is the binding statement of allowed and forbidden artifact provenance. Phase 0 and all subsequent phases reference it as the source of truth. Published material in this repository (ADRs, README, OSS-facing docs) carries no proprietary references at any time.

## Consequences

### Positive

- **IP clarity.** Independent original authoring allows public OSS publication without licensing entanglement. Phase 0 setup overhead (CI, repo settings, license headers, schemas, planners, skills, fixture authoring from first principles) is the deliberate trade-off for this clarity.
- **Bounded prompt size by construction.** Meta and planners hold to their caps (≤ 250 / ≤ 200 lines target) because each role's responsibilities are narrow and well-separated. The cap is a tested CI lint rule, not a permanent engineering discipline.
- **Cache stability per scope.** Each scope-planner caches independently. Planning-rule changes in one scope do not bust caches in others.
- **Pluggability per scope.** Replacing how a scope plans becomes "replace `<scope>/planner.md`" — local change, small blast radius.
- **Single workflow schema.** `WorkflowDescriptor = frozen PlannerOutput` eliminates a parallel state-machine format. One schema, two states (live vs frozen).
- **Generalized consultation.** A single mechanism handles all cross-cutting concerns (security in v1; cross-scope dependencies in v2/v3). Adding a new cross-cutting concern is a trigger-rule edit, not an architectural change.
- **Runtime parity is a tested contract.** CI dual-runtime equivalence prevents silent drift between Copilot and Claude Code.

### Negative

- **First-principles authoring takes longer than vendoring would have.** This is the deliberate IP-clarity trade-off. If Phase 0 effort materially exceeds expectations, the v1 skill count is scoped down rather than the provenance discipline compromised.
- **Build-step friction.** Edit canonical → run sync → both runtimes updated adds ~2–5 seconds per change. Mitigated by `specorigin watch` (file-watcher auto-sync).
- **Hook lifecycle asymmetry is irreducible in places.** Some hooks remain runtime-tagged; the build step exposes the asymmetry rather than hiding it.
- **Workflow library starts empty.** Acceptable for v1 — workflows accumulate via the promotion path. Phase 5 may freeze a few representative runs as starters if needed.
- **Planner envelope cost.** Each planner invocation costs envelope tokens at PLAN time. The architecture pays this cost once per planning session (not once per skill fire), and the Phase 1 / Phase 3 token-savings gates measure net of envelope cost.

### Neutral

- **Caps as starting points.** Meta ≤ 250 (target) / ≤ 400 (hard cap) and planner ≤ 200 (target) are confirmed starting points. They may be revisited if Phase 1 measurement shows headroom or pressure — but only via an ADR amendment, not by individual decision drift.
- **Conceptual scope set is locked.** Seven scopes total; v1 is `re/+arch/+sec/`; v2 adds `dev/+qa/`; v3 adds `ux/+pm/`. The architecture supports all seven from day 1; implementation is phased so v1 validation isn't bloated.
- **MCP migration is incremental.** Phase 0 decides which tools migrate to MCP in v1; actual migrations happen in Phase 1+ alongside skill conversion.

## Alternatives considered

### Alternative A — Single meta-orchestrator absorbing all planning logic

A monolithic meta-orchestrator that knows planning rules for every scope. Rejected because:

1. Cache instability — planning-rule changes in any scope bust the meta's cache.
2. Bounded prompt size by construction is lost — the meta would carry rules for all seven scopes simultaneously, requiring a hard cap as a permanent engineering discipline rather than as a structural property.
3. Pluggability per scope is lost — replacing how one scope plans becomes "edit a section of the meta that lives next to six other scopes' rules," with a much larger blast radius.

### Alternative B — Per-scope orchestrators (one orchestrator per scope, plus a top-level conductor)

A four-tier hierarchy: top-level conductor → per-scope orchestrator → specialist → skill. Rejected because:

1. Per-scope orchestrators pay envelope cost on every dispatch (not just at PLAN time), inflating token consumption.
2. The handover ceremony between scopes (cross-scope envelopes, dispatch ledger writes per phase) imposes serialization that does not pay off for the SMB-shaped workloads SpecOrigin targets.
3. Depth-budget burn — four tiers consume context window without organizational justification when one user plays multiple SDLC roles.

### Alternative C — Specialist agents instead of skills

Each domain capability as a full agent rather than a skill under the six-section skeleton. Rejected because:

1. Agent files mix dispatch metadata, role description, methodology, output contract, and tool list, which prevents factoring methodology into reusable templates.
2. The six-section skill skeleton (per public-domain skill patterns) is the smaller, more disciplined contract.
3. Heavy capabilities can still be invoked as single-shot subagent replicas without the agent abstraction.

### Alternative D — Vendored or parallel-constructed artifacts from a proprietary source

Importing or "translating" instruction files, schemas, fixtures, or terminology from any proprietary work to accelerate Phase 0. Rejected because:

1. Forfeits the IP-clarity goal that motivated SpecOrigin's independent authoring in the first place.
2. Creates licensing entanglement that blocks public OSS publication.
3. Carries proprietary terminology and ADR-number references into SpecOrigin, which then have to be reworked anyway.

Independent authoring trades extraction-speed for IP-clarity — a deliberate, binding choice (see §Provenance).

## References

- ADR format per Michael Nygard, "Documenting Architecture Decisions" (public domain).
- BABOK (Business Analysis Body of Knowledge), STRIDE threat-modeling methodology, MCP (Model Context Protocol), JSON Schema, semver — all industry-standard, public-domain references.
## Amendment history

- *2026-05-08* — ADR-001 created in Draft status. Promotion to Accepted is gated on Phase 5 validation per the execution plan.
- *2026-05-13* — §Clean-Room-Scope renamed and reframed as §Provenance. The earlier "clean-room rebuild model" framing overstated SpecOrigin's relationship to any prior proprietary work — SpecOrigin is an independent original work in the AI-SDLC field, not a rebuild of a prior product. The provenance discipline (allowed idea-level reuse vs. forbidden artifact-level copying) is unchanged in substance; only the framing is corrected. Cross-references in ADR-002, docs/concept.md, CONTRIBUTING.md, methodology docs, profile fragments, and the bootstrap-check / drafts-rejection tooling were updated in the same wave.
- *2026-05-11* — Naming finalized: `SpecOrigin` is the project's name (no longer a working name; Phase-6 rename deferral lifted). README, `package.json`, and `.specorigin/configs/project.yaml` updated in the same pass to drop the provisional hedge. The `working_name` field remains defined in `ProjectConfig.schema.yaml` as an optional boolean for future projects that bootstrap with a placeholder name; it is no longer set for SpecOrigin itself.
