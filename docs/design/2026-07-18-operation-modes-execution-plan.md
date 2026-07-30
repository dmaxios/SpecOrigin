# Operation modes — execution plan

> **CLOSED 2026-07-30 — all six work packages shipped.** WP1 (ADR-011 migration) landed 2026-07-18; WP2–WP6 (ADR-010 Phases A–D) landed by 2026-07-19. Evidence: `test:standalone-contract`, `test:integration-git`, `test:plugin-pack`, `test:wp6-gate-mcp` all in `npm run ci`.
>
> **ADR-010 itself remains Draft**, and that is not a contradiction: its gate is a *live read-only workbench run*, which is an operational event this plan never claimed to deliver.

> **Status legend** — ✅ DONE · ◐ PARTIAL · ⏸ DEFERRED (blocker named) · ⛔ OBSOLETE · ⬜ OPEN

- **Date:** 2026-07-18
- **Type:** execution plan (dependency-ordered work packages)
- **Binds:** [ADR-010](../decisions/ADR-010-operation-modes.md) (three-roots model, Draft), [ADR-011](../decisions/ADR-011-planning-as-skills.md) (planning as skills, Draft)
- **Source analysis:** [operation-modes concept study](../studies/2026-07-17-operation-modes-concept.md)

Each work package is independently shippable, lands on `develop` via its own branch, full `npm run ci` green, bootstrap lock recomputed where canonical files change. Order below is dependency order; WP1 and WP2 are parallelizable (disjoint file surfaces) if desired.

---

## WP1 — ADR-011 migration: planners → planning-skills *(medium; one branch, two ordered commits)*  ·  ✅ **DONE**

**Commit 1 — factoring (no behavior change).** Factor the shared 8-section planner skeleton into `templates/_shared/` include blocks; planner bodies keep only scope doctrine. Correctness is mechanical: rebuild and diff — emitted planner artifacts functionally unchanged. This commit exists so the invariant "nothing changed" is proven *before* the files move; once they move there is no baseline to diff, and any regression found later is attributable to the migration alone.

**Commit 2 — migration.** `planners/<scope>.planner.md` → `skills/<scope>/plan/SKILL.md` with `kind: capability`, `exec: llm`, `produces:`, structured `consults:` frontmatter (D5). Meta + `spor:plan` rewired to dispatch planning-skills directly with dispatch-mode-by-weight criteria (D4). Consultation-isolation doctrine sentence pinned in the meta (D3).

- **Deliverables:** shared blocks + slimmed bodies (commit 1); 8 planning-skills; meta/`spor:plan` updates; `build.yaml` planner-target retirement; migrated `planner-invocability` test (now asserting on `skills/<scope>/plan/`); new doctrine test: consultations-always-isolated wording + `consults:` frontmatter validity; `shared-blocks` test extended.
- **Gate:** CI green incl. migrated tests; ADR-011 → Accepted.
- **Risk:** silent loss of `user-invocable: false` discipline in the move — the migrated test is the guard; land test changes in the same commit as the file moves.

## WP2 — ADR-010 Phase A: anchor, roots, provenance, promotion *(medium-large)*  ·  ✅ **DONE**

The workbench MVP, read-only toward the workspace:

1. **Resolver module** (`scripts/resolve-roots.ts`): framework/workspace/data root resolution; all scripts and dispatch parameters consume it (extends the `parameters.output_dir` precedent).
2. **Target anchor**: `.specorigin/project.yaml` walk-up discovery; consent-gated bootstrap on absence (`spor:init` becomes mode-aware — anchor-only creation in separated targets, never silent).
3. **Placement map defaults**: `.specorigin/{runs,audit,archive}/` + `docs/specorigin/` (+ `sources/`); embedded degenerate case via resolution order (`.specorigin/project.yaml` → legacy `specorigin/configs/project.yaml`).
4. **Provenance**: `framework_ref` (git SHA + `framework_root_hash`) in `RunLock.schema.yaml`; framework pin block in the anchor schema (new `TargetAnchor.schema.yaml` or ProjectConfig extension).
5. **Promotion trio (D7)**: `spor:promote` command; deterministic `promote-artifacts.ts` (copy → archive superseded → provenance stamp → ledger record; zero content transformation); `promotes_to:` frontmatter + schema field.

- **Deliverables:** above + doctrine tests (anchor discovery incl. walk-up and refusal-to-silently-create; promotion determinism + provenance stamp; resolver path unit tests); run-layout validator taught the new placement map.
- **Gate — the Phase A proof:** a recorded read-only workbench run against an external fixture repo: discovery → (consented) bootstrap → brownfield `re/` analysis → evidence in the target's `.specorigin/runs/` → `spor:promote` of an accepted artifact into `docs/specorigin/` → run-lock carrying `framework_ref`. CI green. ADR-010 → Proposed.
- **Risk:** path-resolution touches many scripts; the run-layout validator and path-discipline audit are the regression nets — extend them first, then refactor against them.

## WP3 — Standalone contract (ADR-010 D5, sharpened) *(small-medium)*  ·  ✅ **DONE**

`standalone:` frontmatter with the sharpened eligibility rule: `kind: capability` ∧ no envelope-bound `consumes:` (gate policy, approval records) ∧ bundleable runtime. Hard exclusions encoded: integration *write* skills never standalone; `governance-check` standalone only as advisory-with-default-ruleset. Planning-skills may declare it (ADR-011 D7, advisory plans).

- **Deliverables:** frontmatter field + `SkillFrontmatter.schema.yaml`; doctrine test dispatching each `standalone: true` skill with zero context; curated first candidate list.
- **Gate:** CI green; every `standalone: true` skill passes the zero-context dispatch test.
- **Depends on:** WP1 (planning-skills exist), not on WP2.

## WP4 — ADR-010 Phase B: `integration/git` *(large; the one that must be right)*  ·  ✅ **DONE**

Governed writes to the separated workspace: branch → commit → PR under full ADR-007 defaults (dry-run manifest, ledger entry citing `approved_plan_hash`, `max_attempts: 1`, no silent retry). Existing integration-ledger, per-artifact gate, and dry-run machinery carry most of the load.

- **Deliverables:** `integration/git/{client,create-branch,commit-artifacts,open-pr}` skills; ledger + manifest wiring; doctrine tests mirroring `integration-safety-defaults`.
- **Gate:** end-to-end demo — workbench plans, user approves, generated artifact lands in the target via PR, ledger + run-lock attest the chain. ADR-010 → Accepted.

## WP5 — ADR-010 Phase C: plugin build target *(medium)*  ·  ✅ **DONE**

`specorigin build --target plugin`: curated `standalone: true` subset emitted as a Claude Code plugin (marketplace manifest) + Copilot equivalent, `spor:*` namespaced. **Script bundling constraint** (from the 2026-07-18 Q2 analysis): deterministic skills' scripts must ship self-contained — esbuild-bundled single files or documented runtime prerequisite; decide during WP5, prototype both on `secret-scan`.

- **Deliverables:** build target + build-sync CI coverage for the new channel; bundling decision recorded in ADR-010 amendment; first published pack.
- **Depends on:** WP1 + WP3.

## WP6 — ADR-010 Phase D: CI-gate action, MCP adapter *(small each; thin layers)*  ·  ✅ **DONE**

- CI-gate: deterministic validation subset (`spor:validate` + governance + run-layout + pin/compat check against the anchor's framework pin) packaged as a pinned GitHub Action for target repos.
- MCP adapter (ADR-002 scope): planning-skills + standalone skills exposed as MCP tools over the WP3 dispatch surface.

---

## Cross-cutting rules

- Every WP that touches canonical files: bootstrap lock recompute + rebuild in the same commit (pre-commit gate enforces).
- Doctrine tests land in the same commit as the behavior they pin — never after.
- ADR promotions are work-bound to the gates above, per [PROMOTION.md](../decisions/PROMOTION.md).
- The 0.4.0 release naturally cuts after WP2 (workbench read-only demoable); 0.5.0 after WP4 (full workbench).

## Open points carried into the work (not blockers)

- `governance-check` advisory default ruleset content (WP3) — product decision on what a policy-less check should assert.
- Whether `sources/` defaults under `docs/specorigin/sources/` or stays user-located (WP2, placement-map detail).
- Node-runtime prerequisite vs. full bundling for the plugin pack (WP5).

## Post-plan addendum (2026-07-25)

- **First frozen workflow candidate:** the brownfield-opening chain (map → inventory → recovery ∥ hotspots ∥ data-model-recovery, + intake-triage/glossary/sec scans). After the first real brownfield run executes it, freeze that plan as `workflows/arch/brownfield-opening.workflow.yaml` — which legitimately resurrects `spor:freeze` (retired 2026-07-25 until a workflow existed).
