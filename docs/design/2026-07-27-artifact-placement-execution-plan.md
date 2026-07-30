# Artifact placement — execution plan

> **Status 2026-07-30 — 1 of 9 done, 8 open. This is the active stream.** `WP-D7` landed and turned out three times larger than written; the rest is untouched. `WP-D1` blocks D2–D6 and is the only sensible entry point.

> **Status legend** — ✅ DONE · ◐ PARTIAL · ⏸ DEFERRED (blocker named) · ⛔ OBSOLETE · ⬜ OPEN

- **Date:** 2026-07-27
- **Status:** Open
- **Type:** execution plan (dependency-ordered work packages)
- **Binds:** [ADR-020](../decisions/ADR-020-artifact-placement-and-delivery.md) (artifact placement, Draft) — carries its Adoption plan as `WP-D*`
- **Related:** [ADR-010](../decisions/ADR-010-operation-modes.md) D2/D3/D7 (placement map + transport + promotion) · [ADR-007](../decisions/ADR-007-integration-layer.md) (the transport this stream does not touch) · [ADR-017](../decisions/ADR-017-skill-admission-rule.md) (amended by WP-D7) · [findings remediation](2026-07-26-findings-remediation-plan.md) (WP-R8 — generalized by WP-D8) · [route-attribution plan](2026-07-27-route-attribution-execution-plan.md) (the other half of the ADR pair; **no shared mechanism**)
- **Prefix:** `WP-D*`, to avoid collision with `WP-A*`, `WP-E*`, `WP-P*`, `WP-R*`, `WP-T*`

Each work package is independently shippable, lands on `develop` via its own branch, full `npm run ci` green, bootstrap lock recomputed where canonical files change.

## 1. State at HEAD (verified 2026-07-27)

**The docs half is complete, the target-tree half is empty.**

```text
promotes_to coverage      105 declared / 65 excluded-with-reason  (tests/promotes-to-coverage.test.ts)
emit + scaffold skills    29 across 5 scopes (arch 2, dev 20, qa 5, sec 1, ux 1)
  of which declare promotes_to      7
  of which declare nothing         22
integrates_to equivalent            does not exist
placement map                       does not exist
```

Promotion is declared (`promotes_to:`), deterministically resolved (`promote-artifacts.ts`) and CI-verified (`target-gate.ts`). Emitted code has none of the three: its destination is a per-dispatch model inference via `parameters.target_dir`.

## 2. Why this work — one package carries all the risk

WP-D1/D2/D4/D5/D6 are mechanical: a schema, a resolver over an artifact that already exists, frontmatter across 29 files, a default changed from inference to lookup, four CI checks.

**WP-D3 — the brownfield arm — is none of those.** `project-map.json` records directory *roles*; mapping roles onto `target_type` keys is judgement, and a repository with no clean role structure yields a partial map. ADR-020 D5 makes that a hard error, which is right and will be experienced as a regression against today's confident guess. This is the one package whose cost is not knowable from the ADR.

Everything else can ship without it: until D3 lands, brownfield runs have no placement map and emitters keep current behaviour. That two-mode state is temporary and must be stated in the skill bodies, not left to be discovered.

## 3. Work packages

### WP-D7 — ADR-017 clause (i) third disjunct *(small; independent, ship early)*  ·  ✅ **DONE** — widened to a clause-(i) rewrite; see below

Amend [ADR-017](../decisions/ADR-017-skill-admission-rule.md) D1 clause (i) to admit on a distinct consumed `produces:`, **or** a distinct `promotes_to:`, **or** a distinct `integrates_to:`; update the `build-manifest.ts` admission screen in step. Clause (ii) untouched.

- **Gate:** the admission screen no longer flags the 22 undeclared emitters; ADR-017's burn-down list is unchanged in every other respect.
- **Depends on:** nothing — the amendment is correct before `integrates_to:` exists.
- **Re-checked 2026-07-28. Still correct; two claims in it were not.**
  - **The screen does not exist yet.** `build-manifest.ts` has no admission logic — ADR-017 D4 says it *"gains"* one, and nothing has been built. So the false negative is **latent, not live**: this entry's *"fires the moment the screen runs"* framing overstated the urgency. What survives is the better reason to do it first — **get the rule right before anyone implements it**, since a screen written against the current clause would bake the defect in.
  - **The scope is far wider than "22 undeclared emitters".** Measured against the live catalog, **62 `kind: capability` skills fail clause (i) today** — every `*/plan`, every `governance-check`, every `clarification-handler`, all 13 `integration/*` write skills, the scan wrappers, and 27 of 29 emitters whose outputs nothing consumes.
- **That number changes what WP-D7 is.** A third disjunct fixes the emitters and leaves ~40 others failing a clause ADR-017 says exists *"only to exclude skills that produce nothing anyone reads"* — which planners, gates and integration writers plainly are not. So clause (i) is not merely missing a case; **it is the wrong test for over half the catalog it governs.**
- **Recommendation: widen WP-D7 from a one-line amendment to a clause-(i) review**, and raise it with ADR-017 rather than patching around it. Adding `integrates_to:` alone would fix the population this ADR-020 stream cares about and quietly leave ~40 legitimate skills failing the clause — the same shape of defect, one row over.
- **✅ Done 2026-07-30 — widened and landed.** ADR-017 clause (i) rewritten from two named readers to an explicit **reader list**: sibling skill, docs tree, target tree (`integrates_to:`), conductor (`PlannerOutput`), audit ledger, or an operator-read **recorded intermediate** reusing WP-R8's state-your-reason mechanism rather than a parallel one. Clause (ii) untouched; D5's burn-down unaffected.
- **A third correction surfaced while doing it.** D4's screen tests clause (ii)'s frontmatter shadow and **never examines clause (i)** — so nothing would have "flagged" the emitters, as this entry and ADR-020 D6 both claimed. Clause (i) is a human criterion applied at proposal and at ADR-017's adoption gate. The defect was doctrinal rather than mechanical, which is worse: prose has no CI. Both claims corrected at the source.
- **The framing that survives all three corrections:** get the rule right before anyone implements a screen against it. That was true when this entry said "ship early" for the wrong reason, and it is still the reason.

### WP-D1 — `PlacementMap` schema + `integrates_to:` field *(small; blocks D2–D6)*  ·  ⬜ **OPEN** — blocks D2–D6; **next up**

1. `specorigin/schemas/PlacementMap.schema.yaml` — `origin`, `derived_from`, `language`, `targets` (keyed by the `dev/decompose-tasks` `target_type` enum), `fixed`.
2. `integrates_to:` added to `SkillFrontmatter.schema.yaml` alongside `promotes_to:`; optional, pattern-constrained, so absence keeps today's meaning and the catalog migrates lazily.

- **Gate:** `validate:schemas` green; frontmatter schema accepts both fields together and either alone.
- **Depends on:** nothing.

### WP-D2 — `resolve-placement-map.ts`, greenfield arm *(medium)*  ·  ⬜ **OPEN**

Project `dev/scaffold-project/manifest.json` + the resolved tech profile into `<run-dir>/_context/placement-map.json`, wired into the bootstrap beside [`resolve-project-profiles.ts`](../../specorigin/scripts/resolve-project-profiles.ts).

- **Gate:** a greenfield run emits a schema-valid map whose `targets` cover every `target_type` the run's `tasks.json` assigns.
- **Depends on:** WP-D1.
- **Zero prompt surface** — deterministic resolution into `_context/`, already inside the allowed-read-set, so no `consumes_extra:` churn across 29 skills.

### WP-D4 — Declare `integrates_to:` across the emit surface *(medium; mechanical but broad)*  ·  ⬜ **OPEN**

**29 skills across 5 scopes**, not the "dev/emit-\* plus qa/emit-tests" the ADR's adoption plan implies — `arch/emit-fitness-tests`, `sec/emit-policy-as-code` and `ux/emit-a11y-test-config` also emit into the target tree. Seven already carry `promotes_to:` and keep it: under ADR-020 D1 those are the genuine two-destination cases (a CI config is both a decision to review and a file that must execute).

- **Gate:** every `integrates_to:` resolves against `PlacementMap.schema.yaml` — a `fixed:` key that exists or a `targets:` key in the enum (D7.1 check, landed by WP-D6).
- **Depends on:** WP-D1.
- **Risk:** the D2-class assignment is a judgement call per skill and will be got wrong somewhere. **Mitigation:** the class table ships as skill-authoring guidance in the same PR (WP-D9), not after.

### WP-D5 — `target_dir` becomes a lookup *(small)*  ·  ⬜ **OPEN**

In every emitter, default `parameters.target_dir` from `placement-map.targets[<task.target_type>]` rather than from *"scaffold-project's resolved language conventions"*. An explicit `target_dir` stays legal **only as an approved plan parameter** — bound into the plan hash, per the [`standalone-substitution.md`](../../specorigin/templates/standalone-substitution.md) rule that the question is who decided, not which mode you are in. An unresolvable `target_type` is a hard error.

- **Gate:** a dispatch with an unresolvable `target_type` fails loudly; no inference path remains.
- **Depends on:** WP-D2 + WP-D4.
- **Note:** until WP-D3, this applies to greenfield runs only. Brownfield keeps current behaviour and the skill bodies must say so.

### WP-D6 — `target-gate.ts` checks *(small–medium; the durable half)*  ·  ⬜ **OPEN**

The four ADR-020 D7 checks, extending the existing promotion-integrity verification:

1. every `integrates_to:` resolves against the schema;
2. **no file with an `integrates_to:` destination appears under `<artifacts-dir>/`** — the code-in-docs invariant promoted from prose in `paths.yaml` to a check;
3. every code-emitting run carries a `placement-map.json` with a resolvable `derived_from`;
4. every emitted file's path matches its skill's declared `integrates_to:`.

- **Gate:** each check negative-tested — it must fail on a constructed violation, not merely pass on clean input. This is the [WP-T6](2026-07-27-tier-1-remediation-execution-plan.md) lesson and the direct answer to ADR-014's vacuous-gate finding.
- **Depends on:** WP-D1 + WP-D4.
- **Why it ranks high:** D4 declares destinations once; **D6 is what stops the next emitter drifting silently.** Check 4 is the first mechanism that makes a mis-placed emission detectable at all.

### WP-D3 — `resolve-placement-map.ts`, brownfield arm *(medium–large; the risk sits here)*  ·  ⬜ **OPEN** — the risk package; sequence last

Project `arch/project-map/project-map.json` into the same schema. Directory roles → `target_type` keys.

- **Gate:** ADR-020's promotion gate needs this — *one greenfield **and one brownfield** emission landing at map-declared paths* — so the ADR cannot promote without it.
- **Depends on:** WP-D2 (same script, second arm).
- **Risk:** partial maps on repositories with no clean role structure, surfacing as blocked runs. **Not mitigated by this stream.** ADR-020 §Consequences states it; the decision to accept a blocked run over a confident guess is the ADR's, and this package is where it becomes real.
- **Sequencing:** last of the placement stream unless brownfield emission is imminent. Everything else is useful without it.

### WP-D8 — Generalize the WP-R8 coverage test *(small; last)*  ·  ⬜ **OPEN**

[`tests/promotes-to-coverage.test.ts`](../../tests/promotes-to-coverage.test.ts) asks *"declares `promotes_to:` or is a recorded intermediate"*. Generalize to *"declares a destination of either kind, or is a recorded intermediate"*, and retire the `/emit-/` and `dev/scaffold-project` exclusions.

- **Effect:** exclusions 65 → ~43; the test's own guard-the-guard assertion (`declared > excluded`, currently 105 vs 65) improves — the right direction for a check whose stated failure mode is *"the exclusion list has become the default."*
- **Depends on:** WP-D4 (retiring an exclusion before its skills declare would fail the suite).

### WP-D9 — Skill-authoring guidance *(small; ships inside WP-D4)*  ·  ⬜ **OPEN** — ships inside D4

The ADR-020 D2 class table in `docs/methodology/`, so "which destination field?" is answered once rather than re-derived per skill.

- **Depends on:** WP-D1. **Ships in the WP-D4 PR**, not after it — see D4's risk.

## 4. Consequence inventory

| Change | Consequence | Where stated |
| --- | --- | --- |
| `integrates_to:` lands (D4) | two destination fields; "which one?" on every new skill | ADR-020 §Negative; WP-D9 |
| `target_dir` hard error (D5) | brownfield runs block where they previously guessed | ADR-020 §Negative — **the accepted regression** |
| Placement map is per-run (D2/D3) | one `targets` map assumes one source layout; monorepos unmodelled | ADR-020 §Negative — out of scope, schema must not foreclose it |
| Coverage test generalized (D8) | the framework's clearest statement of *"where does this live?"* changes shape | WP-R8's own doctrine comment must be updated with it |

## 5. Priority against the rest of the open work

This stream is **smaller and less urgent** than the planning-effort work ([ADR-015](../decisions/ADR-015-planning-effort.md) / `WP-E*`), which addresses a measured 23-action / 29.6 M-token plan. ADR-020 has no measured cost attached; it fixes a correctness defect on the framework's least-governed surface — where the product actually lands — that will get more expensive, not more painful, with time.

**Order: WP-D7 → WP-D1 → WP-D2 → WP-D4 + WP-D9 → WP-D5 → WP-D6 → WP-D3 → WP-D8.** WP-D7 is independent and closes an ADR-017 false negative that fires the moment the admission screen runs over the emitters. **WP-D3 is the largest single item across both ADR plans and the least urgent** — sequence it last unless brownfield emission is imminent.

## 6. Open items

1. **`fixed:` is a growing table** (ADR-020 §Negative). No owner, no update trigger. It will lag real tooling ecosystems.
2. **Monorepo placement is out of scope** and the schema must be written so that a future per-package map is an extension rather than a breaking change. WP-D1 is where this is either preserved or foreclosed.

## Amendment history

| Date | Change |
| --- | --- |
| 2026-07-27 | **Split out of the combined attribution + placement plan.** That document opened by admitting the two streams *"share no mechanism and can ship independently, in either order, by different hands"*, and three consecutive revisions touched only the attribution half — so every placement reader was being walked through diffs that were not theirs. **No content in this stream changed at the split**; section numbering, the consequence table and the open-item list were narrowed to the `WP-D*` rows, and a stream-local order was made explicit. The attribution stream is now [`2026-07-27-route-attribution-execution-plan.md`](2026-07-27-route-attribution-execution-plan.md). |
| 2026-07-27 | Authored (as the placement half of the combined plan). Carries ADR-020's Adoption plan as `WP-D*`. |
