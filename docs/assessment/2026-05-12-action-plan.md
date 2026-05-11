# SpecOrigin — Post-v2 Action Plan

- **Source:** [2026-05-12 v2 assessment](2026-05-12-status-and-improvement-assessment-v2.md)
- **Created:** 2026-05-12
- **Baseline commit at planning:** `cfda393`
- **Format:** working tracker. Update inline as items land. Keep entries lean.

---

## Status snapshot

| Lane | Open | In-progress | Done |
|---|---:|---:|---:|
| P0 (block CI / shipping) | 0 | 0 | 1 |
| P1 (correctness + validation) | 1 (deferred) | 0 | 4 |
| P2 (usability + onboarding) | 0 | 0 | 4 |
| P3 (editorial + consolidation) | 0 (1 deferred-with-rationale) | 0 | 3 |

`P0.1` (CI red on `integration.planner.md`) was fixed in `cfda393` before this plan was authored. No remaining P0s.

Shortest-path-to-baseline (P1.1 + P1.2 + P2.1) landed in the same wave; P1.3 is the headline remaining gate.

---

## Execution order (read top-to-bottom)

The list below is the recommended order. Items are independent unless a `depends:` line is set.

### Lane P1 — correctness & validation

#### P1.1 Static `consumes:` DAG validator (CI gate)
- **Why:** 120 skills declare producer/consumer edges. A typo in one `consumes:` path is currently a runtime failure, not a CI failure.
- **Output:** new step in `npm run ci`. Validator script under `.specorigin/scripts/validate-consumes-dag.ts`. Fails on (a) missing producer for a declared consumer, (b) cycles, (c) `consumes:` paths that don't resolve to any skill's `outputs:`.
- **Acceptance:** running `npm run ci` on a synthetic broken consumes path exits non-zero with the offending skill named.
- **Effort:** S (½–1 day).
- **Status:** DONE — validator + `npm run validate:dag` step wired into CI. Baseline clean: 120 skills, 171 producer→consumer edges, 0 defects. Synthetic typo test exits non-zero with offending skill named + nearest-match suggestion.

#### P1.2 `max_iterations` cap on Wave B subagent dispatch
- **Why:** ADR-006 §Negative names runaway compile-fix loops as a risk. No enforcement today.
- **Output:** `max_iterations` field added to brief frontmatter (schema-validated) for every `dev/emit-*` + `qa/emit-tests` skill. Default value chosen per skill. `<scope>/governance-check` rejects briefs missing the field or with values above a policy cap.
- **Acceptance:** removing the field from a brief fails governance; a brief with `max_iterations: <reasonable>` passes.
- **Effort:** S (1 day).
- **Status:** DONE — `delegation:` + `max_iterations:` (min 1, max 20) added to SkillFrontmatter schema with conditional requirement. 8 subagent-delegated Wave B SKILL.md files (dev/emit-{api, business-logic, data-access, state, ui, view, worker}, qa/emit-tests) declare `delegation: subagent` + `max_iterations: 5`. `validate:schemas` extended to validate all 120 SKILL.md frontmatters against the schema and catches missing/out-of-range values. `dev/governance-check` + `qa/governance-check` carry the corresponding `GD-BRIEF-CAP` / `GQ-BRIEF-CAP` block-severity policy for runtime enforcement.

#### P1.3 Phase 1 measurement run (with cache instrumentation)
- **Why:** the headline cost-savings claim (≥ 30 % vs. baseline net of envelope) is unverified and now spans a ~2× larger surface. v1's #1 recommendation, still unfired.
- **Pre-req:** ADR-005 §Adoption-plan items 2–4: cache-boundary annotations in `resolve-project-profiles.ts`; measurement-harness cache-hit telemetry; per-tier invalidation accounting. **DONE** — items 2 + 3 already shipped in prior waves; item 4 instrumentation landed alongside this plan (per-skill cold/warm reuse, `cache_strategy` block, optional `--resolution-summary` cross-reference flag, sanity anomalies suppressed under `--dry-run`).
- **Output:** measurement run against `demo-fixture`; report under `docs/measurement/2026-05-NN-phase-1.md` with per-tier hit rates + net cost vs baseline + verdict on the 30 % gate.
- **Acceptance:** report committed; ADR-005 status moves from Draft → Proposed (or Accepted) based on the verdict.
- **Effort:** M (3–5 days, dominated by harness + analysis).
- **Status:** harness ready; the run itself is operator-triggered (~$8–15 in Anthropic API tokens for a 3-iteration baseline + the corresponding SpecOrigin path run; see `measurement/baseline/README.md` + `measurement/MAXPRO-RUNBOOK.md`).
- **depends:** independent of P1.1, P1.2; do in parallel if possible.

#### P1.4 `tests/integration/safety-defaults.test.ts`
- **Why:** the five meta-enforced integration safety defaults (dry-run-first, manifest-summary-before-live-rerun, no auto-raise of `max_operations`, secret-leak spot-check, partial-success-not-backward-signal) are doctrine in `meta-orchestrator.md` but unenforced in code.
- **Output:** a test suite that exercises each default against a stub integration skill.
- **Acceptance:** removing any default from `meta-orchestrator.md` causes the corresponding test to fail.
- **Effort:** S (½–1 day).
- **Status:** DONE — `tests/integration-safety-defaults.test.ts` (flat-name convention) pins all 5 defaults by headline regex + body-token check. Synthetic regression test verified: deleting any default fails the test with the missing pin named; gutting a bullet body fails the test with the missing tokens named. Wired into `npm run ci` as `test:integration-safety-defaults`. Companion pin added for the chain-budget enforcement paragraph (introduced in P3.4) cross-validated against `specorigin.yaml` keys.

#### P1.5 Tier-1 prefix size budget assertion
- **Why:** audience axis added a 4th JSON to the merged-profile prefix. Without a budget, the prefix drifts up silently.
- **Output:** assertion in `build-manifest.ts` (or new `validate-tier1-budget.ts`) that the resolved merged-profile JSON for `demo-fixture` is ≤ 8 K tokens. Threshold revisable based on measurement.
- **Acceptance:** running CI on a profile that crosses the budget fails with the size delta named.
- **Effort:** XS (½ day).
- **Status:** DONE — new `.specorigin/scripts/validate-tier1-budget.ts` runs the resolver, sums the resulting tier_1 file sizes, and fails if the prefix exceeds the budget. Budget set at 128 KB (~32 K tokens) — current state is ~85 KB (~21 K tokens, 64.7% of budget), leaving ~50 % headroom for organic growth. The 8 K original target was unrealistic (`MANIFEST.md` alone is ~37 KB / ~9.3 K tokens). Synthetic regression verified: a 100 KB manifest insertion fails the gate with the 67 KB over-budget delta named. Wired into `npm run ci` as `validate:tier1-budget`.

### Lane P2 — usability & onboarding

#### P2.1 README quickstart + brief-as-canonical-artifact explainer
- **Why:** the framework's surface doubled; the README is still a 30-line skeleton. New users see neither the layer model nor the "you get a brief + downstream-derived code" contract.
- **Output:** README rewrite. Quickstart against the demo-fixture (one-shot command path). Explicit explainer of the brief-as-canonical-artifact contract for Wave B skills. First link → `docs/concept.md`.
- **Acceptance:** a reader who has never seen the project can run the demo path from README alone.
- **Effort:** S (½–1 day).
- **Status:** DONE — README rewritten (80 lines). Leads with the end-to-end value proposition; first link is `docs/concept.md` (closes P2.3); dedicated "Three layers" table covers spec / bridge / integration with one example per layer; dedicated "Brief-as-canonical-artifact" section explains the Wave B contract (what's guaranteed vs. what's downstream-derived) and surfaces the `max_iterations` cap; "Try it in 5 minutes" quickstart preserved against the demo-fixture; commands list now includes `validate:dag`. P2.2 (brief contract as ADR-006's *first heading*) still open — README surfaces it, ADR-006 still buries it.

#### P2.2 brief-as-canonical-artifact heading in ADR-006
- **Why:** ADR-006 buries the contract under §Subagent-delegation-policy. New contributors browsing ADRs miss it.
- **Output:** ADR-006 first heading is the contract itself; existing §Subagent-delegation-policy stays as the mechanics section under it.
- **Acceptance:** opening ADR-006 surfaces the contract in the first screen.
- **Effort:** XS (½ hour).
- **Status:** DONE — new top-level §Brief-as-canonical-artifact (the user-visible contract) section landed immediately after the frontmatter. The detailed §Subagent-delegation-policy stays as the mechanics layer below.

#### P2.3 Promote `docs/concept.md` to README first link
- **Why:** the readable framework map already exists; surfacing it costs nothing.
- **Effort:** XS. Bundle with P2.1.
- **Status:** DONE — folded into P2.1 README rewrite.

#### P2.4 ADR promotion doctrine — `docs/decisions/PROMOTION.md`
- **Why:** ADR-007 jumped Proposed → Accepted on design-completeness; ADR-001/002/003/004 are gated on Phase 5; ADR-005/006 on Phase 1. Inconsistent without an explicit rule.
- **Output:** short `docs/decisions/PROMOTION.md` (≤ 1 page) stating which gates move ADRs through which statuses, applied retroactively where status is wrong.
- **Acceptance:** every ADR's status is justified by a stated rule.
- **Effort:** XS (½ hour) for the rule; XS more for any retroactive corrections.
- **Status:** DONE — `docs/decisions/PROMOTION.md` landed. Five legitimate gate types declared (empirical measurement, adoption-confirmation, design-completeness, wave-completion, Phase 5 sign-off) with kind-matches-gate rule. Current ADR statuses audited + tabulated; ADR-007's design-completeness promotion is justified under the rule, ADR-001/002/003/004/005/006 are correctly Draft / Proposed pending their respective gates.

### Lane P3 — editorial & consolidation

#### P3.1 Drop ADR-006 §Naming-consideration (or move to `drafts/`)
- **Why:** decision made (`SpecOrigin` confirmed in ADR-001 + ADR-006 amendments). The SpecDev / SpecForge discussion is conversational debris in the live ADR body.
- **Output:** §Naming-consideration removed from ADR-006 body, optionally relocated to `docs/decisions/drafts/adr-006-naming-history.md` for archival.
- **Effort:** XS.
- **Status:** DONE — section dropped (~27 lines). Adjacent reference in §Alternatives D scrubbed of the "OriginForge" example name. Adoption-plan item 2 (naming question) removed; subsequent items renumbered. Amendment-history entry added recording the editorial pass. Naming history is preserved in the ADR-006 amendment-history entries dated 2026-05-11.

#### P3.2 Factor shared SKILL.md blocks into `templates/_shared/`
- **Why:** path-discipline (~5 lines × 120) + methodology-pointer (~2 × 120) + profile-sensitivity blocks are copy-pasted across 120 skills. 600 + 240 = ~840 lines of drift surface.
- **Output:** `templates/_shared/` directory with the canonical blocks; `build.ts` (or a new build step) include-expands them on `npm run build`. SKILL.md sources keep only an include directive.
- **Acceptance:** editing a `_shared/` block once propagates to every skill that includes it on next build.
- **Effort:** M (1–2 days). Affects 120 files mechanically.
- **Status:** DONE — `templates/_shared/path-discipline.md` authored. `build.ts` extended with `expandIncludes()` honoring `<!-- include: _shared/<name>.md -->` directives; runtime artifacts (`.claude/skills/`, `.github/skills/`) carry the full expanded text. 72 SKILL.md files swept (61 exact-match + 10 short variants + 1 intermediate-length); all now reference the canonical block via include directive. Source-of-truth count for path-discipline collapsed from 72 to 1. Audit on the other candidates: profile-sensitivity is only 2 instances (not worth factoring); methodology-pointer is per-skill content (not a shared block). Missing-template failure is loud (build throws). Propagation acceptance verified: edit + build → 72 runtime files updated; revert + build → 72 runtime files restored.

#### P3.3 Consolidate 7× `governance-check` + 7× `clarification-handler`
- **Why:** 14 near-duplicate SKILL.md files; each pair structurally identical to its siblings.
- **Output:** parameterized `_shared/governance-check` + `_shared/clarification-handler` (take `scope:` + `policy_path:`). Per-scope wrappers either retire or become two-line includes.
- **Effort:** M (1 day).
- **Status:** DEFERRED — audit shows the v2 assessment's "near-duplicate" framing was generous. Actual file inventory: 6 + 6 = 12 files (not 14 — `sec/` scope has no governance-check or clarification-handler). Pairwise diffs across governance-check files run 89–97 changed lines in ~75–80 line bodies; clarification-handlers diverge by ~129 lines per pair. The files share **structure** (Prerequisites / Skill Execution / Verdict / Outputs / Error Handling / Definition of Done) but the **content** is scope-specific: each has its own parameter list, methodology citation, policy IDs, output paths, and even the Verdict wording diverges in 3+ variants. Factoring would either (a) lose meaningful scope-specific guidance or (b) require a richer templating system (parameter substitution, not just dumb include-expansion). The XS portion — truly-identical multi-line blocks shared across all 6 — was checked and yields only ~5–10 lines per pair; not worth the include indirection. **Recommended re-scope:** treat the per-scope files as legitimately distinct skills rather than duplicates. Revisit only if a future change adds a new policy that all 6 governance-checks must enforce identically (the BRIEF-CAP policy added in P1.2 to dev + qa is one example — but it's only 2 of 6, so still scope-targeted).

#### P3.4 `pm/planner` consultation budget + `integration/planner` cross-target chain budget
- **Why:** `pm/planner` consults [re, arch, sec, dev, qa]; `integration/planner` can dispatch across multiple targets in one run. Both have unbounded fan-out today.
- **Output:** explicit budget field in each planner's body (max consultations per plan / max targets per chain). Meta-orchestrator enforces.
- **Effort:** S (½ day per planner).
- **Status:** DONE — `pm/planner` already had `consultation.max_consultations_per_round: 2` from prior work (no change needed). `integration/planner` gained a new §Chain budget section honoring `integration.max_targets_per_round: 3` + `integration.max_actions_per_round: 12` (declared in `specorigin.yaml`). Meta-orchestrator §Integration-layer dispatch adds **Chain-budget enforcement** paragraph rejecting over-broad PlannerOutputs. Pinning test extended to cross-verify the doctrine in meta + the keys in `specorigin.yaml`.

---

## Out of scope for this plan (explicitly deferred)

Carried from v2 §8 + prior session decisions; tracked but not picked up here:

- ADR-007 item 7 — Phase B per-target follow-ons (`github/open-prs`, `jira/sync-burndown`, `confluence/publish-adrs`, etc.).
- ADR-007 item 8 — Phase C catalog expansion (Linear, Figma, Slack).
- Transport implementation (`gh-cli.ts`, `mcp.ts`, etc.) — locked to one standard per target per `4bf1f91`; implementation lands on first real-system run.
- TODO-2 from `_open-questions.md` — planner intercomm restriction (orchestrator ↔ planner only).
- OQ#3 from `_open-questions.md` — `re/intake-triage` extension audit.

---

## Working notes / log

- 2026-05-12 — plan authored against v2 assessment. P0.1 (CI red) was already resolved in `cfda393` and is recorded as Done; this plan starts from a green CI.
- 2026-05-12 — P1.1 + P1.2 + P2.1 + P2.3 landed (shortest path to a healthier baseline). CI green with the two new gates: `validate:dag` (DAG correctness) + extended `validate:schemas` (SKILL.md frontmatter against `SkillFrontmatter.schema.yaml`).
- 2026-05-12 — P1.3 prep done: ADR-005 §Adoption-plan items 2–4 are all ✓. Harness now emits `cache_strategy`, `per_skill_cache_reuse`, and `sanity_anomalies` in `tokens.json`; new `--resolution-summary <path>` flag cross-references the resolver's tier-1/tier-2 cache boundaries so the comparison's tier accounting is auditable. ADR-005 items 5–6 (the run + promotion) remain operator-gated on LLM-API budget.
- 2026-05-12 — Phase 1 measurement run scaffolded under `measurement/runs/20260511-202843-phase1-maxpro/` (gitignored). MAXPRO-RUNBOOK path-drift fixed (orchestrators/meta.md → meta/meta-orchestrator.md). Operator deferred the run itself to 2026-05-13.
- 2026-05-12 — P2.2 + P3.1 + P2.4 landed (ADR editorial bundle). ADR-006 now opens with the brief-as-canonical-artifact contract as a first-screen heading + has §Naming-consideration excised. `docs/decisions/PROMOTION.md` authored — five gate types tabulated; current ADR statuses audited and recorded.
- 2026-05-12 — P1.4 + P3.4 landed. New CI gate `test:integration-safety-defaults` pins the 5 meta-enforced safety defaults + the chain-budget doctrine. `integration/planner` gained §Chain budget; meta-orchestrator §Integration-layer dispatch gained **Chain-budget enforcement** paragraph; specorigin.yaml gained `integration.max_targets_per_round: 3` + `integration.max_actions_per_round: 12`.
- 2026-05-12 — P3.2 landed. `templates/_shared/path-discipline.md` is now the single source for the path-discipline block; `build.ts` expands `<!-- include: _shared/<name>.md -->` directives during the canonical → runtime transform. 72 SKILL.md files swept (3 inline-variant texts unified onto the canonical version in the process). Drift surface for path-discipline collapsed from 72 to 1; pattern extensible to any future shared block.
- 2026-05-12 — P3.3 audited + deferred with rationale. The 12 governance-check + clarification-handler files are structurally similar but content-divergent (pairwise diffs of 89–129 lines in 75–100 line bodies). The v2 assessment's "near-duplicate" framing was generous; factoring at the proposed scope would either lose meaningful scope-specific guidance or require a richer templating system. Re-scope recorded in the action plan; revisit only if a future change adds a policy that all 6 governance-checks must enforce identically.
- 2026-05-12 — P1.5 landed. `validate-tier1-budget.ts` runs the resolver and asserts tier-1 prefix size ≤ 128 KB / 32 K tokens. Current state: 85 KB / 21 K tokens (64.7 % of budget). The original 8 K target from the action plan was unrealistic — MANIFEST.md alone is ~9.3 K tokens. Wired into `npm run ci` as `validate:tier1-budget`. Synthetic over-budget injection verified.
