# PM as Governance Envelope — Architecture Impact Analysis

| Field | Value |
| --- | --- |
| **Date** | 2026-06-25 |
| **Status** | Analysis / pre-decision (no ADR yet) |
| **Trigger** | `vision.md` (AI-SDLC-VISION, v0.4.1) reframes Project Management from a parallel discipline to the *governance envelope* that wraps the whole flow. SpecOrigin currently implements PM as a sidecar scope. |
| **Scope** | Conceptual model, meta-orchestrator, `pm/planner`, `pm/*` skills, gate config, scope/phase ordering, schemas. No code changed by this document. |
| **Source of the target model** | `ai-sdlc-vision/vision.md` §Phase Model → *The governance envelope*; §Positioning point 1. |

---

## 1. The claim, restated

`vision.md` makes a sharp structural distinction (vision.md:81-101):

- **Security and UX** are *cross-cutting disciplines* — applied **to** the artifacts in parallel with each lifecycle phase.
- **Project Management** is **not** such a discipline. It "governs the flow itself. It owns the quality gates, HITL coordination, risk tracking, and stakeholder communication, and it wraps every lifecycle phase and cross-cutting discipline."

The diagram draws PM as the **outermost band**, wrapping Security, which wraps UX, which wraps the lifecycle phases:

```text
┌─── Project Management — governance envelope ────┐
│ ┌────────────────── Security ─────────────────┐ │
│ │ ┌──────────────────  UX  ─────────────────┐ │ │
│ │ │ Reqs ⇄ Arch ⇄ Impl ⇄ QA ⇄ Deployment    │ │ │
│ │ └─────────────────────────────────────────┘ │ │
│ └─────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────┘
```

The vision is explicit that this is one of its non-consensus, load-bearing positions (vision.md:152): PM is *pulled out* of the discipline set and made the gate-governance wrapper. The key sentence: "the *tracking* half of classic PM shrinks, while the half that grows is **gate governance** — deciding where the AI pauses, who arbitrates a conflict, and when an artifact is accepted."

---

## 2. How SpecOrigin implements PM today (the sidecar model)

PM is structurally a **peer scope**, indistinguishable in kind from `sec/` and `ux/`:

| Aspect | Current state | Evidence |
| --- | --- | --- |
| **Scope membership** | `pm` is in the v3 scope set, a sibling of `ux`. | `specorigin.yaml` → `scopes.v3: [ux, pm]` |
| **Planner** | `pm/planner` is one of eight stateless, `user-invocable: false` scope-planners dispatched by the meta. | `pm.planner.md:1-6` |
| **Skills** | charter, stakeholder-map, risk-register, schedule, decision-log, status-report, governance-check + 5 render bridges — all *artifact producers*. | `.specorigin/skills/pm/` |
| **Ordering** | "cross-cutting scopes that may run at any point (typically `pm/` early for charter / stakeholder-map)." | `meta-orchestrator.md:47` |
| **PM "governance"** | `pm/governance-check` validates **PM's own artifacts** (charter completeness, RACI sanity, risk ownership). It is a *scope-level* gate, explicitly **not** flow governance. | `pm/governance-check/SKILL.md`; `pm.planner.md:130` ("PM governance is project-level… scope governance lives in each scope's `<scope>/governance-check`") |

**Where the actual flow governance lives today: the meta-orchestrator.** Everything the vision attributes to PM-the-envelope is currently owned by the `meta-orchestrator`, not by `pm/`:

- **Quality gates** → meta's *Inline gates* (schema validation, per-artifact security gate, path-discipline audit) — `meta-orchestrator.md:128-136`.
- **The accept/pause decision** → meta's *PLAN & APPROVE* + *FIRE & JUDGE* contract; the HITL→HOTL→HITL boundary — `meta-orchestrator.md:20-22, 119-126`.
- **HITL coordination / "where the AI pauses"** → meta's approval record, deferred-clarification blockers, backward-signal replans — `meta-orchestrator.md:123-153`.
- **"Who arbitrates a conflict"** → meta's security-veto / backward-signal handling and circuit breaker — `meta-orchestrator.md:146-153`.

**Finding 1 — the envelope already exists; it just isn't called PM.** SpecOrigin already has a governance envelope in the vision's exact sense: the meta-orchestrator. The gap is not "no envelope" — it is that the envelope role is discharged by the meta, while `pm/` is a sidecar artifact-producer whose self-described governance is deliberately scoped *out* of flow control. The two are not yet connected.

---

## 3. The core architectural question

"Make PM the envelope" is ambiguous between three designs. Naming them is the whole point of this analysis.

| Option | What it means | Verdict |
| --- | --- | --- |
| **A. Documentation reconciliation** | Declare that the meta-orchestrator *is* the vision's "PM governance envelope," and that "PM" in the vision = meta (mechanism) + `pm/` (artifacts) together. Minimal code change; mental-model fix only. | Necessary but **insufficient** — it doesn't give PM any actual say over the gates; they stay hardcoded in the meta. |
| **B. Policy/mechanism split** ⭐ | PM **owns the gate *policy*** (where the AI pauses, which transitions are HITL, risk-threshold pause points, acceptance criteria). The meta **enforces** that policy inline. PM produces a machine-readable *governance envelope* artifact; the meta reads it at run-start and drives its inline gates / HITL boundaries from it. | **Recommended.** Makes PM genuinely *govern the gates* (vision-true) while keeping the meta as the single enforcement surface (architecture-true). |
| **C. PM absorbs the meta** | `pm/planner` becomes the conductor; PM owns dispatch + gates outright. | **Rejected.** Breaks "single user-facing conductor," "planners are stateless / non-user-invocable," and creates two orchestrators. High cost, no benefit B doesn't deliver. |

**Finding 2 — the only design that satisfies both the vision and SpecOrigin's invariants is B (policy/mechanism split).** It maps cleanly onto principles SpecOrigin already holds:

- *Planners are cognition; the meta is mechanism.* PM-as-policy-author is just that principle applied to gate governance: PM **decides** the gates, the meta **runs** them.
- *"Gate logic is procedural and inline — never an envelope cost per gate"* (`meta-orchestrator.md:136`). A PM-produced policy artifact, read once and enforced procedurally, preserves this exactly — no per-gate planner round-trip.
- *Config-driven invariants* (the `configs/sec/artifact-gates.yaml` declarative gate table the meta already consumes). The PM governance envelope is the same pattern, one layer up: a declarative policy the meta reads.

---

## 4. Orchestration vs. governance: should the meta's two hats be split?

Option B answers *who authors the gate policy* (PM). It leaves a second, deeper question open: the meta-orchestrator today wears **two hats at once**, and "PM as envelope" forces a decision about whether they stay on one head.

| Hat | Responsibility | Where in `meta-orchestrator.md` |
| --- | --- | --- |
| **Orchestrator** (mechanism) | Pick the primary planner, compose cross-scope plans, dispatch in dependency order, decide inline-vs-subagent, sequence the run. | `:24-105` |
| **Governance agent** (gatekeeper) | PLAN & APPROVE, inline gates, the HITL→HOTL→JUDGE boundary, backward-signal replans, security-veto handling, circuit breakers. | `:20-22, 119-153` |

The opening line claims both explicitly: the meta owns "the PLAN & APPROVE flow, cross-scope dispatch, **and** inline cross-cutting gate enforcement" (`meta-orchestrator.md:10`). In the vision's diagram these are different bands — the governance hat *is* the PM envelope; the orchestrator hat is the machinery running inside it. SpecOrigin fused them into one agent. So the design fork is whether to keep them fused.

### Two ways to organize the hats

**B1 — Keep both hats on the meta; PM supplies the rulebook.** ⭐
The meta stays one agent, but its governance hat stops enforcing a *hardcoded* gate set and starts enforcing **PM's governance-envelope artifact** (read at run-start, like `configs/sec/artifact-gates.yaml` today). Orchestration and enforcement remain co-located; only the *source of the rules* moves to PM.

- **Pro:** smallest change; preserves "single user-facing conductor" verbatim; no new agent; "never an envelope cost per gate" holds because policy is read once and enforced procedurally.
- **Pro:** PM genuinely governs the gates (it writes the rules the gatekeeper obeys) without touching the live control path.
- **Con:** the meta prompt keeps doing two conceptually distinct jobs — the orchestration/governance separation lives only in *documentation*, not in the component boundary. A reader still sees one 189-line file doing both.

**B2 — Split the hats into two components.** Meta becomes a **pure orchestrator** (mechanism only: plan, compose, dispatch, sequence). A distinct **governance component** owns enforcement (gates, HITL boundary, veto/backward signals), driven by PM's policy. The diagram's envelope becomes a real architectural band, not a hat.

- **Pro:** clean 1:1 with the vision; the envelope is a component you can point at; governance logic is testable/auditable in isolation.
- **Con / the trap:** if that governance component carries *cognition* (decides, re-plans, arbitrates as an agent), it becomes a **second conductor** — and SpecOrigin's whole design rests on there being exactly one. To stay safe the governance component must be **policy + procedural enforcement only**, with all *decisions* still expressed as data authored by PM. But once it's policy-only-plus-procedural, it collapses back into "the meta's governance hat reading PM's policy" — i.e. **B2 done safely is B1 with the enforcement code factored into a separate module**, not a separate agent.

### Reading

The split is **real and worth naming in the ADR**, but it is a *packaging* decision, not a *control* decision. The control answer is fixed by SpecOrigin's single-conductor invariant: **enforcement must stay procedural and the meta must stay the sole agent that halts/pauses/admits.** Within that constraint:

- **Recommend B1 now** — move the *rules* to PM, keep the meta as the one agent wearing both hats. Lowest risk, immediately consistent with the vision's intent (PM governs the gates).
- **Leave B2 as a later refactor** — if the meta prompt grows unwieldy, factor the governance hat into a separate *procedural* enforcement module (still not an agent). This is a code-organization improvement, not a new capability, and it must never become a second cognition surface.

The line the ADR must draw in bold: **two hats may be separated for clarity; the head wearing them stays one.** Splitting governance into a second *deciding* agent is Option C by another name and is rejected for the same reason.

### 4a. Runtime feasibility — the harness constraint (this bounds the split)

The vision's envelope "observes the whole progress and governs it," which invites a literal reading: a governance **agent** that runs continuously around the flow. **Both target harnesses make that infeasible — and the constraint is what forces the procedural design above, not a stylistic choice.**

Both Claude Code and GitHub Copilot are **turn-based**, not daemon-based. There is no persistent LLM agent that sits around another agent's execution and admits/denies each step in real time:

- **Claude Code.** The main loop is one agent taking turns. Subagents are *spawned → run → return*; even backgrounded tasks notify on completion rather than *watch* the parent's tool calls. The only thing that can intercept every tool call in real time is a **hook** (`PreToolUse` / `PostToolUse` / `Stop`) — which is **deterministic code, not an LLM agent**. The meta doc already concedes this: the path-discipline gate is "forensic detection — real-time interception waits on harness-level hook integration (Claude Code `PreToolUse`, Copilot equivalent)" (`meta-orchestrator.md:134`).
- **GitHub Copilot.** Same turn-based model, weaker extension surface — the coding agent runs in an ephemeral per-task environment with no robust always-on governance-hook story. A continuous governance agent is *less* available there than in Claude Code.

So "continuous governance" is realizable only as **mechanism**, in three forms — none of them a second cognition surface:

1. **Deterministic hooks** firing on every tool call (real-time enforcement).
2. **Inline procedural checks** the orchestrator calls at gate points.
3. The **append-only artifact graph + `run.lock` / audit ledger** as the observation record.

A governance agent that woke *per gate* would both cost a planner envelope each time (violating "never an envelope cost per gate") **and** still not be continuous. This is the same wall the per-gate-consultation idea hit. **Implication for the split:** the feasible decomposition is **orchestrator (one LLM agent) + governance as a procedural enforcement layer (hooks + checks reading PM policy)** — *not* orchestrator-agent + governance-agent. B2, done within the harness, means *factoring enforcement into code*, never spawning a second deciding agent.

---

## 5. What concretely changes under Option B

### 5.1 Conceptual model / docs
- **New ADR** ("PM as governance envelope"): records that PM owns gate *policy*, the meta owns *enforcement*, and that the envelope wraps `sec/` and `ux/` (not a peer of them). Resolves the apparent contradiction with the existing "single user-facing conductor" doctrine by stating the policy/mechanism split explicitly.
- README / methodology: PM stops being described as "a v3 scope like UX" and is described as the wrapper. Picks up vision.md's framing directly.

### 5.2 `pm/planner.md` (reframed — this is the largest single change)
- Today the planner **disclaims** flow governance: "Do not duplicate scope-level governance. PM governance is project-level… scope governance lives in each scope's `<scope>/governance-check`" (`pm.planner.md:130`). Under the envelope model this inverts: PM **does** own flow-level gate governance — but as *policy*, not as runtime control.
- The "typically run early then done" ordering (`pm.planner.md`, *Greenfield bootstrap*) changes: the envelope must be **established before** the lifecycle starts (charter + gate policy define the envelope) and is **re-consulted at every gate failure**, not slotted "at any point."
- *What you must not do* gains a line: PM declares policy, it does not enforce or dispatch (that stays the meta's job) — the guard against drifting into Option C.

### 5.3 New / re-purposed `pm/*` skills
- **New `pm/gate-policy`** (or `pm/governance-envelope`): emits a machine-readable policy — HITL pause points, per-artifact acceptance gates, risk-threshold-driven pause rules, arbitration/decision-authority mapping. This is the artifact the meta consumes.
- **`pm/governance-check` shifts meaning**: today it checks PM's *own* artifacts; under the envelope it *also* verifies the governance envelope is **coherent and complete** — every lifecycle phase and every cross-cutting discipline has a defined gate and an accountable owner.
- **`pm/risk-register` becomes load-bearing for flow control.** Today the register is inert with respect to dispatch. The vision couples "risk tracking" to "where the AI pauses." Under the envelope, a `critical` risk should be able to *raise the HITL bar* on related artifacts — the register feeds gate thresholds (`GP-RISK-APPETITE` already encodes a risk→policy link; this generalizes it to risk→pause-point).
- **HITL coordination** answers vision.md's own Open Question "HITL granularity" (vision.md:162): the PM gate policy is where "per phase / per artifact / per risk threshold" gets *decided* for a given project.

### 5.4 `meta-orchestrator.md`
- *Inline gates* (`:128-136`) currently hardcode a fixed gate set. Under Option B they become: **default gate set + PM-policy overlay.** At run-start the meta reads the PM governance-envelope artifact (when present) the same way it already reads `configs/sec/artifact-gates.yaml`, and merges its HITL pause points / acceptance gates over the built-in defaults.
- *PLAN & APPROVE* and the HITL/HOTL/JUDGE boundary stay in the meta (enforcement) but become **parameterized by PM policy** instead of fixed — e.g. which artifacts force a mid-flow HITL pause is read from policy, not assumed.
- The *Project-data bootstrap* sequence gains a step: resolve/read the governance envelope before dispatch, alongside profile resolution and the source scan.

### 5.5 Scope ordering / phase model
- Mental model flips: PM is no longer a **sibling** of `sec/` and `ux/` in `scopes.v3`. It is the **outer band wrapping them**. `sec/` and `ux/` remain inner cross-cutting disciplines; PM wraps both.
- This creates a **layering-vs-versioning tension** (see §6).

### 5.6 Schemas / config
- New `GovernanceEnvelope.schema.yaml` (or `GatePolicy.schema.yaml`) — the contract for the PM-produced policy the meta consumes; sibling to the existing `ArtifactGatesConfig.schema.yaml`.
- The security artifact-gates table conceptually becomes *one band inside* the PM envelope rather than a standalone meta input — though mechanically the meta can keep reading both.

---

## 6. Risks, tensions, and how they resolve

1. **Two-conductors risk (highest).** "PM owns the gates" must not spawn a second orchestrator. *Resolution:* Option B's policy/mechanism split — PM authors policy as data; the meta remains the single enforcement and user-facing surface. Encode this as a hard "what you must not do" in `pm/planner` and the ADR.

2. **Version-layering inversion.** PM is delivered in **v3**, but as the envelope it governs the gates of **v1** (`re/arch/sec`) and **v2** (`dev/qa`) too — the outermost band ships last. *Resolution:* keep the meta's **built-in default gate policy** as the floor (already true today); the PM envelope is an **overlay that enriches/overrides** the defaults *when present*. v1/v2 run correctly with the default policy; PM's envelope artifact upgrades the governance when the PM scope is active. This avoids a hard dependency of v1 on a v3 deliverable.

3. **Envelope (token) cost.** Per-gate planner consultation would violate the existing "never an envelope cost per gate" principle. *Resolution:* PM produces the gate policy **once** (an artifact); the meta enforces it **procedurally**. No per-gate round-trip. Consistent with `meta-orchestrator.md:136`.

4. **`pm/governance-check` overload.** Risk of conflating PM-artifact validation with whole-flow envelope validation in one skill. *Resolution:* split responsibilities — `pm/gate-policy` *produces* the envelope; `pm/governance-check` *validates* both PM's own artifacts and envelope coverage; the meta *enforces*.

5. **Provenance.** Per the project's clean-room framing, this remains independent original work: `vision.md` is the author's own public CC-BY document; no proprietary terminology or third-party artifacts are introduced. The new ADR starts from the existing fresh ADR sequence.

---

## 7. Recommendation

Adopt **Option B (policy/mechanism split), packaged as B1**, in two phases. The phase boundary is drawn by the harness constraint of §4a: phase 1 needs no harness features; phase 2 depends on hook maturity.

**Phase 0 — documentation reconciliation (now, no behavior change).** State in the methodology/README and a new ADR that the meta-orchestrator *is* today's governance envelope, and that the target is for `pm/` to own the *policy* the meta enforces. Closes the conceptual gap immediately and removes the "PM is just a sidecar" mismatch with vision.md.

**Phase 1 — Option B / B1, additive only (no responsibility moved).** Introduce the `GovernanceEnvelope` schema + `pm/gate-policy` skill; teach the meta to read a PM gate-policy overlay over its default inline gates; reframe `pm/planner` from sidecar artifact-producer to envelope-policy author. Keep PM's default-floor behavior so v1/v2 are unaffected when no envelope artifact is present. The meta keeps both hats — only the *source of the rules* moves to PM. Requires no harness features beyond artifact read. **This is where the vision-alignment payoff already lands** ("PM governs the gates").

**Phase 1b — couple risk to gates.** Wire `pm/risk-register` thresholds into pause-point policy, turning the currently-inert register into a flow-governance input — the concrete payoff of "PM governs where the AI pauses."

**Phase 2 — extract governance into a *procedural* layer (later; gated on hook support).** Move the inline-gate + HITL-boundary logic out of the meta prompt into deterministic hooks (`PreToolUse` / `PostToolUse`) plus a small governance module that consumes PM policy. The meta stays the **single agent** but its prompt slims because enforcement becomes code. Per §4a this is the *only* form of "split" the harness supports — a code-organization refactor, **never** a second deciding agent. Feasible on Claude Code today; partial on Copilot (ephemeral env, weaker hook surface), so this phase is harness-gated and should not block phases 0–1.

**What no phase does:** spawn a governance *agent* that decides. That is Option C, it is infeasible as "always-on" in either harness (§4a), and it breaks single-conductor.

| Phase | What moves | Harness requirement | Risk |
| --- | --- | --- | --- |
| 0 | Nothing — docs + ADR only | none | none |
| 1 | Rules → PM (policy artifact); meta reads it | artifact read | low |
| 1b | Risk thresholds → pause-point policy | artifact read | low |
| 2 | Enforcement → hooks + procedural module | hook support (Claude Code yes; Copilot partial) | medium, gated on hook maturity |

**One-line summary:** SpecOrigin already has the envelope — it is the meta-orchestrator. The vision's "PM as envelope" is satisfied not by moving control into `pm/`, but by letting `pm/` *author the gate policy* (cognition) that the meta *enforces* (mechanism) — the same policy/mechanism split SpecOrigin already uses everywhere else. Because both harnesses are turn-based, "continuous governance" is realizable only as procedural enforcement (hooks + checks reading PM policy), never as an always-on governance agent.

---

## Appendix — source references

- Target model: `ai-sdlc-vision/vision.md:81-101` (governance envelope), `:141` (DevOps table row), `:152` (non-consensus position), `:162` (HITL granularity open question).
- Current sidecar implementation: `.specorigin/planners/pm.planner.md`, `.specorigin/skills/pm/`, `.specorigin/configs/specorigin.yaml` (`scopes.v3`).
- Current de-facto envelope: `.specorigin/meta/meta-orchestrator.md:20-22, 47, 119-136, 146-164`.
- Existing declarative-gate precedent: `.specorigin/configs/sec/artifact-gates.yaml`, `ArtifactGatesConfig.schema.yaml`.
- Harness constraint (real-time interception needs hooks, not an agent): `.specorigin/meta/meta-orchestrator.md:134` ("forensic detection — real-time interception waits on harness-level hook integration").
