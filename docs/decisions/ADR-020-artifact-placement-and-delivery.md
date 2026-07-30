# ADR-020: Artifact placement — two destinations, and a resolved code placement map

- **Status:** Draft
- **Date:** 2026-07-27
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-010](ADR-010-operation-modes.md) D2 (placement map), D3 (governed target writes), D7 (`promotes_to:` + `spor:promote`) · [ADR-006](ADR-006-implementation-bridge.md) (Wave B — the skills that emit code) · [ADR-007](ADR-007-integration-layer.md) (the transport this ADR does not change) · [ADR-017](ADR-017-skill-admission-rule.md) D1 clause (i) (amended by D6) · [ADR-004](ADR-004-profiles.md) (tech profile — the source of greenfield layout)
- **Carried by:** [execution plan](../design/2026-07-27-artifact-placement-execution-plan.md) — `WP-D*`

## Context

[ADR-010](ADR-010-operation-modes.md) D2 established the placement map and D7 the mechanism that operates it: `promotes_to:` frontmatter declares where a skill's accepted artifact lives, [`promote-artifacts.ts`](../../specorigin/scripts/promote-artifacts.ts) copies it to `<artifacts-dir>/<scope>/<promotes_to>/` with zero content transformation, and `target-gate.ts` re-verifies every provenance sidecar in CI. For **specification artifacts this is complete and enforced.**

For **emitted code it does not exist.** `promotes_to:` coverage across the catalog:

| scope | declared | total | | scope | declared | total |
| --- | --- | --- | --- | --- | --- | --- |
| arch | 28 | 32 | | qa | 12 | 20 |
| ux | 21 | 25 | | sec | 7 | 14 |
| pm | 12 | 15 | | **dev** | **15** | **33** |
| re | 11 | 19 | | integration | 0 | 13 |

`dev` is the least-covered scope in the framework, and the eighteen skills without a declaration are almost exactly the code emitters — `emit-api`, `emit-business-logic`, `emit-data-access`, `emit-lib`, `emit-state`, `emit-ui`, `emit-view`, `emit-worker`, `scaffold-project` and the config emitters.

**That omission is deliberate, correct, and already written down.** [`tests/promotes-to-coverage.test.ts`](../../tests/promotes-to-coverage.test.ts) (WP-R8) requires every producing skill to either declare `promotes_to:` or appear in an exclusion list *with its reason*, and the code emitters are excluded on exactly the right grounds — *"the emitted code is downstream-derived and reaches the workspace through governed integration, never the docs tree."* [`paths.yaml`](../../specorigin/configs/paths.yaml) states the same invariant: *".specorigin/ and docs/specorigin/ never contain code; runs only stage it."*

**So the gap is not that nobody thought about it. The framework recorded, and enforces, the negative answer — *not the docs tree* — and never recorded the positive one: *then where?*** WP-R8's exclusion reason names governed integration as the route and stops there, because a `promotes_to:` coverage test is the wrong place to answer a question about the target tree. The answer has no home, so today it is a per-dispatch parameter: [`dev/emit-api`](../../specorigin/skills/dev/emit-api/SKILL.md) carries `parameters.target_dir (optional) — Default: derived from scaffold-project's resolved language conventions`, and every sibling emitter repeats the pattern.

The asymmetry, stated plainly:

| | specification artifacts | emitted code |
| --- | --- | --- |
| destination declared | `promotes_to:` frontmatter | **nowhere** |
| destination resolved by | a deterministic script | **the model, per dispatch** |
| destination verified by | `target-gate.ts` | **nothing** |

The framework applies contract-driven rigor to the artifact a human reads, and improvisation to the artifact that ships. Two failure modes follow directly: in **greenfield**, emit #7 of run #3 may disagree with emit #2 of run #1 and nothing detects it; in **brownfield**, a wrong inference does not merely diverge — **it collides with existing source**.

### The transport is not the gap

[ADR-010](ADR-010-operation-modes.md) D3 already settles *how* code reaches the target: everything outside the placement map goes exclusively through `integration/git` (branch → commit → PR) under the full [ADR-007](ADR-007-integration-layer.md) envelope. That mechanism is authored, governed and sufficient. **This ADR adds a destination, not a route.**

## Decision

**An artifact may have two destinations with different governance — a docs destination (`promotes_to:`, unchanged) and an operational destination (`integrates_to:`) — and the operational destination resolves from a placement map recorded once per run, derived from the tech profile in greenfield and from the project map in brownfield, never inferred per dispatch.**

### D1 — Two destinations, two fields, two governance regimes

```yaml
# dev/emit-ci-config
promotes_to:   ci                     # accepted human-facing form → docs/specorigin/dev/ci/
integrates_to: fixed:ci               # operational form → the target tree, via integration/git only
```

Most skills declare exactly one. `arch/component-design` has only a docs destination; `dev/emit-api` has only an operational one. A minority legitimately have both — the CI config, the harness config and the agent definitions are simultaneously a decision to be reviewed and a file that must execute.

The two are not one field with two meanings, because they are not one governance regime:

| | `promotes_to:` | `integrates_to:` |
| --- | --- | --- |
| act | promotion — the JUDGE decision | integration — an ADR-007 write |
| mechanism | consent-gated copy, **zero transformation** | branch → commit → PR, dry-run first |
| audit | provenance sidecar + promotion log | per-write manifest + append-only ledger |
| retry | n/a | `max_attempts: 1` — no silent retry |

A single field spanning both would have to select its governance from the *shape of its value*, which is precisely the condition under which code eventually gets written into `docs/specorigin/`.

### D2 — Four artifact classes; only one was undefined

| Class | Example | Destination | Status before this ADR |
| --- | --- | --- | --- |
| **A — spec artifacts** | `re/requirements`, `arch/component-design` | `docs/specorigin/<scope>/<promotes_to>/` | ✅ defined and enforced |
| **B1 — dev/qa spec artifacts** | `dev/coding-standard`, `qa/test-plan`, `dev/decompose-tasks` | identical to A | ✅ already works — same rule, no exception |
| **B2 — emitted code and tests** | `dev/emit-*`, `qa/emit-tests` | target source tree, via `integration/git` | ❌ **transport defined, destination undefined** |
| **B3 — operational config** | `.github/workflows/`, `.claude/agents/`, `tsconfig.json` | target tree at **tool-dictated fixed paths** | ⚠️ conflated with A |

**B1 needs no mechanism.** The intuition that dev/qa are "different" is about their *code*, not their *documents*; a test plan is a specification and follows the specification rule. Naming this explicitly prevents a well-meaning future exception for the `dev/` and `qa/` scopes.

**B3 is the conflation worth fixing.** `dev/emit-ci-config` currently declares `promotes_to: ci`, so its output promotes to `docs/specorigin/dev/ci/` — where it is *documentation of* a CI config, not a CI config. `emit-harness-config` (`harness`), `emit-agent-definition` (`agents`), `emit-skill` (`skills`) and `emit-prompt` (`prompts`) share the shape. Under D1 these keep `promotes_to:` **and** gain `integrates_to:`; the reviewable form and the executable form stop competing for one field.

### D3 — Greenfield declares, brownfield discovers, both record the same map

The two origins differ in where layout knowledge comes from and in nothing else:

- **Greenfield** — layout is *decided* from the resolved tech profile ([ADR-004](ADR-004-profiles.md)). `dev/scaffold-project` already materializes it (`src/<component>/`, `tests/`, `pyproject.toml`, `src/main/java/<package>/`…) and emits `manifest.json`.
- **Brownfield** — layout is *discovered*, never invented. [`arch/project-map`](../../specorigin/skills/arch/project-map/SKILL.md) already records *"directory roles, entry points, module boundaries, build/test surfaces"* — the map exists; nothing reads it for placement.

So the placement map is a **deterministic projection of an artifact that already exists**, in both origins:

```yaml
schema_version: "1"
origin: greenfield                      # | brownfield
derived_from: dev/scaffold-project/manifest.json   # | arch/project-map/project-map.json
language: typescript
targets:                                # keys are the dev/decompose-tasks target_type enum
  api:            src/api/<component>/
  view:           src/views/<component>/
  ui:             src/components/<component>/
  business-logic: src/domain/<component>/
  data-access:    src/infra/<component>/
  worker:         src/workers/<component>/
  state:          src/state/<component>/
  lib:            src/lib/<component>/
  test:           tests/<component>/
fixed:                                  # B3 — tool-dictated, not language-derived
  ci:      .github/workflows/
  harness: .claude/
  agents:  .claude/agents/
  skills:  .claude/skills/
```

`targets:` keys are exactly the `target_type` enum `dev/decompose-tasks` already assigns (`api | view | ui | business-logic | data-access | worker | state | lib | infra | docs | test`). **No new vocabulary is introduced** — the map is the missing right-hand side of a routing table the framework already maintains on the left.

### D4 — Resolved once at bootstrap by a script, never by a skill

`scripts/resolve-placement-map.ts` writes `<run-dir>/_context/placement-map.json` during the project-data bootstrap, immediately after [`resolve-project-profiles.ts`](../../specorigin/scripts/resolve-project-profiles.ts) — the same step, the same context dir, the same threading of a fixed input into every downstream dispatch.

This shape is chosen for three reasons:

- **No new skill.** [ADR-010](ADR-010-operation-modes.md) D7 rejected a per-scope promotion skill as *"a 7× per-scope copy"* of the granularity defect; per-scope placement skills would be the same error, and [ADR-017](ADR-017-skill-admission-rule.md) D1 clause (ii) would reject them anyway — identical procedure, different table.
- **Zero prompt cost.** Deterministic resolution is runtime state, not prompt content — the ADR-005 Tier-1 budget is untouched.
- **Consistency is structural, not behavioural.** Resolved once per run and read by every emitter, the map cannot disagree with itself across dispatches. No instruction to "be consistent" can achieve that; a shared lookup does.

### D5 — `target_dir` becomes a lookup, not a decision

In every `dev/emit-*` and `qa/emit-tests` skill, `parameters.target_dir` stops defaulting to *"derived from scaffold-project's resolved language conventions"* (a model inference) and defaults to `placement-map.targets[<task.target_type>]` (a table read). An explicit `target_dir` remains legal **only as an approved plan parameter** — bound into the plan hash and therefore into the approval — which is the same distinction [`standalone-substitution.md`](../../specorigin/templates/standalone-substitution.md) already draws: *"The rule is about who decided, not about which mode you are in."*

An unresolvable `target_type` is a **hard error**, not a fallback to inference. A placement map that silently guesses when it does not know reproduces, in the delivery layer, exactly the vacuous-pass failure [ADR-014](ADR-014-dependency-modes-and-coverage.md) exists to eliminate.

### D6 — ADR-017 clause (i) gains a third disjunct

[ADR-017](ADR-017-skill-admission-rule.md) D1 admitted a `kind: capability` skill iff it had *"a `produces:` entry that another skill `consumes:`, **or** a distinct `promotes_to:`"*. Checked against the catalog: **nothing consumes `dev/emit-*/brief.md`**, and those skills have no `promotes_to:`. So the skills that emit **the actual product** failed a clause ADR-017 says exists only *"to exclude skills that produce nothing anyone reads."*

`integrates_to:` is the reader those artifacts have, and clause (i) now names it — [ADR-017 amended 2026-07-30](ADR-017-skill-admission-rule.md), where the problem also turned out to be **much larger than this ADR's emitters**: 62 skills failed the original wording, including every planner and every governance check. Clause (ii), the discriminator, is untouched.

**Correction to this section as first written.** It said the admission *screen* would "flag" the emitters. It would not: D4's screen tests clause (ii)'s frontmatter shadow and never examines clause (i), which is a human criterion applied at proposal and at ADR-017's adoption gate. Nothing fires automatically. The defect was doctrinal — a rule that rejects legitimate skills when read as written — which is worse rather than better, since prose defects have no CI to catch them.

### D7 — What CI verifies

Extending `target-gate.ts`, which already re-verifies promotion integrity:

1. Every `integrates_to:` resolves against `PlacementMap.schema.yaml` — a `fixed:` key that exists, or a `targets:` key in the `target_type` enum.
2. No file with an `integrates_to:` destination appears under `<artifacts-dir>/` — the code-in-docs invariant, currently prose in `paths.yaml`, becomes a check.
3. Every run emitting code has a `placement-map.json` in `_context/`, with `derived_from` naming an artifact present in that run or a prior accepted one.
4. Every emitted file's path matches its skill's declared `integrates_to:` — the delivery-layer counterpart of the [`audit-read-set.ts`](../../specorigin/scripts/audit-read-set.ts) path-discipline audit, and the first mechanism that makes a mis-placed emission detectable at all.

## Implementation notes

- `PlacementMap.schema.yaml` under `specorigin/schemas/`, per CONTRIBUTING §*Schemas first*.
- `integrates_to:` in `SkillFrontmatter.schema.yaml` as a pattern-constrained string alongside `promotes_to:`; optional, so the catalog migrates lazily and absence keeps today's meaning — the same backward-compatibility posture ADR-014 D1 takes for `consumes:`.
- `placement-map.json` joins `<run-dir>/_context/**`, already inside the allowed-read-set, so no `consumes_extra:` churn across ~20 emitter skills.
- The map is **per-run, derived**, not a promoted artifact: it is a projection of the manifest or project map, and promoting a derivation would create a second place for layout truth to live. Its provenance is `derived_from`.
- `dev/scaffold-project`'s own default (`<run-dir>/dev/scaffold-project/project/`) is unchanged — staging in the run dir is correct; landing it in the target is an `integration/git` action, per ADR-010 D3.
- **WP-R8's exclusion list narrows rather than grows.** [`tests/promotes-to-coverage.test.ts`](../../tests/promotes-to-coverage.test.ts) excludes `/emit-/` and `dev/scaffold-project` because they have no docs destination; once those skills declare `integrates_to:`, the test's question becomes *"declares a destination — either kind — or is a recorded intermediate"*, and the two broadest exclusions retire. That test's own guard-the-guard assertion (`declared > excluded`) improves as a result, which is the correct direction for a check whose stated failure mode is *"the exclusion list has become the default."*

## Alternatives considered

**A. Extend `promotes_to:` to accept target-tree paths.** One field, no new vocabulary — and rejected on D1: the field would have to infer its governance regime from the shape of its value, and the failure mode is code written into `docs/specorigin/` under a consent-gated copy that performs none of ADR-007's checks.

**B. Keep `target_dir` a per-dispatch parameter and document conventions in the tech profile.** This is the status quo with better docs. Rejected: profile conventions are prose a model interprets afresh each dispatch, which is the mechanism that produces cross-run drift in greenfield and source collisions in brownfield. The framework's own doctrine — contract-driven, schema-first — answers this.

**C. Per-scope placement skills.** Rejected on D4: the granularity defect ADR-010 D7 named, and an ADR-017 clause (ii) violation on arrival.

**D. Stop at briefs; emitted code is not a framework deliverable.** Would dissolve B2 entirely. Rejected: [ADR-006](ADR-006-implementation-bridge.md) Wave B exists to emit code and is a gating commitment for that ADR — and it leaves B3 unaddressed, since a CI config must land at `.github/workflows/` regardless of what one believes about code emission.

**E. Infer placement from the target repo at emit time, per file.** Rejected: N inferences where one resolution suffices, no record of what was inferred, and nothing to validate against in D7. It is B with extra steps.

## Consequences

### Positive

- The framework's least-governed surface — where the product actually lands — acquires the same declare-resolve-verify discipline as its most-governed one.
- Greenfield placement becomes reproducible across runs; brownfield placement becomes derived from observed structure rather than guessed, removing a class of collision with existing source.
- B3's docs/executable conflation resolves without either form losing its governance.
- A mis-placed emission becomes **detectable** (D7.4). It currently is not.
- ADR-017's admission screen stops carrying a false negative against the code emitters.
- No new skills, no new vocabulary, no prompt-budget cost.

### Negative / risks

- **~20 emitter skills gain frontmatter and lose a default.** Mechanical but broad; the lazy-migration posture keeps it incremental, and D7.1 fails closed on anything half-migrated.
- **The brownfield projection is the hard part and is not deterministic in the way the greenfield one is.** `project-map.json` records directory *roles*; mapping roles to `target_type` keys involves judgement, and a repo with no clean role structure will produce a partial map. D5's hard error is the correct behaviour there — but it will surface as a blocked run, and that will be experienced as a regression by an operator whose previous experience was a confident guess.
- **`fixed:` is a growing table.** Every new tooling convention adds a row, and the map will lag real ecosystems.
- **Two destination fields invite "which one?" on every new skill.** D2's class table is the answer, and it must be reachable from the skill-authoring guide or it will be re-derived badly.
- **Monorepos are not modelled.** One `targets:` map assumes one source layout; a workspace with several packages needs a per-package map. Out of scope here, and the schema must not foreclose it.

## Adoption plan

1. `PlacementMap.schema.yaml`; `integrates_to:` added to `SkillFrontmatter.schema.yaml`.
2. `scripts/resolve-placement-map.ts`, wired into the bootstrap beside `resolve-project-profiles.ts`; both origins.
3. `integrates_to:` declared across `dev/emit-*`, `qa/emit-tests`, and the five B3 skills that keep `promotes_to:` alongside it.
4. `target_dir` defaults changed from inference to lookup in every emitter (D5), with the hard-error path.
5. `target-gate.ts` extended with the four D7 checks; the code-in-docs invariant promoted from prose to check.
6. ADR-017 D1 clause (i) amended with the third disjunct (D6); `build-manifest.ts` admission screen updated in step.
7. `tests/promotes-to-coverage.test.ts` generalized to *"declares a destination of either kind, or is a recorded intermediate"*; the `/emit-/` and `dev/scaffold-project` exclusions retired.
8. Skill-authoring guidance in `docs/methodology/` carrying the D2 class table.

**○ Promote ADR-020 to Accepted** when the placement contract is complete — `PlacementMap.schema.yaml`, the `integrates_to:` field, the bootstrap resolver for both origins, the lookup-not-inference default, the four `target-gate.ts` checks, and the ADR-017 clause amendment all authored and composing with ADR-010 D2/D3/D7 and ADR-007 — **and** the live-system check has fired: **one greenfield emission and one brownfield emission both land at map-declared paths through `integration/git`**, with D7.4 passing over each.

*(Gate type: design-completeness, per [PROMOTION.md](PROMOTION.md). This ADR authors a contract — a placement schema, a frontmatter field and a validation set — for composition across the bridge and integration layers. The live-system check is named above and is deliberately stronger than the gate requires, since a placement rule that has never placed anything is untested prose.)*

## References

- [`paths.yaml`](../../specorigin/configs/paths.yaml) — the token map and the code-in-docs invariant this ADR promotes to a check
- [`tests/promotes-to-coverage.test.ts`](../../tests/promotes-to-coverage.test.ts) (WP-R8) — where the negative answer was recorded, and why the positive one had no home
- [`promote-artifacts.ts`](../../specorigin/scripts/promote-artifacts.ts) — the docs-side mechanism `integrates_to:` is modelled on
- [`dev/decompose-tasks`](../../specorigin/skills/dev/decompose-tasks/SKILL.md) — the `target_type` enum the map is keyed by
- [`arch/project-map`](../../specorigin/skills/arch/project-map/SKILL.md) — the brownfield source of layout truth
- [ADR-010](ADR-010-operation-modes.md) D3 — the transport this ADR deliberately does not touch

## Amendment history

| Date | Change |
| --- | --- |
| 2026-07-27 | Authored. |
