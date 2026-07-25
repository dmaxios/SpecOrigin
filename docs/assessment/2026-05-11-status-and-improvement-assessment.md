# SpecOrigin — Status & Improvement Assessment

- **Date:** 2026-05-11
- **Reviewer:** AI architect (external pass)
- **Scope:** State of `specorigin/`, planners, skills, profiles, ADRs (excluding `docs/decisions/drafts/`), build pipeline, measurement harness.
- **Focus axes (requested):** performance & token consumption · usability & simplicity.
- **Working tree state at review:** clean, on `main`, last commit `bda3e60` (v4 Phase 3, delivery_style promoted to third profile axis).

---

## 1. Executive summary

SpecOrigin's architecture is **conceptually crisp and well-factored**. The three-role split (meta-orchestrator + scope-planner + skill), the single PlannerOutput / WorkflowDescriptor schema, the cross-planner consultation contract, the dual-runtime build pipeline, and the per-scope methodology grounding are all coherent design decisions backed by ADRs that consistently reach for public-domain references. The clean-room rule is binding and visibly enforced. The TypeScript scripting stack (ADR-003) and the profile-composition mechanism (ADR-004) are pragmatic and forward-looking choices.

The framework's two **biggest risks** today are not architectural — they are empirical and editorial:

1. **The headline performance gate has not yet fired.** The Phase 1 token-savings claim (≥ 30 % vs. the state-machine baseline, net of planner envelope cost) is the load-bearing justification for the planner + skill split over a simpler monolith. The measurement harness exists (`measurement/baseline/run.ts`, 49 steps), the comparison protocol is documented (`docs/design/MEASUREMENT.md`), but no run has actually been captured. Until it has, the architecture is *plausible* rather than *validated*.
2. **The surface area is growing faster than the discovery and consolidation surfaces.** 62 skills, 6 industry profiles, 2 tech umbrellas, 8 tech fragments, 3 delivery profiles, 4 ADRs (one of them 456 lines), three composition modes for tech profiles, two pinning modes for delivery — all genuinely useful, but the onboarding cliff is becoming real.

Everything else in this report is downstream of those two facts. The recommendations are ordered by leverage:

| # | Action | Axis | Effort | Confidence |
|---|---|---|---|---|
| 1 | Run Phase 1 measurement against `demo-fixture` end-to-end before adding scope | Performance | M (≤ 1 week) | High |
| 2 | Collapse the two `delivery_style` pinning modes; keep `profiles.delivery: hybrid` as default *(confirmed by author, §7.2)* | Simplicity | S (≤ 1 day) | High |
| 3 | Per-scope manifest slices (planners load only their slice) | Performance | S | High |
| 4 | Factor "Path discipline" + "Methodology citation" + "Profile sensitivity" blocks out of every SKILL.md into shared template references | Simplicity | M | High |
| 5 | Add a quickstart walkthrough to README (5-minute run against the demo-fixture) | Usability | S | High |
| 6 | Constrain `pm/planner` consultations to ≤ 2 per PLAN round, batched | Performance | S | Med |
| 7 | Consolidate 7 × `governance-check` and 7 × `clarification-handler` to one shared skill each, parameterized by scope | Simplicity | M | Med |
| 8 | Add explicit prompt-cache strategy (system block = meta + manifest) | Performance | M | Med |
| 9 | Consolidate ADR-004 (456 lines, 3 amendments in 2 days) into a clean re-draft | Usability | S | High |
| 10 | Promote ADRs from Draft → Accepted once measurement passes | Process | S (post-#1) | High |

---

## 2. What is in good shape

These items do not need attention; they form the stable foundation the rest of the assessment builds on.

- **Role split holds under measurement.** Meta-orchestrator is 129 lines (cap 250), planners are 100–138 lines (cap 200). No role is anywhere near its hard cap. The "splitting is the escape valve, not raising the cap" doctrine in every planner is a healthy guard rail.
- **Schemas are real boundaries.** `PlannerOutput`, `PlannerConsultationRequest`, `PlannerConsultationResponse`, `WorkflowDescriptor`, `Profile`, `ProjectConfig` are all authored, JSON-Schema-2020-12, and CI-validated. The data contract discipline is observable in [specorigin/scripts/validate-schemas.ts](../../specorigin/scripts/validate-schemas.ts).
- **Dual-runtime build is operating.** [specorigin/scripts/build.ts](../../specorigin/scripts/build.ts) emits `.github/agents/` + `.claude/agents/` + `skills/` + commands from one canonical source, with a vocabulary table in [specorigin/configs/build.yaml](../../specorigin/configs/build.yaml). `npm run build:check` is wired into `npm run ci`.
- **Script-first principle is upheld.** The expensive parts (profile resolution, schema validation, build, watch) are TypeScript scripts. Profile merge is done once at run-start and the merged JSON is passed by path — exactly right.
- **Methodology citation per skill** is short (≈ 2 lines), points to `docs/methodology/<scope>-scope.md` for detail, and avoids inlining a full reference list per SKILL.md. The cost is bounded and the audit trail is preserved.
- **Clean-room rules** are unambiguous (ADR-001 §Clean-Room-Scope), separate the *allowed* (public-domain ideas, industry-standard patterns) from the *not allowed* (artifact-level copying, proprietary terminology, ADR-number references), and are visibly honored — no proprietary lineage in published material.
- **Profile composition story has converged.** ADR-004's three amendments resolve in a coherent shape: curated umbrella **or** dynamic `project_description` block; fragments are reusable infrastructure under `_fragments/`; the resolver registry is one place to look. The fact that this took three amendments to settle is a feature of the iterative process, not a defect — but see §6 for the editorial consolidation recommendation.
- **Path discipline at the skill level is explicit.** Each SKILL.md tells the dispatcher "read only the paths in your parameters; do not browse for relevant context." This is a real safeguard against measurement contamination and against silent context bloat.

---

## 3. Performance and token consumption

### 3.1 What the architecture buys you

Per ADR-001 §Design-Principles-Reference, the framework should pay for itself in tokens by:

1. **Manifest-first discovery.** Planners read a one-line-per-skill manifest (`specorigin/skills/MANIFEST.md`, ~125 lines) instead of pre-loading every SKILL.md body. The meta-orchestrator also reads only the manifest until dispatch time.
2. **Stateless planners + 1-hop consultation cap.** Each planner emits data, not control flow. The recursion cap prevents consultation chains from compounding.
3. **Caps as a tested CI lint.** Meta ≤ 250 / 400, planner ≤ 200, enforced. Splitting is the escape valve.
4. **Profile resolution offloaded to a script.** [`resolve-project-profiles.ts`](../../specorigin/scripts/resolve-project-profiles.ts) does the deterministic merge once per run and writes effective-profile JSON to disk; planners and skills receive a *path*, not a body.

These are the right defaults. The architecture is performance-aware by construction.

### 3.2 Concrete numbers

| Surface | Lines | Notes |
|---|---|---|
| `meta-orchestrator.md` | 129 | 52 % of target cap |
| Scope-planners (7 files, total) | 921 | avg 132; max 138 (re/) |
| Skills (62 files, total) | 5 322 | avg 86; max 162 (`re/intake-triage`) |
| Profile YAML (active set, 8 files) | ~1 480 | typical 130–220 each |
| `MANIFEST.md` (skills, hand-edited) | 125 | loaded by every planner |
| `profiles/MANIFEST.md` | 96 | loaded by the meta-orchestrator at bootstrap |

### 3.3 Risks specifically about tokens

1. **The Phase 1 measurement gate has not been run.** This is by far the most important performance fact in the repository. The entire "planner pays for itself" claim is *unverified*. Recommendation #1 below addresses this.
2. **Cross-scope chained planning multiplies envelopes.** The meta-orchestrator's §Cross-scope planning describes a two-step `re/planner → arch/planner` composition. At v2 + v3 the chain extends to `re/ → arch/ → dev/ → qa/ → ux/ → pm/`. Each step is one full planner envelope (~130 lines × 7 input/manifest tokens ≈ a few thousand tokens per envelope, more if it consults `sec/planner`). A full SDLC pass at v3 could pay 5–7 planner envelopes before any skill executes. The Phase 1 floor (≥ 30 %) is comfortable; the Phase 3 floor (≥ 50 %) is much tighter and *will* depend on whether multi-scope chained planning amortizes.
3. **`pm/planner` consults broadly.** Its `agents:` allowlist is `[re/planner, arch/planner, sec/planner, dev/planner, qa/planner]`. The planner body explicitly notes "PM consults broadly because PM is broadly cross-cutting" and warns that each consultation must be narrowly scoped — but there is no *hard* budget. On a poorly-shaped charter run, every trigger could fire, costing 5 envelopes for one planning round. Recommendation #6.
4. **MANIFEST.md is loaded by every planner.** At 125 lines today it is cheap. At a 7-scope × 10-skills-per-scope steady state it will be > 200 lines, plus the planners table. Per-scope manifest slices (Recommendation #3) keep planner context fast and cache-friendly.
5. **Duplicated boilerplate per SKILL.md.** Every skill carries a "Path discipline" block (~5 lines), a "Methodology" pointer (~2 lines), and (for the profile-sensitive subset) a "Profile sensitivity" section. The repetition is 10-15 % of an average skill body. This is a *small* token cost per dispatch but a *real* drift risk over time. Recommendation #4 makes it a single referenced template.
6. **No documented prompt-cache strategy.** `@anthropic-ai/sdk` is a runtime dependency, but neither the baseline runner nor the meta-orchestrator describes a system-block partition optimized for cache reuse. The Phase 1 measurement protocol explicitly tracks cache counters but does not prescribe a caching policy. Recommendation #8.
7. **Effective profile JSON can be large.** A merged `medical-software-de` + `web-spa-node-ts` document is several hundred lines of structured YAML/JSON. Skills mostly want `defaults.<scope>.<this-skill>.*`. Today there is no helper that returns just that slice; skills read the whole file. A small `read-profile-section.ts` helper would cap the per-skill profile load.

### 3.4 Performance recommendations

1. **Run the Phase 1 measurement end-to-end before adding more scope.** The harness is built, the fixture is pinned, the comparison protocol is in [`docs/design/MEASUREMENT.md`](../design/MEASUREMENT.md). Three repetitions × 2 runtimes × 2 paths = 12 runs is one solid week of compute + analysis. The outputs answer two questions at once: does the architecture earn its keep on tokens, and does the dual-runtime parity hold on a real pipeline. **Do this before #2–#10.** Every other recommendation is easier to evaluate once we know whether the gate fires by 30 % or by 0 %.
2. **Add per-scope manifest slices.** Keep `specorigin/skills/MANIFEST.md` as the cross-scope index (planner table + scope summary lines), and move per-scope skill tables to `specorigin/skills/<scope>/MANIFEST.md`. Each planner loads its own scope's slice (~25–30 lines) plus the cross-scope index (~30 lines).
3. **Constrain `pm/planner` consultations.** Add a hard budget (`max_consultations_per_round: 2` in `specorigin/configs/specorigin.yaml`) and require `pm/planner` to *batch* its questions when more than two triggers fire. This keeps the worst-case planning envelope bounded.
4. **Document and adopt a prompt-cache strategy.** Specifically: meta-orchestrator body + manifest + project.yaml + effective profiles form one stable system block reused across every planner invocation in a run. The baseline runner already exists; instrument it to declare the cache boundary so the Phase 1 numbers reflect cache-aware execution.
5. **Add `read-profile-section.ts` helper.** Returns the `defaults.<scope>.<skill>.*` slice for a given (skill, axis). Wire SKILL.md "Profile sensitivity" sections to call this helper instead of recommending raw file reads.

---

## 4. Usability and simplicity

### 4.1 What works

- **PLAN & APPROVE + FIRE & JUDGE is a strong UX commitment.** The user sees a composed action list before any skill runs (PLAN & APPROVE), then fires execution and steps back — the meta-orchestrator runs autonomously with no mid-run prompts. The user re-engages only to judge the completed artifacts. The meta-orchestrator's §Backward-signals (replan on gate veto) give the user a coherent mental model of "approve → dispatch → maybe replan → judge."
- **Functional scope naming (`re/arch/sec/dev/qa/ux/pm`)** is discoverable, IP-clean, and consistent with the clean-room boundary.
- **Six-section skill skeleton.** Every SKILL.md uses the same `When to Use` / `Prerequisites` / `Skill Execution` / `Outputs` / `Error Handling` / `Definition of Done` layout. The consistency is a real comprehension win across 62 files.
- **One canonical source.** "Edit canonical, never generated" is stated in [specorigin/README.md](../../specorigin/README.md) and enforced by `npm run build:check` in CI.
- **Per-scope methodology catalogs** in [`docs/methodology/<scope>-scope.md`](../methodology/) keep the citation noise out of individual SKILL.md files.

### 4.2 Friction points

1. **The README does not tell a new user what to do first.** Today's README is 30 lines: status, quick-start commands (build, validate, smoke, ci), repo layout pointer. A first-time reader who has installed the package has no narrative path from `npm install` to "I just produced a requirements set." The fixture exists (`docs/specorigin/sources/re/demo-fixture/`), the prior runs exist (`.specorigin/state/runs/20260508-*/`), but the README does not stitch them together.
2. **Two correct ways to pin `delivery_style`.** [specorigin/configs/project.yaml](../../specorigin/configs/project.yaml) supports `profiles.delivery: <name>` (profile pin) **and** `delivery_style: <string>` (shortcut), mutually exclusive. The schema enforces exclusivity; the resolver supports both; planners consume the resolved value either way. This is genuine flexibility but it adds a decision point a first-time user does not need.
3. **ADR-004 is 456 lines with three amendments in two days.** The document is correct and the amendments resolve consistently, but a reader without the lineage gets lost between original §Decision, §Composition (amended 2026-05-10), and §Project-description-driven composition (added 2026-05-10). It needs a final consolidated re-draft now that the design has converged.
4. **Working name `SpecOrigin` is treated as semi-final.** ADR-001 §Working-name says final naming is deferred to Phase 6, but the name appears in 30+ files (README, every ADR, every SKILL.md citation block). The `working_name: true` flag in `project.yaml` is the right declaration; the cost is mostly editorial.
5. **Duplicated boilerplate per SKILL.md.** Same observation as §3.3 but the usability angle: every skill author copies the Path-discipline block, the Methodology pointer, and (selectively) the Profile-sensitivity section. Drift is a real risk — wording diverges, defenses weaken silently. Factor these into `templates/_shared/`.
6. **Seven `governance-check` and seven `clarification-handler` skills are structurally near-identical.** Each scope has its own ~80–100-line implementation. Consolidating to one shared skill parameterized by scope (with per-scope policy fragments in `configs/<scope>/`) eliminates 7 × 90 = 630 lines of near-duplicate authoring surface and one drift vector.
7. **Three composition modes for tech profiles.** Curated umbrella, `project_description` block, and `includes`-driven composition. ADR-004 explains all three correctly, but a first-time pinner has to read 400+ lines of ADR to learn the right knob for their case.
8. **Slash commands are thin and duplicate the meta-orchestrator.** `/spor:plan` reproduces the meta-orchestrator's PLAN loop in 35 lines; `/spor:execute` reproduces the dispatch loop in 35 lines. Either they should be removed (the meta-orchestrator already owns the loop), or they should be mechanically generated from the meta-orchestrator's procedure.
9. **Multiple discovery surfaces.** `MANIFEST.md` (skills), `profiles/MANIFEST.md` (profiles), `methodology/README.md` (citations), `docs/decisions/` (architecture). A "framework map" page consolidating these into one cross-link index would help.
10. **Phase status drift.** [`README.md`](../../README.md) says "Phase 0 — Clean-room project bootstrap (in progress)." `MANIFEST.md` lists skills with statuses `Phase 1` / `Phase 2` / `v1.x` / `v2` / `v3` / `v4`. Recent commits ship "v4 Phase 3" work. The Phase nomenclature has at least three concurrent meanings (clean-room phases vs. SDLC version phases vs. v4-internal phases). Pick one.

### 4.3 Usability recommendations

1. **README quickstart.** Add a "Try it in 5 minutes" section that walks a new user through: clone → `npm ci` → look at `docs/specorigin/sources/re/demo-fixture/` → run `/spor:plan` against it in Claude Code → look at `.specorigin/state/runs/<run-id>/`. Even pre-Phase-1 measurement, this is the single most leveraged usability change in the repo.
2. **Collapse the delivery pinning modes.** Pick one: either `profiles.delivery: <name>` (recommended — composition + custom profile authoring) or `delivery_style: <string>` (simpler, no profile semantics). Keeping both means every user makes a meta-decision before pinning. Recommend removing the string shortcut and offering `profiles.delivery: classical` (etc.) as the only mode.
3. **Consolidate ADR-004 into a clean draft.** Same content, single coherent narrative, no "amended 2026-05-10" interleavings. Keep the amendment history at the bottom; rewrite the body. The ADR is the front door for anyone authoring a profile — its length is a usability tax.
4. **Factor shared SKILL.md blocks.** Author once under `specorigin/templates/_shared/`:
   - `path-discipline.md` — the defensive block
   - `methodology-pointer.md` — the inline citation conventions
   - `profile-sensitivity.md` — the parameter-injection contract
   Reference from each SKILL.md as `<!-- include: _shared/path-discipline.md -->`. The build step expands at emit time.
5. **Consolidate `governance-check` and `clarification-handler` per scope.** Two shared skills (`_shared/governance-check`, `_shared/clarification-handler`) parameterized by `scope` and (for governance) a `policy_path` pointing at `configs/<scope>/governance.yaml`. Saves 12 of the 62 SKILL.md files.
6. **Pick the project name now or commit to "SpecOrigin = the name."** Either rename now while the surface is still small, or remove the "working_name" hedge from documentation. The current half-state — name shipped everywhere but flagged as provisional — has the worst of both options.
7. **Add a framework-map page** (`docs/MAP.md`) listing the discovery entry points in one place: manifests, ADRs, methodology, schemas, scripts.
8. **Phase nomenclature.** Settle on a single phase model. Suggestion: clean-room phases (0–6) drive the *project plan*; SDLC versions (v1/v2/v3) drive *which scopes are live*; do not introduce per-version internal phases (v4 Phase 1, 2, 3) as a third axis. The granular work-tracking belongs in tasks/commits, not in skill status fields.

---

## 5. Weakest spots (concrete failure modes to watch)

These are not yet failures, but they are the places where the architecture is most likely to bend first.

1. **Empirical gap on the headline claim.** No Phase 1 measurement has been captured. If a run shows < 30 % savings or, worse, *negative* savings (planner envelope dominates), the architectural narrative needs revision. Worth knowing now, not in Phase 3.
2. **`pm/planner` consultation explosion.** A genuinely poorly-shaped charter triggers all five consultations. There is no hard budget. Worst-case planning envelope is the cost of the user's worst question.
3. **Profile content size.** Today: ~150-220 lines per profile, ~300 lines merged. At a ~10-profile mature state and a fully-loaded `defaults` tree, individual skills will see four-figure-line profile inputs. Without a section-extraction helper, this is a slow-growing per-skill token tax.
4. **Skill-level boilerplate drift.** Path-discipline and methodology blocks are copy/pasted across 62 SKILL.md files. The first time one diverges silently (e.g., a single skill's path discipline forgets the `tests/fixtures/expected/` exclusion), measurement contamination becomes possible.
5. **Cross-scope planning composition is one paragraph.** Meta-orchestrator §Cross-scope planning describes the two-step `re/ → arch/` composition in 8 lines. The full v3 chain (re→arch→dev→qa→ux→pm) is not described. Until it is, every new scope-chain is a per-run improvisation.
6. **ADR-004 still in Draft.** Promotion is gated on the v4 adoption-plan step 5 (contrasting profile produces visibly divergent output). The `embedded-c-misra` + `medical-device-iec62304` pair exists; the divergence check has not been published.
7. **Build pipeline runs on every artifact regardless of change.** [specorigin/scripts/build.ts](../../specorigin/scripts/build.ts) reads all artifacts, transforms all of them, then writes only the changed ones. Fine at 70 artifacts; at 500+ this becomes a noticeable CI step. Add a content-hash short-circuit if the manifest grows.
8. **Demo-fixture is the only fixture.** Phase 5 plans for multi-fixture validation; pre-Phase-5, every measurement claim rests on one SDLC slice. A second fixture (a pure arch/ refactor or a sec-only audit) is cheap insurance.

---

## 6. Recommended next steps (in execution order)

1. **Run Phase 1 measurement.** This is gate #1 for promoting any ADR from Draft to Accepted and for trusting the architecture's headline numbers. (Performance / Process)
2. **Author a README quickstart walkthrough** against the demo-fixture. (Usability)
3. **Consolidate ADR-004 into a clean draft.** (Usability)
4. **Pick one `delivery_style` pinning mode** and remove the other from the schema + resolver. (Simplicity)
5. **Per-scope manifest slices.** (Performance)
6. **Hard budget on `pm/planner` consultations.** (Performance)
7. **Factor shared SKILL.md blocks into `templates/_shared/`** and wire the build step's include expansion. (Simplicity)
8. **Consolidate `governance-check` + `clarification-handler` per scope into shared skills.** (Simplicity)
9. **Document and adopt the prompt-cache strategy.** (Performance)
10. **Promote ADR-001 through ADR-004 from Draft to Accepted** once #1 passes. (Process)

The first three items together require less than two weeks of focused work and resolve the largest open risks. Items 4–8 are tractable in another two weeks. Item 9 depends on the cache-instrumentation choice surfaced by item 1; item 10 is the formal close on the round.

---

## 7. Open questions for the project author — resolved 2026-05-11

The five questions in the draft of this assessment were answered by the project author in the same review session. Recorded here so the follow-up recommendations in §6 stay aligned with the project's intent.

1. **Phase 1 measurement deferral — deliberate.** Sequencing is intentional; the harness is ready and will be run when the project author chooses to spend the run. Recommendation §6.1 stands (run it before broader scope expansion), reframed as "when, not whether."
2. **`delivery_style` pinning — converging on `profiles.delivery: hybrid` as the documented default.** The string-shortcut form can be retired. Recommendation §4.3.2 is confirmed in this direction.
3. **`docs/methodology/<scope>-scope.md` audience — both contributors and auditors.** A small refinement: within each scope catalog, separate the "skill authors: how to cite" from "auditors: provenance chain" sections, so both audiences land in the right place.
4. **`MANIFEST.md` — generation from the on-disk tree is planned.** Drift recommendation reframed: implement the planned generation step in the build pipeline now rather than treating the hand-edited form as steady state. The CI lint becomes a regression guard for the generator, not the source of truth.
5. **Naming — "SpecOrigin" is the final name.** The `working_name: true` flag in `project.yaml` and the deferral note in ADR-001 §Working-name can be removed. README, every ADR, and every reference can drop the provisional hedge. Recommendation §4.3.6 collapses to the first option (commit to the name).

### 7.1 Follow-up actions implied by the answers

- Remove the `working_name` flag and ADR-001 §Working-name; sweep "working name" hedges from README + ADRs in one cleanup pass.
- Schedule the Phase 1 measurement run as the next deliverable after the ADR-004 consolidation (§6.3).
- Add a `build-manifest.ts` script that emits `MANIFEST.md` from the on-disk tree; switch CI lint from drift-detection-only to generated-output check (same pattern as `npm run build:check`).
- Retire the `delivery_style: <string>` schema branch in a focused commit; default to `profiles.delivery: hybrid` and update any fixture that pinned the string form.
- Split each `docs/methodology/<scope>-scope.md` into an authoring section + provenance section (a heading split, not a file split).

---

## Appendix A — Inventory snapshot

| Artifact class | Count | Total lines | Notes |
|---|---:|---:|---|
| Meta-orchestrator | 1 | 129 | cap 250 |
| Scope-planners | 7 | 921 | cap 200 each |
| Skills (SKILL.md) | 62 | 5 322 | avg 86 |
| Industry profiles | 6 | ~1 080 | avg ~180 |
| Tech umbrella profiles | 2 | ~370 | |
| Tech fragments | 8 | ~1 100 | (not directly counted) |
| Delivery profiles | 3 | ~415 | |
| Schemas | 6 | — | JSON Schema 2020-12 |
| Framework scripts (TS) | 5 | 1 394 | build, watch, validate-schemas, load-profile, resolve-project-profiles |
| Slash commands | 10 | — | spor:init/plan/execute/freeze/list/show/status/build/validate/watch |
| ADRs (Draft) | 4 | — | 001 arch, 002 MCP, 003 scripting, 004 profiles |

## Appendix B — Cross-reference index

- Architecture: [ADR-001](../decisions/ADR-001-specorigin-architecture.md)
- MCP scope: [ADR-002](../decisions/ADR-002-mcp-migration-scope.md)
- Scripting choice: [ADR-003](../decisions/ADR-003-scripting-language.md)
- Profiles: [ADR-004](../decisions/ADR-004-profiles.md)
- Measurement protocol: [docs/design/MEASUREMENT.md](../design/MEASUREMENT.md)
- Methodology catalogs: [docs/methodology/](../methodology/)
- Canonical source root: [specorigin/](../../specorigin/)
- Generated runtime artifacts: [.claude/](../../.claude/), [.github/](../../.github/)
- Demo fixture: [docs/specorigin/sources/re/demo-fixture/](../../docs/specorigin/sources/re/demo-fixture/)
- Baseline measurement: [measurement/baseline/](../../measurement/)
