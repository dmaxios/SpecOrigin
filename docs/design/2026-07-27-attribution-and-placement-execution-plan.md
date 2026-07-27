# Route attribution + artifact placement — execution plan

- **Date:** 2026-07-27
- **Status:** Open
- **Type:** execution plan (dependency-ordered work packages)
- **Binds:** [ADR-019](../decisions/ADR-019-route-attribution.md) (route attribution, Draft) · [ADR-020](../decisions/ADR-020-artifact-placement-and-delivery.md) (artifact placement, Draft) — both carry Adoption plans and neither has work items anywhere
- **Related:** [ADR-010](../decisions/ADR-010-operation-modes.md) D2/D3/D7 (placement + transport) · [ADR-017](../decisions/ADR-017-skill-admission-rule.md) (amended by WP-D7) · [tier-1 plan](2026-07-27-tier-1-remediation-execution-plan.md) (closed; supplies the corrected budget figure WP-A6 needs) · [findings remediation](2026-07-26-findings-remediation-plan.md) (WP-R8 — generalized by WP-D8)
- **Prefix:** `WP-A*` (attribution, ADR-019) and `WP-D*` (delivery/placement, ADR-020), to avoid collision with `WP-E*`, `WP-P*`, `WP-R*`, `WP-T*`

The two streams share no mechanism and can ship independently, in either order, by different hands. They are one document only because they were authored together.

Each work package is independently shippable, lands on `develop` via its own branch, full `npm run ci` green, bootstrap lock recomputed where canonical files change.

## 1. State at HEAD (verified 2026-07-27, after the tier-1 remediation closed)

**Attribution — nothing exists.** No route class, no routing record, no banner. The only turn-level artifact is `run.lock.json`, which by construction covers exactly the turns that are not in question.

**Placement — the docs half is complete, the target-tree half is empty.**

```text
promotes_to coverage      105 declared / 65 excluded-with-reason  (tests/promotes-to-coverage.test.ts)
emit + scaffold skills    29 across 5 scopes (arch 2, dev 20, qa 5, sec 1, ux 1)
  of which declare promotes_to      7
  of which declare nothing         22
integrates_to equivalent            does not exist
placement map                       does not exist
```

**Tier-1 prefix — 63,842 B of 90,112 B (70.8 %), headroom 26,270 B.** `orchestrator.md` is 29,265 B, now 45.8 % of the prefix.

## 2. Why this work, and what it is *not*

### 2.1 Attribution is small, and its value is not the banner

The visible half — a route banner — is four lines and an afternoon. The half that matters is the routing ledger, because a banner is a claim by the component whose control is in question and the ledger is not. If only one half ships, ship the ledger.

The honest scope: **ADR-019 makes positive attribution reliable and complete accounting merely better.** The case where the orchestrator was never loaded stays invisible until a harness hook exists. A plan that lets that read as "solved" reproduces the ADR's own stated principal risk.

### 2.2 Placement is the larger stream, and one package inside it carries all the risk

WP-D1/D2/D4/D5/D6 are mechanical: a schema, a resolver over an artifact that already exists, frontmatter across 29 files, a default changed from inference to lookup, four CI checks.

**WP-D3 — the brownfield arm — is none of those.** `project-map.json` records directory *roles*; mapping roles onto `target_type` keys is judgement, and a repository with no clean role structure yields a partial map. ADR-020 D5 makes that a hard error, which is right and will be experienced as a regression against today's confident guess. This is the one package whose cost is not knowable from the ADR.

Everything else can ship without it: until D3 lands, brownfield runs have no placement map and emitters keep current behaviour. That two-mode state is temporary and must be stated in the skill bodies, not left to be discovered.

### 2.3 ADR-019 D6's cost argument is built on a superseded number

D6 cites `orchestrator.md` at *"29,173 B inside a Tier-1 prefix at 93.7 % of budget with ~8 KB headroom on 2026-07-26"*, attributed to ADR-016. That was accurate when ADR-016 was written and was superseded the next day: the [tier-1 remediation](2026-07-27-tier-1-remediation-execution-plan.md) closed with Tier 1 at **70.8 % of a budget re-tuned to 90,112 B, headroom 26,270 B**.

The conclusion survives — one banner per turn rather than per action is right because per-action attribution *duplicates information already in PLAN & APPROVE*, not because four lines are unaffordable. But the ADR currently argues it on scarcity that no longer obtains, and an argument that reads as urgent-on-cost invites the wrong trade later. WP-A6 fixes the premise and keeps the conclusion.

## 3. Work packages — attribution (ADR-019)

### WP-A6 — Correct ADR-019 D6's budget premise *(trivial) — ✅ landed with this plan*

Amend D6 to cite the post-remediation figure and restate the one-banner-per-turn rule on information-duplication grounds, with cost as the secondary reason. Amendment-history entry.

- **Gate:** review only; no CI surface.
- **Depends on:** nothing.
- **Why first:** same reasoning as [WP-T8](2026-07-27-tier-1-remediation-execution-plan.md) — the cheapest item in the plan, and the only one that stops a wrong premise propagating into later trades. Shipped in this document's own PR rather than queued, since leaving a superseded premise in a merged ADR costs more than the fix.

### WP-A1 — `RoutingRecord` schema + append-only ledger *(small; the durable half)*

1. `specorigin/schemas/RoutingRecord.schema.yaml` — required `ts`, `route`; `route: governed` additionally requires `run_id`; `route: native` requires `reason`.
2. `specorigin/scripts/append-routing-ledger.ts` — schema-validate, then append with `O_APPEND`, modelled on [`append-integration-ledger.ts`](../../specorigin/scripts/append-integration-ledger.ts) minus the hash chain (ADR-019 §Implementation-notes: a session-scoped local file cannot make the tamper-evidence promise a chain implies).
3. Writes to `<audit-dir>/routing.jsonl` — session-scoped, **not** under `<run-dir>`.

- **Deliverables:** schema + script + a test asserting both required-field branches reject.
- **Gate:** `npm run ci` green; `validate:schemas` covers the new schema.
- **Depends on:** nothing.
- **Zero prompt surface.** This package costs nothing in Tier 1.

### WP-A2 — Route derivation + the banner rule *(small; the only Tier-1 cost in this plan)*

1. `specorigin/templates/route-attribution.md` — the five-class table, the one-banner-per-turn rule, and the banner↔ledger co-write constraint. Included from `orchestrator.md` (the `path-tokens.md` / `path-discipline.md` pattern).
2. Wire derivation at the four existing decision points: post-approval dispatch (`governed`), standalone invocation (`standalone`), the ADR-014 coverage verdict (`degraded`), the no-match fall-through (`native`). No model judgement — every class is derivable from state the conductor already holds.

- **Gate:** CI green; `validate:tier1-budget` recorded in the PR; a test asserting a banner naming a `run_id` is not emitted when that run-dir is absent.
- **Depends on:** WP-A1 (the banner and the ledger line are written together or neither is; there is nothing to co-write until A1 exists).
- **Effect:** ~4 lines of Tier-1 prefix against 26,270 B headroom.

### WP-A3 — `spor:show --routing` *(small)*

Render the session's route history from `routing.jsonl`. Read-and-render on an existing command; no new command surface.

- **Gate:** a session containing `governed`, `standalone` and `native` turns reconstructs from the ledger alone — **this is ADR-019's promotion gate**.
- **Depends on:** WP-A1.

### WP-A4 — The case-3 honesty note *(small; ships with WP-A2, not after)*

A doctrine note in `docs/methodology/` stating plainly what the *absence* of a `native` banner does and does not prove.

- **Depends on:** WP-A2.
- **Why it is not optional and why it cannot lag:** ADR-019 names over-trust of the banner as its principal risk. Shipping the banner without the caveat manufactures exactly the false confidence the ADR exists to remove, and the window between the two is when it forms.

### WP-A5 — Native-demand read surface *(small; last)*

`route: native` records carry `intent_summary` from WP-A1 onward. This package adds the read side — an aggregation over the ledger surfacing recurring unmatched intents as ADR-017 input.

- **Depends on:** WP-A1 (the data accrues from A1 regardless; only the reading is deferred).
- **Explicitly not in scope:** auto-proposing skills. ADR-019 D5 and ADR-019 §Alternatives-F both reject it — a mechanism that manufactures candidates from repetition generates the catalog bloat ADR-017 exists to stop.

## 4. Work packages — placement (ADR-020)

### WP-D7 — ADR-017 clause (i) third disjunct *(small; independent, ship early)*

Amend [ADR-017](../decisions/ADR-017-skill-admission-rule.md) D1 clause (i) to admit on a distinct consumed `produces:`, **or** a distinct `promotes_to:`, **or** a distinct `integrates_to:`; update the `build-manifest.ts` admission screen in step. Clause (ii) untouched.

- **Gate:** the admission screen no longer flags the 22 undeclared emitters; ADR-017's burn-down list is unchanged in every other respect.
- **Depends on:** nothing — the amendment is correct before `integrates_to:` exists, since it closes a false negative that fires the moment the screen runs over the emitters.

### WP-D1 — `PlacementMap` schema + `integrates_to:` field *(small; blocks D2–D6)*

1. `specorigin/schemas/PlacementMap.schema.yaml` — `origin`, `derived_from`, `language`, `targets` (keyed by the `dev/decompose-tasks` `target_type` enum), `fixed`.
2. `integrates_to:` added to `SkillFrontmatter.schema.yaml` alongside `promotes_to:`; optional, pattern-constrained, so absence keeps today's meaning and the catalog migrates lazily.

- **Gate:** `validate:schemas` green; frontmatter schema accepts both fields together and either alone.
- **Depends on:** nothing.

### WP-D2 — `resolve-placement-map.ts`, greenfield arm *(medium)*

Project `dev/scaffold-project/manifest.json` + the resolved tech profile into `<run-dir>/_context/placement-map.json`, wired into the bootstrap beside [`resolve-project-profiles.ts`](../../specorigin/scripts/resolve-project-profiles.ts).

- **Gate:** a greenfield run emits a schema-valid map whose `targets` cover every `target_type` the run's `tasks.json` assigns.
- **Depends on:** WP-D1.
- **Zero prompt surface** — deterministic resolution into `_context/`, already inside the allowed-read-set, so no `consumes_extra:` churn across 29 skills.

### WP-D4 — Declare `integrates_to:` across the emit surface *(medium; mechanical but broad)*

**29 skills across 5 scopes**, not the "dev/emit-\* plus qa/emit-tests" the ADR's adoption plan implies — `arch/emit-fitness-tests`, `sec/emit-policy-as-code` and `ux/emit-a11y-test-config` also emit into the target tree. Seven already carry `promotes_to:` and keep it: under ADR-020 D1 those are the genuine two-destination cases (a CI config is both a decision to review and a file that must execute).

- **Gate:** every `integrates_to:` resolves against `PlacementMap.schema.yaml` — a `fixed:` key that exists or a `targets:` key in the enum (D7.1 check, landed by WP-D6).
- **Depends on:** WP-D1.
- **Risk:** the D2-class assignment is a judgement call per skill and will be got wrong somewhere. **Mitigation:** the class table ships as skill-authoring guidance in the same PR (WP-D9), not after.

### WP-D5 — `target_dir` becomes a lookup *(small)*

In every emitter, default `parameters.target_dir` from `placement-map.targets[<task.target_type>]` rather than from *"scaffold-project's resolved language conventions"*. An explicit `target_dir` stays legal **only as an approved plan parameter** — bound into the plan hash, per the [`standalone-substitution.md`](../../specorigin/templates/standalone-substitution.md) rule that the question is who decided, not which mode you are in. An unresolvable `target_type` is a hard error.

- **Gate:** a dispatch with an unresolvable `target_type` fails loudly; no inference path remains.
- **Depends on:** WP-D2 + WP-D4.
- **Note:** until WP-D3, this applies to greenfield runs only. Brownfield keeps current behaviour and the skill bodies must say so.

### WP-D6 — `target-gate.ts` checks *(small–medium; the durable half)*

The four ADR-020 D7 checks, extending the existing promotion-integrity verification:

1. every `integrates_to:` resolves against the schema;
2. **no file with an `integrates_to:` destination appears under `<artifacts-dir>/`** — the code-in-docs invariant promoted from prose in `paths.yaml` to a check;
3. every code-emitting run carries a `placement-map.json` with a resolvable `derived_from`;
4. every emitted file's path matches its skill's declared `integrates_to:`.

- **Gate:** each check negative-tested — it must fail on a constructed violation, not merely pass on clean input. This is the [WP-T6](2026-07-27-tier-1-remediation-execution-plan.md) lesson and the direct answer to ADR-014's vacuous-gate finding.
- **Depends on:** WP-D1 + WP-D4.
- **Why it ranks high:** D4 declares destinations once; **D6 is what stops the next emitter drifting silently.** Check 4 is the first mechanism that makes a mis-placed emission detectable at all.

### WP-D3 — `resolve-placement-map.ts`, brownfield arm *(medium–large; the risk sits here)*

Project `arch/project-map/project-map.json` into the same schema. Directory roles → `target_type` keys.

- **Gate:** ADR-020's promotion gate needs this — *one greenfield **and one brownfield** emission landing at map-declared paths* — so the ADR cannot promote without it.
- **Depends on:** WP-D2 (same script, second arm).
- **Risk:** partial maps on repositories with no clean role structure, surfacing as blocked runs. **Not mitigated by this plan.** ADR-020 §Consequences states it; the decision to accept a blocked run over a confident guess is the ADR's, and this package is where it becomes real.
- **Sequencing:** last of the placement stream unless brownfield emission is imminent. Everything else is useful without it.

### WP-D8 — Generalize the WP-R8 coverage test *(small; last)*

[`tests/promotes-to-coverage.test.ts`](../../tests/promotes-to-coverage.test.ts) asks *"declares `promotes_to:` or is a recorded intermediate"*. Generalize to *"declares a destination of either kind, or is a recorded intermediate"*, and retire the `/emit-/` and `dev/scaffold-project` exclusions.

- **Effect:** exclusions 65 → ~43; the test's own guard-the-guard assertion (`declared > excluded`, currently 105 vs 65) improves — the right direction for a check whose stated failure mode is *"the exclusion list has become the default."*
- **Depends on:** WP-D4 (retiring an exclusion before its skills declare would fail the suite).

### WP-D9 — Skill-authoring guidance *(small; ships inside WP-D4)*

The ADR-020 D2 class table in `docs/methodology/`, so "which destination field?" is answered once rather than re-derived per skill.

- **Depends on:** WP-D1. **Ships in the WP-D4 PR**, not after it — see D4's risk.

## 5. Consequence inventory

| Change | Consequence | Where stated |
| --- | --- | --- |
| Banner ships (A2) | operators will read banner-absence as governance-presence | ADR-019 §Negative — **the principal risk**; WP-A4 is the only counterweight |
| Ledger ships (A1) | a per-session file accrues indefinitely; no rotation designed | **not in the ADR** — see §7 |
| `integrates_to:` lands (D4) | two destination fields; "which one?" on every new skill | ADR-020 §Negative; WP-D9 |
| `target_dir` hard error (D5) | brownfield runs block where they previously guessed | ADR-020 §Negative — **the accepted regression** |
| Placement map is per-run (D2/D3) | one `targets` map assumes one source layout; monorepos unmodelled | ADR-020 §Negative — out of scope, schema must not foreclose it |
| Coverage test generalized (D8) | the framework's clearest statement of *"where does this live?"* changes shape | WP-R8's own doctrine comment must be updated with it |

## 6. Priority against the rest of the open work

Both streams are **smaller and less urgent** than the planning-effort work ([ADR-015](../decisions/ADR-015-planning-effort.md) / `WP-E*`), which addresses a measured 23-action / 29.6 M-token plan. Neither of these ADRs has a measured cost attached; both fix correctness and legibility defects that will get more expensive, not more painful, with time.

Within that: **WP-A1 + WP-A2 + WP-A4 is the highest value-per-hour in this document.** It is roughly a day, has no dependencies outside itself, and closes a defect an operator meets on every turn. WP-D3 is the largest single item and the least urgent.

## 7. Open items

1. **Ledger rotation is undesigned.** `routing.jsonl` grows per turn with no rotation, size cap, or retention rule. The integration ledger has the same property, but it accrues per *external write*; this accrues per *turn*, which is orders of magnitude more. Not addressed in ADR-019 — decide before WP-A1 lands, since the file format is the thing that gets locked in.
2. **`fixed:` is a growing table** (ADR-020 §Negative). No owner, no update trigger. It will lag real tooling ecosystems.
3. **Monorepo placement is out of scope** and the schema must be written so that a future per-package map is an extension rather than a breaking change. WP-D1 is where this is either preserved or foreclosed.
4. **Does `run.lock.json` reference the routing record?** ADR-019 says records citing a `run_id` inherit that run's chain, which is a claim about direction — the lock does not point at the ledger. If an auditor should be able to go lock → routing, that is an unstated requirement.

## Amendment history

| Date | Change |
| --- | --- |
| 2026-07-27 | Authored. Carries the adoption plans of ADR-019 and ADR-020 as `WP-A*` / `WP-D*`. |
