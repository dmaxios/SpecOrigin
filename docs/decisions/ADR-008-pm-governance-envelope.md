# ADR-008: Project Management as the governance envelope

- **Status:** Accepted (promoted from Proposed 2026-06-25 — Phase 1 landed same day: `GovernanceEnvelope` schema + `pm/gate-policy` skill + `pm/planner`/`pm/governance-check` reframe + meta-orchestrator default-floor-plus-overlay wiring, all green through build / schema / DAG / bootstrap / tests. Phase 1b risk-coupling landed 2026-06-25; Phase 2 hook extraction remains pending — harness-gated.)
- **Date:** 2026-06-25
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts (single-conductor doctrine; meta = mechanism, planners = cognition); [ADR-005](ADR-005-prompt-cache-strategy.md) (per-planner cache; "never an envelope cost per gate"); [ADR-007](ADR-007-integration-layer.md) §Governance integration; [`ai-sdlc-vision/vision.md`](../../../ai-sdlc-vision/vision.md) §Phase Model → *The governance envelope*; analysis: [`docs/assessment/2026-06-25-pm-envelope-analysis.md`](../assessment/2026-06-25-pm-envelope-analysis.md)

## Context

The AI-SDLC vision (`vision.md` v0.4.1) makes a structural distinction that SpecOrigin does not yet implement. Security and UX are **cross-cutting disciplines** applied *to* the artifacts in parallel with each lifecycle phase. **Project Management is not** such a discipline — it "governs the flow itself. It owns the quality gates, HITL coordination, risk tracking, and stakeholder communication, and it wraps every lifecycle phase and cross-cutting discipline." The vision draws PM as the **outermost band** of the model — the *governance envelope* — wrapping Security, which wraps UX, which wraps the `Reqs ⇄ Arch ⇄ Impl ⇄ QA ⇄ Deployment` flow.

SpecOrigin today implements PM as a **sidecar scope**, structurally indistinguishable from `sec/` and `ux/`:

- `pm` is a peer in the v3 scope set (`specorigin.yaml` → `scopes.v3: [ux, pm]`).
- `pm/planner` is one of eight stateless, `user-invocable: false` scope-planners.
- Every `pm/*` skill is an **artifact producer** (charter, stakeholder-map, risk-register, schedule, decision-log, status-report) plus render bridges.
- `pm/governance-check` validates **PM's own artifacts only** — it explicitly disclaims flow governance (`pm.planner.md:130`: "PM governance is project-level… scope governance lives in each scope's `<scope>/governance-check`").

The actual **flow governance** the vision attributes to PM is, in SpecOrigin, owned by the **meta-orchestrator**: PLAN & APPROVE, inline gates (schema / per-artifact security / path-discipline), the HITL→HOTL→JUDGE boundary, backward-signal replans, security-veto handling, and circuit breakers (`meta-orchestrator.md:20-22, 119-153`).

Two findings drive this ADR (full reasoning in the analysis report):

1. **The envelope already exists; it just isn't called PM.** SpecOrigin's governance envelope is the meta-orchestrator. The gap is that the envelope role is discharged by the meta while `pm/` is a sidecar whose self-described governance is scoped *out* of flow control. The two are not connected.
2. **The meta-orchestrator wears two hats** — *orchestrator* (mechanism: plan, compose, dispatch) and *governance agent* (gatekeeper: gates, HITL boundary, veto handling). "PM as envelope" is fundamentally a question of whether to separate the governance hat from the orchestration hat — and if so, how.

A third fact bounds the solution space: **both target harnesses (Claude Code, GitHub Copilot) are turn-based, not daemon-based.** There is no persistent LLM agent that can sit around another agent's execution and admit/deny each step in real time. The only real-time interception is a **deterministic hook**, not an agent — a constraint the meta doc already concedes (`meta-orchestrator.md:134`: "real-time interception waits on harness-level hook integration"). So "PM as an always-on governance agent" is not realizable as a literal agent in either harness.

## Decision

**Adopt the policy/mechanism split: PM authors the governance policy (cognition); the meta-orchestrator enforces it (mechanism). PM does not gain runtime control and the framework keeps exactly one conductor.**

This is **Option B, packaged as B1**, in the analysis report's taxonomy. Concretely:

### 1. PM owns gate *policy*, not gate *enforcement*

PM's scope is reframed from sidecar artifact-producer to **author of the governance envelope** — a machine-readable policy artifact declaring:

- **HITL pause points** — which transitions require a human (answering the vision's own open question on HITL granularity).
- **Per-artifact acceptance gates** — what "accepted" means for each artifact class.
- **Risk-threshold pause rules** — how a `critical` risk tightens the gate on related artifacts.
- **Arbitration / decision-authority mapping** — who resolves a conflict.

The meta-orchestrator **reads this policy at run-start and enforces it procedurally**, exactly as it already reads `configs/sec/artifact-gates.yaml`. The meta keeps both hats; only the *source of the rules* moves to PM.

### 2. The framework keeps one conductor

The governance hat stays on the meta. PM expresses governance as **data**, never as control flow. Two hats may be separated for clarity; the head wearing them stays one. A governance component that *decides* (re-plans, arbitrates, admits as an agent) is rejected — it would be a second conductor, violating ADR-001's single-user-facing-surface doctrine.

### 3. Default-floor + overlay (resolves the v3-governs-v1 inversion)

PM is delivered in v3 but the envelope governs v1 (`re/arch/sec`) and v2 (`dev/qa`) gates too. To avoid a hard dependency of v1 on a v3 deliverable, the meta keeps its **built-in default gate policy as the floor** (already true today); the PM governance-envelope artifact is an **overlay that enriches/overrides the defaults when present**. Pipelines without an active PM scope run correctly on the default floor.

### 4. Continuous governance is procedural, never an agent

Per the harness constraint, "PM observes and governs the whole flow" is realized only through mechanism, in three forms — none a second cognition surface:

1. Deterministic hooks (`PreToolUse` / `PostToolUse`) for real-time enforcement.
2. Inline procedural checks the orchestrator calls at gate points.
3. The append-only artifact graph + `run.lock` / audit ledger as the observation record.

A governance step that woke *per gate* would cost a planner envelope each time (violating ADR-005's "never an envelope cost per gate") **and** still not be continuous. Governance must therefore be procedural and policy-driven.

### 5. Phasing

| Phase | What moves | Harness requirement | Risk |
| --- | --- | --- | --- |
| **0** | Docs + this ADR only — name the meta as today's envelope; declare PM-as-policy-author the target | none | none |
| **1** | `GovernanceEnvelope` schema + `pm/gate-policy` skill; meta reads a PM policy overlay over its default inline gates; reframe `pm/planner` | artifact read | low |
| **1b** | Wire `pm/risk-register` thresholds into pause-point policy | artifact read | low |
| **2** | Extract inline-gate + HITL-boundary logic from the meta prompt into deterministic hooks + a procedural governance module reading PM policy | hook support (Claude Code yes; Copilot partial) | medium, gated on hook maturity |

Phase 1 alone delivers the vision-alignment payoff ("PM governs the gates") and needs no harness features. Phase 2 is a **code-organization refactor** — the meta stays the single agent, its prompt slims because enforcement becomes code — and is harness-gated, so it must not block phases 0–1.

## Phase 2 design constraints

These five constraints bound the Phase 2 enforcement-extraction so it does not drift into a second conductor or a brittle hardcoding. They are settled here to avoid re-litigation mid-implementation.

1. **Interpreter over a vocabulary, not hardcoded rules.** The enforcement script is an interpreter over a small, stable set of primitives (mirroring `per-artifact-security-gate.ts` + its 4 `check_type`s). A **rule *instance*** — a specific pause point, acceptance gate, or risk rule in `governance-envelope.json` — is **data**: adding/removing one touches no script and no test. Only **extending the vocabulary** (a new `effect`, a new `trigger`, a new check primitive) touches script + tests. The high-frequency change stays declarative; the low-frequency "new kind of enforcement" pays the code+test tax — by design, so a new primitive gets code review and a pinned test.

2. **Deterministic → script; semantic → model.** Not all policy is mechanizable. Structural/deterministic rules (pause at this artifact, block until approved, tighten on this open risk) are **hook-enforced by script** and cannot be skipped. Semantic acceptance criteria that require judgment (`acceptance_gates[].criteria` free text, e.g. "the out-of-scope list is adequate") **stay model-enforced** (prompt-procedural). Phase 2 enforces the mechanizable subset deterministically; it does not pretend to mechanize judgment.

3. **Referee, not driver.** The Phase 2 governance module is **reactive only**: it fires on events the orchestrator generates (`about to call tool X`, `artifact Y landed`) and renders admit / pause / block on that one step. It **never** decides what runs next, never sequences, never initiates an action. The orchestrator (or `spor:execute`) remains the single engine that runs the planner-delivered workflow; the hook is a turnstile each step passes through. The safety test: *does it ever initiate, or only ever judge what was initiated?* It must only judge — a hook that sequenced or re-planned would be Alternative C (a second conductor) by another name.

4. **Floor policy is YAML config; the per-run envelope is JSON artifact.** A static default-floor policy shipped with the framework (the baseline the per-run envelope overlays) belongs under `.specorigin/configs/pm/` as a hand-authored `.yaml` (like `artifact-gates.yaml`). The per-run `governance-envelope.json` is a skill-produced run artifact (like `charter.json`) and stays JSON. The split follows the repo-wide convention: human-authored framework config = YAML; AI-produced run artifact = JSON. Likely end state is both files coexisting (floor + overlay).

5. **PM call timing — authored at discrete points, enforced as data.** "PM is the always-on envelope" means its *policy* is always in force, **not** that its *agent* runs continuously (infeasible on a turn-based harness anyway, per §4a). PM is invoked only to **establish** the envelope (`pm/charter → pm/risk-register → pm/gate-policy`, before the lifecycle), to **re-author** it on a material change (new high/critical risk, charter/authority change, or backward signal), and to **verify** it at the end (`pm/governance-check`). **During execution PM is not called per gate** — the meta/hooks read the already-emitted `governance-envelope.json` and enforce it (the "never an envelope cost per gate" guarantee). PM's own artifacts also split by dependency: the gate-governance half (charter, risk-register, gate-policy) runs up front; the tracking half (schedule, status-report) interleaves with the flow since it depends on downstream outputs (e.g. the dev PRP critical path).

## Implementation notes

### New artifacts and skills (Phase 1)

- **`GovernanceEnvelope.schema.yaml`** (or `GatePolicy.schema.yaml`) — the contract for the PM-produced policy; a sibling of `ArtifactGatesConfig.schema.yaml`. Defines HITL pause points, per-artifact acceptance gates, risk-threshold rules, and decision-authority mapping.
- **`pm/gate-policy`** (new skill) — emits the governance-envelope artifact. This is the artifact the meta consumes.
- **`pm/governance-check` (re-purposed)** — in addition to validating PM's own artifacts, it verifies the envelope is **coherent and complete**: every lifecycle phase and cross-cutting discipline has a defined gate and an accountable owner.
- **`pm/risk-register` (Phase 1b)** — becomes load-bearing for flow control; `GP-RISK-APPETITE` already encodes a risk→policy link, generalized here to risk→pause-point.

### `pm/planner.md` reframe (Phase 1)

- Today the planner disclaims flow governance; this inverts: PM owns flow-level gate governance, but as **policy**, not runtime control.
- The "run early then done" bootstrap ordering changes: the envelope is **established before** the lifecycle starts (charter + gate policy) and re-consulted at gate failures, not slotted "at any point."
- *What you must not do* gains: PM declares policy, it does not enforce or dispatch — the guard against drifting into a second conductor.

### `meta-orchestrator.md` (Phase 1)

- *Inline gates* (`:128-136`) become **default gate set + PM-policy overlay**, read at run-start the way `configs/sec/artifact-gates.yaml` is read today.
- PLAN & APPROVE and the HITL/HOTL/JUDGE boundary stay in the meta but become **parameterized by PM policy** instead of hardcoded.
- The *Project-data bootstrap* sequence gains a step: resolve/read the governance envelope before dispatch, alongside profile resolution and the source scan.

### Scope / phase model

PM is no longer described as a v3 sibling of `sec/` and `ux/`; it is the **outer band wrapping them**. `sec/` and `ux/` remain inner cross-cutting disciplines. The scope-set config (`scopes.v3`) is unchanged mechanically; the *documentation and planner positioning* change.

### Schema additions (deferred to Phase 1 authoring)

The `GovernanceEnvelope` schema is the only new schema in Phase 1. The security artifact-gates table conceptually becomes one band inside the PM envelope, but mechanically the meta keeps reading both `artifact-gates.yaml` and the PM overlay — no migration of the existing security gate table is required.

## Alternatives considered

### A. Documentation reconciliation only

Declare the meta to be the vision's PM envelope and stop. **Rejected as insufficient** — it gives PM no actual say over the gates; they stay hardcoded in the meta. Retained as Phase 0, not as the terminal state.

### B2. Split governance into a separate *agent*

Make the meta a pure orchestrator and spawn a distinct governance agent. **Rejected** — both harnesses are turn-based, so a continuously-running governance agent is infeasible; a per-gate agent costs an envelope each time and is not continuous. If the agent carried cognition it would be a second conductor (Alternative C). Done safely (policy-only + procedural), it collapses back into the chosen B1. The *procedural* extraction survives as Phase 2; the *agent* form does not.

### C. PM absorbs the meta (PM becomes the conductor)

`pm/planner` owns dispatch + gates outright. **Rejected** — breaks ADR-001's single-user-facing-surface and stateless-planner doctrines; creates two orchestrators; delivers nothing B1 does not.

### D. Per-gate planner consultation

The meta consults `pm/planner` at each gate for a live ruling. **Rejected** — violates ADR-005's "never an envelope cost per gate"; unbounded planning envelope; the same wall the cost-DoS circuit breaker exists to prevent.

## Consequences

### Positive

- **Vision-aligned without architectural upheaval.** PM genuinely governs the gates (it authors the rulebook the gatekeeper obeys) while the meta stays the single enforcement surface.
- **Reuses an established pattern.** The PM governance envelope is the `configs/sec/artifact-gates.yaml` precedent one layer up — a declarative policy the meta reads procedurally.
- **Answers an open vision question.** The gate policy is where HITL granularity ("per phase / per artifact / per risk threshold") is *decided* per project.
- **Risk register stops being inert.** Phase 1b turns risk tracking into a flow-governance input — the concrete payoff of "PM governs where the AI pauses."
- **Phase 1 is additive and low-risk.** No responsibility moves; pipelines without PM run unchanged on the default floor.

### Negative / risks

- **Two-conductors risk (highest).** Mitigated by the policy/mechanism split and a hard "PM declares policy, never enforces or dispatches" guard in `pm/planner` and this ADR.
- **Meta prompt does two jobs until Phase 2.** Until enforcement is extracted to hooks, the orchestration/governance separation lives only in documentation, not in a component boundary. Accepted as interim; Phase 2 addresses it when hook maturity allows.
- **Phase 2 is harness-gated.** Real-time procedural enforcement depends on hook support — solid on Claude Code, partial on Copilot (ephemeral env, weaker hook surface). Phase 2 must not block phases 0–1.
- **`pm/governance-check` scope creep.** Conflating PM-artifact validation with whole-flow envelope validation. Mitigated by splitting responsibilities: `pm/gate-policy` *produces*, `pm/governance-check` *validates*, the meta *enforces*.

## Adoption plan

1. **Phase 0 (this ADR + docs).** Land this ADR as Proposed. Update README / methodology to describe the meta as today's governance envelope and PM-as-policy-author as the target. No behavior change.
2. **Phase 1.** Author `GovernanceEnvelope.schema.yaml` + `pm/gate-policy`; teach the meta the overlay read; reframe `pm/planner` and `pm/governance-check`. Keep the default floor so v1/v2 are unaffected. Promote this ADR to Accepted when Phase 1 lands.
3. **Phase 1b.** Wire `pm/risk-register` thresholds into pause-point policy.
4. **Phase 2 (harness-gated).** Extract inline-gate + HITL-boundary enforcement from the meta prompt into deterministic hooks + a procedural governance module. Gate on Claude Code hook integration; treat Copilot as partial.

## References

- Target model: `ai-sdlc-vision/vision.md:81-101` (governance envelope), `:152` (non-consensus position), `:162` (HITL granularity open question).
- Analysis: `docs/assessment/2026-06-25-pm-envelope-analysis.md`.
- Current sidecar implementation: `.specorigin/planners/pm.planner.md`, `.specorigin/skills/pm/`, `.specorigin/configs/specorigin.yaml` (`scopes.v3`).
- Current de-facto envelope: `.specorigin/meta/meta-orchestrator.md:20-22, 47, 119-136, 146-164`.
- Declarative-gate precedent: `.specorigin/configs/sec/artifact-gates.yaml`, `ArtifactGatesConfig.schema.yaml`.
- Harness constraint: `.specorigin/meta/meta-orchestrator.md:134`.
- Doctrine: [ADR-001](ADR-001-specorigin-architecture.md) (single conductor; meta = mechanism, planners = cognition); [ADR-005](ADR-005-prompt-cache-strategy.md) ("never an envelope cost per gate").

## Amendment history

- **2026-06-25** — Initial draft (Proposed).
- **2026-06-25** — Promoted to Accepted on Phase 1 landing (schema + `pm/gate-policy` + planner/governance-check reframe + meta overlay wiring; build/schema/DAG/bootstrap/tests green). Phase 1b + Phase 2 pending.
- **2026-06-25** — Added *Phase 2 design constraints* section (interpreter-over-vocabulary; deterministic→script vs semantic→model; referee-not-driver; floor-YAML vs envelope-JSON; PM call timing) to settle them before Phase 2 begins.
- **2026-06-25** — Phase 1b landed: risk→gate coupling. `pm/risk-register` Risk gains `affected_surface` + `gate_effect`; `pm/gate-policy` derives `risk_threshold_rules[]` deterministically from open high/critical risks; `pm/governance-check` adds `GP-RISK-GATE-COVERAGE`. Phase 2 (hook extraction) remains pending.
</content>
