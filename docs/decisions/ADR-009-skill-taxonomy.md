# ADR-009: Skill taxonomy — two orthogonal axes (`kind` × `exec`)

- **Status:** Accepted
- **Date:** 2026-06-25
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Extended by:** [ADR-017](ADR-017-skill-admission-rule.md) (admission rule for `kind: capability` — generalizes §Design-constraint 2's promotion test to the axis where the population lives)
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts (single conductor; meta = mechanism, planners = cognition; principle 7 pattern-driven, principle 8 script-first); [ADR-003](ADR-003-scripting-language.md) (TypeScript for deterministic tasks); [ADR-005](ADR-005-prompt-cache-strategy.md) ("never an envelope cost per gate"); [ADR-006](ADR-006-implementation-bridge.md) / `spor:freeze` (frozen WorkflowDescriptor); [ADR-008](ADR-008-pm-governance-envelope.md) §Phase-2-design-constraints (deterministic→script vs semantic→model; referee-not-driver; interpreter-over-vocabulary)

## Context

The word **"skill"** in SpecOrigin carries two unrelated meanings that have so far been left implicit:

- **Packaging sense** — any `SKILL.md` is a named, loadable, dispatchable unit. The runtime does not inspect what is inside; a planning loop, a fan-out, or a reflection harness can all be authored as a `SKILL.md`. This is why an agentic *pattern* can wear a skill costume.
- **Architectural sense** — a skill is a **stateless capability**: one tool/action, typed I/O, no agency.

Earlier framework doctrine implied these coincide — "patterns are not implemented in skills." That is only true under the architectural sense. Under the packaging sense it is false, and the ambient Claude Code skill ecosystem proves it: skills like `deep-research` (fan-out → fetch → adversarially verify → synthesize) and `code-review ultra` (multi-agent cloud review) are registered as skills but are, architecturally, **orchestration patterns wearing a skill costume**.

SpecOrigin has so far avoided the collision by giving its three *roles* three *packaging types*: `meta/meta-orchestrator.md`, `planners/<scope>.planner.md`, and `skills/<scope>/<skill>/SKILL.md`. The packaging boundary and the architectural boundary coincide because the file *type* differs.

This ADR makes a different, more permissive choice. **We allow `SKILL.md` to carry agency** — patterns may be packaged as skills — because it lets the meta-orchestrator and planners stay lean: a planner that can route to a reusable pattern does not have to inline the loop/fan-out/retry mechanics into its own output. The cost of that permissiveness is that the file type no longer tells you what a skill *is*. We must reintroduce the distinction as a **contract**, not a file extension.

Two earlier framings of that contract failed, and the way they failed points at the right answer:

1. A single `kind: capability | pattern | deterministic` enum collapsed **two independent questions into one axis**. "Deterministic" is not a third sibling of capability and pattern — a deterministic skill is usually the mechanizable member of *some scope*, sitting right next to that scope's model-interpreted capabilities. The enum had to special-case this ("deterministic is orthogonal"), which is the tell that it was two axes wearing one field.
2. Trying to give deterministic skills their own cluster folder (`skills/_deterministic/`) inherited the same mistake at the directory level.

The correct decomposition is **two orthogonal fields**, each a single yes/no:

- **`kind: capability | pattern`** — the *architectural* axis. Does the skill **do** a unit of work itself (capability), or does it **compose / govern** other skills' work (pattern)? This is the agency question, and it is what governs packaging and the single-conductor guards.
- **`exec: deterministic | llm`** — the *implementation* axis. Is the declared output a **pure function of its inputs** (deterministic — a code engine can produce it, ADR-003), or does it **require model judgment** (llm — model-interpreted)? This governs the executor and the envelope cost (ADR-005), and nothing else.

The two are independent, and **every one of the four cells is meaningful** — the signature of a correct factoring:

| ↓ `kind` \ `exec` → | `llm` (model-interpreted) | `deterministic` (code engine) |
| --- | --- | --- |
| **`capability`** (does work) | **model leaf** — a judgment task. `arch/component-design`, `re/elicit-requirements`. | **scripted leaf** — a pure function. `arch/coverage-check`, schema validation, traceability check. |
| **`pattern`** (composes work) | **agentic harness** — model in the loop. `evaluator-optimizer`, `consult-peer`, reflection. | **scripted composition** — fixed control flow, no judgment. parameterized map-reduce, a gate pipeline. |

The cell an earlier draft called forbidden — agency without judgment (`pattern` + `deterministic`) — is real: a **named, declared, reusable** deterministic composition (a parameterized map-reduce engine) is a legitimate unit. Only *ad-hoc* control flow with no judgment stays in the orchestrator and gets no `SKILL.md`. That cell does border `spor:freeze`; the boundary is settled in §4.

## Decision

**Classify every `SKILL.md` on two orthogonal frontmatter fields — `kind: capability | pattern` (architectural: does vs composes work) and `exec: deterministic | llm` (implementation: code engine vs model-interpreted). `kind` governs packaging (folders, single-conductor guards); `exec` governs the executor (script vs model) and is pure metadata. Both are authoritative; folders are the human-visible shadow of `kind` only.**

### 1. The two-question discriminator

Classification is two independent yes/no questions, answerable without reference to each other:

- **`kind`** — *Does this skill compose or govern the work of other skills?* Yes → `pattern`. No (it does one unit of work itself) → `capability`.
- **`exec`** — *Does producing the declared output require model judgment?* Yes → `llm`. No (it is a pure function of its inputs) → `deterministic`.

```yaml
# model leaf — judgment task
name: arch/component-design
kind: capability
exec: llm

# scripted leaf — pure function, scope-nested like any capability
name: arch/coverage-check
kind: capability
exec: deterministic        # → ships a scripts/*.ts; model-emulated until it lands

# agentic harness — model in the loop
name: pattern/evaluator-optimizer
kind: pattern
exec: llm
composes: [ "<capability/deterministic refs, declared statically>" ]

# scripted composition — fixed control flow, no judgment
name: pattern/gate-pipeline
kind: pattern
exec: deterministic
composes: [ "<the deterministic checks it sequences>" ]
```

### 2. Patterns cluster; capabilities stay scope-nested; `exec` never touches folders

- `skills/<scope>/<name>/` holds **`kind: capability`** at any `exec` — the scope's model leaves *and* its scripted leaves sit side by side, distinguished by `exec`, not by directory. It may **never** hold a `pattern`.
- **`kind: pattern` has no reserved location yet** (amended 2026-07-26 — see §Amendment-history). Patterns are scope-agnostic by nature (fan-out, reflection, consult-peer, scripted map-reduce apply to any scope), so they have no scope to nest under; the intended home is a `skills/_patterns/<name>/` cluster, and it is created **when the first pattern is authored**, not before. Until then `kind: pattern` is a classification the schema admits and the layout does not yet place.
- There is **no `_deterministic/` cluster.** `exec` is an executor property, not a scope; it is carried by the field, never by location. Framework-wide deterministic mechanism (the gate floor) is already ADR-003 scripts under `specorigin/scripts/`, not a skill at all.

A lint rule (extending the existing validation pass) enforces: `_patterns/ ⇒ kind: pattern`; scope-nested ⇒ `kind: capability`. `exec` is unconstrained by folder. Because the folder cannot disambiguate `exec: llm` from `exec: deterministic` within a scope, the field is necessarily authoritative — which is the whole point of carrying it.

### 3. Pattern agency is guarded the same way regardless of `exec`

Allowing agency into a skill reopens the two-conductors risk ADR-001 and ADR-008 exist to close. Three guards apply to **every `kind: pattern`**, both `exec` values:

1. **Static composition (approval transparency).** A pattern declares the skills it composes in `composes:`. The orchestrator **expands** the pattern at PLAN & APPROVE time so the user approves the real fan-out, not a black box. Runtime-discovered dispatch is forbidden. (An `exec: deterministic` pattern satisfies this trivially — its composition is fixed in the script — but must still declare it.)
2. **Bounded recursion.** A pattern may compose `capability` skills but **may not invoke another pattern** (one level only), mirroring the 1-hop planner-consultation cap.
3. **Orchestrator gates remain the floor.** A pattern's own internal verification is *additive*; the schema / per-artifact-security / path-discipline gates still fire on every artifact a pattern emits into `.specorigin/state/runs/`, owned by the orchestrator. Invariant: *anything that lands gets gated, regardless of who produced it* (ADR-008 referee-not-driver, one level down).

### 4. `exec` is the script-first principle at the skill grain — and the `freeze` boundary

`exec` makes ADR-003 (*script-first for deterministic tasks*) and ADR-008's Phase-2 line (*deterministic → script; semantic → model*) a property of every skill rather than a one-off refactor:

- **`exec: deterministic` is a pure-function commitment.** The skill *should* ship a `scripts/*.ts` (ADR-003). Until it does, it may be model-emulated, and the validator **warns** "`exec: deterministic` without script — pending graduation." That warning *is* the migration backlog. Graduation flips nothing in the contract — callers (planner action, orchestrator dispatch) are unaffected; only the engine changes, and the model envelope cost drops to zero (ADR-005).
- **`exec: llm` is a judgment commitment.** It will never be a script; mechanizing it would mean pretending to mechanize judgment (the failure ADR-008 §Phase-2 constraint 2 warns against).

The `pattern` + `exec: deterministic` cell borders **`spor:freeze` / WorkflowDescriptor**. The boundary: a deterministic *pattern* is a **reusable, parameterized composition mechanism** (the map-reduce engine, applicable to many inputs/skills); a frozen workflow is a **saved concrete instance** (this specific re→arch→dev chain with these parameters). Engine vs instance. A pattern that is only ever used with one fixed composition is not a pattern — it is a workflow, and belongs in the workflow registry via `spor:freeze`.

### 5. Dispatch and planning consequences

The orchestrator's dispatch switch is keyed on the **pair**:

- `capability` + `llm` → model dispatch (inline or subagent); gate the output.
- `capability` + `deterministic` → run the script if present (no model), else model-emulate; gate the output (these are frequently *themselves* gates).
- `pattern` + `llm` → model dispatch; expand `composes` for approval; gate every emitted artifact; enforce one-level recursion.
- `pattern` + `deterministic` → run the composition script; expand `composes` for approval; gate every emitted artifact.

The planner stays lean because its `actions[]` can reference a `pattern` plus arguments instead of emitting a long ordered list — it picks a *shape*, the pattern owns the *steps*. The orchestrator stays lean because `exec: deterministic` pushes enforcement and mechanism out of the prompt into scripts.

## Design constraints

Settled here to avoid re-litigation during implementation.

1. **Both fields authoritative; folder is the shadow of `kind` only.** Tools, linters, and the approval surface read `kind` and `exec` directly, never infer from path. The folder rule is enforced *toward* `kind`.
2. **Promotion test before a pattern is created.** A pattern earns its existence only if **two or more scopes (or two or more compositions) would invoke it**. A single planner's logic relocated into `_patterns/`, or a one-composition deterministic pattern, is not leanness — the latter is a frozen workflow (§4), the former is just a relocated bulge plus a layer.
3. **Graduation is contract-preserving.** Moving a skill from model-emulated to `scripts/*.ts` under `exec: deterministic` must not change its inputs, outputs, or Definition of Done. If it would, the output needed judgment — it was `exec: llm`.
4. **Patterns declare, they do not discover.** A pattern's `composes` set is static and visible at approval time. A pattern that must decide *what* to compose at runtime is exercising planner cognition and must be a planner, not a skill.
5. **No ad-hoc control flow as a skill.** The `pattern` + `deterministic` cell is for *named, reusable, parameterized* compositions only. One-off sequencing stays in the orchestrator or becomes a frozen workflow.
6. **Keep `_patterns/` flat for now.** Introduce sub-clustering only when the flat folder crosses a real threshold **and** a natural axis has emerged from the *actual* population — never invented up front. Patterns are a small, slow-growing set (~6–12 realistic ceiling); discovery is manifest-driven, so folder depth is a human-navigation concern only, and a verb-noun naming convention carries it. This is the promotion test (§2) applied one level down: earn structure from observed pressure, not speculation.

## Implementation notes

### Frontmatter and schema (Phase 1)

- Add required `kind: capability | pattern` and `exec: deterministic | llm` to the `SKILL.md` frontmatter contract; add optional `composes[]` (patterns only).
- Extend the skill-frontmatter schema and the validation pass with: the folder⇔`kind` rule (§2); the bounded-recursion check (§3.2 — reject a `pattern` whose `composes[]` names another `pattern`); and the pending-graduation warning (§4 — `exec: deterministic` with no script present).

### Manifest and discovery (Phase 1)

- `skills/MANIFEST.md` and per-scope manifests carry `kind` **and** `exec` per entry, so planners and the meta route on the pair without opening each `SKILL.md`. Cache prefixes (ADR-005) are unaffected — the manifest already fronts discovery.

### Backfill (Phase 1)

- Tag every existing `SKILL.md` `kind: capability`, `exec: llm` (the current population is all model-interpreted leaves). No behavior change; this is the additive floor.
- ~~Create `skills/_patterns/` empty with a `README.md` stating the contract.~~ **Retired 2026-07-26.** The empty cluster was never created, and the amendment below settles that it should not be — an empty folder is speculative structure, which §Design-constraint 2 forbids. No `_deterministic/` folder either (§2).

### First inhabitants (Phase 2, illustrative — not committed here)

- **`pattern` + `llm`:** `pattern/evaluator-optimizer` (generate via a capability → gate → replan-on-fail), the shape several scope-planners currently inline. `deep-research` is the ecosystem reference for the form SpecOrigin consciously *constrains* (static `composes`, bounded recursion, orchestrator gates) rather than adopts raw.
- **`capability` + `deterministic`:** flip a scope-bound mechanizable skill (e.g. `arch/coverage-check`) and graduate it to a `scripts/*.ts`. The cross-cutting gate floor (`per-artifact-security-gate.ts`, ADR-008) stays framework scripts — same principle at framework scale, not a skill.
- **`pattern` + `deterministic`:** a parameterized `pattern/gate-pipeline` only if ≥2 distinct compositions need it (else it is a frozen workflow, §4).

## Alternatives considered

### A. Keep "patterns are not skills"; forbid agency in `SKILL.md`

Retain the three-file-type separation and never let a pattern wear a skill costume. **Rejected** — unenforceable in spirit (anything *can* be a `SKILL.md`), and it forces every reusable agentic shape inline into planners, fattening exactly the components this ADR slims. Survives only as the *default* for capabilities, not a prohibition.

### B. One enum: `kind: capability | pattern | deterministic`

The previous draft of this ADR. **Rejected** — it fuses two independent axes (agency, executor) into one field, then has to special-case "deterministic is orthogonal." The orthogonality is real, so model it as a second field. The 2×2 has four meaningful cells the enum cannot express (notably `pattern` + `deterministic`).

### C. Distinguish `exec` by folder (`_deterministic/` cluster)

Cluster deterministic skills like patterns. **Rejected** — `exec` is not scope-agnostic; a deterministic skill belongs to a scope (`arch/coverage-check`), so clustering it tears it from its domain. Patterns cluster because they are genuinely scope-free; `exec` is metadata and stays a field.

### D. Promote every pattern to a planner instead

Forbid pattern-skills; require any reusable agentic shape to be a planner. **Rejected** — planners are *stateless cognition emitting an action list*; a reusable fan-out/verify loop is *mechanism*, not cognition. Making it a planner inflates the planner population and the consultation graph. Patterns are mechanism packaged for reuse, bounded by §3's guards.

## Consequences

### Positive

- **Correct, future-proof factoring.** Two orthogonal yes/no fields with four meaningful cells; new executor or agency distinctions extend a field, not the type system.
- **Leaner orchestrator and planners.** Planners route to patterns instead of inlining loops; `exec: deterministic` pushes mechanism to scripts at zero envelope (ADR-005). The bulge moves to *reusable* units, not a new layer.
- **The overloading is resolved, not banned.** "Skill in both senses" is first-class and machine-distinguishable; the folder coincides with `kind` for humans.
- **A free migration backlog.** `exec: deterministic` without a script is a validator warning — every script-it-later commitment is tracked, contract-preserving on graduation.
- **Approval stays honest.** Static `composes` + orchestrator-owned gates keep patterns auditable regardless of `exec`.

### Negative / risks

- **Two-conductors risk (highest), reopened by allowing agency in skills.** Mitigated by §3's three guards — the guard family ADR-008 uses for the governance module.
- **Mis-classification across two axes now.** A judgment task mistagged `exec: deterministic` fails to graduate cleanly (§Design-constraint 3 forces it back to `llm`); a capability that quietly composes is a pattern (caught structurally by the `composes`/folder lint, not semantically).
- **`pattern` + `deterministic` vs frozen workflow confusion.** A one-composition "pattern" is really a workflow. Mitigated by the promotion test (§2) and the engine-vs-instance boundary (§4).
- **Taxonomy lands before inhabitants.** Phase 1 ships fields + lint + backfill with no patterns authored — value deferred to Phase 2. Accepted, mirroring ADR-008 Phase 0.

## Adoption plan

1. **Phase 0 (this ADR + docs).** Land as Proposed. Document the two senses of "skill" and the `kind` × `exec` 2×2 in the methodology/README. No behavior change.
2. **Phase 1 (additive contract).** Add `kind` + `exec` (+ `composes`) to the skill schema and validation; add the folder⇔`kind`, bounded-recursion, and pending-graduation rules; backfill all existing skills `kind: capability`, `exec: llm`; create `_patterns/` with a contract README. Promote this ADR to Accepted when Phase 1 lands green (build / schema / DAG / bootstrap / tests).
3. **Phase 2 (first inhabitants).** Author `pattern/evaluator-optimizer`; flip and graduate the first `capability` + `deterministic` skills to scripts, converging with ADR-008 Phase 2. Each is independently shippable.

## References

- Two-senses framing and the `deep-research` ecosystem counterexample: this ADR §Context.
- Single-conductor doctrine and script-first principle: [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts, §Design-Principles-Reference (principles 7–8).
- Deterministic→script vs semantic→model; referee-not-driver; interpreter-over-vocabulary: [ADR-008](ADR-008-pm-governance-envelope.md) §Phase-2-design-constraints.
- "Never an envelope cost per gate": [ADR-005](ADR-005-prompt-cache-strategy.md).
- TypeScript for deterministic tasks: [ADR-003](ADR-003-scripting-language.md).
- Engine-vs-instance boundary: `spor:freeze` / WorkflowDescriptor ([ADR-006](ADR-006-implementation-bridge.md)).
- Current packaging types: `specorigin/meta/meta-orchestrator.md`, `specorigin/planners/<scope>.planner.md`, `specorigin/skills/<scope>/<skill>/SKILL.md`, `specorigin/skills/MANIFEST.md`.
- Existing deterministic precedent: `per-artifact-security-gate.ts` (ADR-008), `specorigin/configs/sec/artifact-gates.yaml`.

## Amendment history

- **2026-06-25** — Initial draft (Proposed). Three-kind enum (capability / pattern / deterministic) carried by a single `kind` field.
- **2026-06-26** — Refactored to two orthogonal fields: `kind: capability | pattern` (agency) × `exec: deterministic | llm` (executor). Resolves the enum's axis-fusion; adds the `pattern` + `deterministic` cell (scripted composition) with a `spor:freeze` engine-vs-instance boundary; drops the `_deterministic/` cluster (folders key off `kind` only); adds the flat-`_patterns/` constraint and the pending-graduation validator warning.
- **2026-07-26 (`_patterns/` cluster dropped; the graduation path recorded)** — Raised as contradiction C1 by the framework's own architecture recovery, and verified: **a pattern skill could not be named.** `kind: pattern` is admitted by the frontmatter schema, but `name` is constrained to `^(re|arch|sec|dev|qa|ux|pm|integration)/…`, which matches neither `_patterns/evaluator-optimizer` nor `pattern/evaluator-optimizer`; and `skills/_patterns/` was never created despite the Phase 1 instruction above. One half of a two-value taxonomy axis was unreachable — the same shape as ADR-013's cap with no defined unit: a declared property that nothing could satisfy.

  **Decision: drop the cluster rather than build it.** Creating an empty folder and widening a name regex for zero inhabitants is precisely the speculation §Design-constraint 2 forbids — *"earn structure from observed pressure, not speculation"* — and §Design-constraint 6 already applies the same reasoning one level down to sub-clustering. The taxonomy is not weakened by this: `kind` remains two-valued in the schema and the discriminator in §1 is unchanged. What changes is that the *location* is deferred to the first real pattern.

  **Consequence, stated rather than left implicit:** `kind` is single-valued **in practice** today — every skill in the catalog is `capability`, and `pattern` cannot currently be placed. §5's four-cell dispatch switch is therefore two live cells and two reachable-on-demand. This is a known state now, not a hidden one, which was C1's actual complaint.

  **Graduation path**, recorded so it is not rediscovered. When a pattern first earns its existence under §Design-constraint 2's promotion test: (a) extend the `name` pattern in `SkillFrontmatter.schema.yaml` to admit the pattern namespace; (b) create the cluster with its contract README; (c) add the folder⇔`kind` lint of §2, which cannot exist while the location does not; (d) verify §3's three guards apply. `tests/declared-mechanism.test.ts` fails loudly if a skill declares `kind: pattern` before (a) lands — turning a silent impossibility into a visible one.

- **2026-07-27 (§Design-constraint 2's asymmetry named; admission extended to `kind: capability` by [ADR-017](ADR-017-skill-admission-rule.md))** — No change to this ADR's decision, discriminator, or constraints. Recorded here because a reader arriving at §Design-constraint 2 must not conclude that its promotion test is the framework's only admission rule.

  **The gap.** §Design-constraint 2 requires a **pattern** to earn its existence (*"two or more scopes… would invoke it"*), and §Design-constraint 6 generalizes the instinct (*"earn structure from observed pressure, not speculation"*). Nothing in this ADR asks the same of a **capability**. §1's two questions — `kind` and `exec` — both interrogate *a skill that exists*; neither asks whether it *should*. The [skill-catalog consolidation study](../studies/2026-07-27-skill-catalog-consolidation.md) measured the consequence: **39 of 171 capabilities are parameter variants of 4** (22 `render-*`, 8 deterministic config emitters, 13 `governance-check` / `clarification-handler` clones), and every one of the 39 classifies **correctly** under §1 and passes every lint §2 defines. The taxonomy is not wrong here; it is silent, and the 39 grew in the silence.

  The asymmetry in one line: **the axis with zero inhabitants carries an admission test; the axis with 171 carries none.** Same shape as the ADR-013 defect C1 surfaced above — a declared property whose counterpart was never given a mechanism.

  **Closed by [ADR-017](ADR-017-skill-admission-rule.md)** (Draft), which applies this ADR's own principle to `kind: capability`: a capability is admitted iff it has both a distinct artifact contract **and** a distinct decision procedure; candidates differing only in which template, config, or policy table they fill are one skill with a parameter. ADR-017 D6 limits itself to `kind: capability` precisely so §Design-constraint 2 remains the sole authority for `kind: pattern` — after which **both values of `kind` carry an admission test and neither can grow unjustified**.

  **Why a separate ADR rather than an amendment here.** This ADR's adoption-confirmation gate fired 2026-07-19 (full catalog adoption). Folding in an unenforced clause with 39 known violations and a three-merge burn-down would leave an **Accepted** ADR asserting something binding that nothing yet enforces — the status contradicting [PROMOTION.md](PROMOTION.md)'s definition. The 2026-07-26 entry above sets the boundary by contrast: a *dormant, conditional* obligation (the graduation path) sits legitimately inside an Accepted ADR; an *active work program* needs its own status line and gate.
