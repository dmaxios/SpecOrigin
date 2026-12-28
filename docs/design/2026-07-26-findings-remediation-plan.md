# Findings remediation — execution plan

> **Status 2026-07-30 — 4 done, 3 partial, 1 deferred.** Verified against the live tree rather than the plan's own prose: `execSync` is gone from `specorigin/scripts/` and `test:no-shell-interpolation` pins it; the artifact-gate config, runner and test all exist; `promotes_to:` coverage is 105 declared.
>
> **The theme's own thesis still holds for the three partials.** R3's 11 undetectable block-severity fitness functions, R6's contradictions and R7's ungated ADRs are each *a rule stated in prose that no mechanism checks* — the shape this plan exists to close. They are partial because the mechanism landed and the backlog it revealed did not.

> **Status legend** — ✅ DONE · ◐ PARTIAL · ⏸ DEFERRED (blocker named) · ⛔ OBSOLETE · ⬜ OPEN

- **Date:** 2026-07-26
- **Type:** execution plan (dependency-ordered work packages)
- **Source:** run `20260725-200734-specorigin-agent-context-views` — SpecOrigin's promptware skills analysing SpecOrigin. 23 actions, all complete, governance verdict FAIL.
- **Related:** [ADR-013](../decisions/ADR-013-delegation-depth-cap.md) (raised by HF-001 from this run) · issue #1 (brokering) · issue #2 (run-lock enforcement) · [promptware execution plan](2026-07-25-promptware-execution-plan.md) §Follow-on (the inventory this replaces)

## The theme

The run's own summary named it, and it survives scrutiny:

> **SpecOrigin characterises far more than it enforces, and its gates pass vacuously.**

This is not a list of unrelated defects. Every item below is one shape: **a rule stated in prose that no mechanism checks.** Four instances were closed in the two days after the run — and each was found by accident, not by a gate:

| Closed | What it was |
| --- | --- |
| PR #28 | Tier-2 cache boundaries silently empty since the ADR-011 migration — a stale path behind an `existsSync` guard |
| PR #32 | The security-gate rule table outside the tamper-evidence envelope — a non-recursive glob |
| PR #34 | README advertising a run-lock hash chain with 0 instances across 9 runs |
| PR #35 | Skill discovery depth-coded in five places, plugin-pack completeness unasserted |

Three of those four passed **by collecting less**. Nothing was asserting completeness, so producing nothing looked exactly like producing everything.

That is the organising principle for this plan: **each work package must convert an instruction into a mechanism, or state explicitly why it cannot** — using the structural-vs-mitigating vocabulary `sec/agentic-threat-model` established and [ADR-013](../decisions/ADR-013-delegation-depth-cap.md) D4 already applies to itself.

## Triage method, and two cautions

Findings are rated by **(security value × enforceability)**, not by count. Two cautions carried over from the promptware plan's §Follow-on, both load-bearing:

1. **The run's counts are inventories, not backlogs.** 46 agentic threats and 69 STRIDE threats include entries recorded as *not-a-threat, deliberately* — ATM-0001 documents the single-trust-zone assumption precisely so a reader can tell it was considered. Reading a count as a defect count inflates this work by a large factor.
2. **Some findings are decisions, not fixes.** HF-001 was one, and it produced an ADR rather than a patch. Items marked **decision** below must be answered before they can be scheduled.

## Work packages

### WP-R1 — `execSync` → `execFileSync` *(small; highest value per hour)*  ·  ✅ **DONE**

Five interpolation sites. The run rated converting them *"the highest-value single remediation"*, closing 4 of the 10 top risks. Verified, and the picture is sharper than recorded: **three of the five interpolate MCP tool arguments** (`a.start_dir`, `a.run_dir`, `a.target_dir`) directly into a shell string, and MCP arguments are attacker-influenceable in a way the other two are not.

| Site | Interpolates |
| --- | --- |
| `mcp-server.ts` ×3 | MCP tool arguments |
| `target-gate.ts` | a constructed run path |
| `append-integration-ledger.ts` | `mkdir -p ${dir}` — replace with `mkdirSync(dir, {recursive:true})`, no shell at all |

- **Gate:** no `execSync` with an interpolated argument remains in `specorigin/scripts/`; a doctrine test pins that (a grep-based assertion is adequate and honest here — the property is syntactic).
- **Depends on:** nothing. **Do this first.**

### WP-R2 — Make the per-artifact security gate non-vacuous *(medium; the thesis's sharpest instance)*  ·  ✅ **DONE**

The run executed `per-artifact-security-gate.ts` against its own artifacts. It printed `✓ SG-NO-INLINE-SECRETS (block) — 1 gate(s) applied, 1 pass, 0 block`, exit 0, **without examining a single claim**. Absence of checking rendered as positive evidence of checking.

The sharpest detail: the gate *did* fire once — it blocked `sec/agentic-threat-model`'s first emission for quoting the gate's own token prefixes while describing it. Rewording produced a pass. That was its complete observable behaviour over a security artifact.

- **Deliverables:** the gate distinguishes *"no applicable rule"* from *"rule applied and passed"*, and says which; a run where zero rules matched reports that as a coverage gap, not a pass. Extend `artifact-gates.yaml` coverage to the artifact classes that currently match nothing.
- **Gate:** a fixture artifact that should fail actually fails; a fixture with no applicable rule reports `not-covered`, not `pass`. **✓ Landed 2026-07-26.**

**What landed, and what it revealed.** The runner now separates catch-all gates (`applies_to: "**/…"`, which match every artifact and therefore say nothing about any artifact's class) from class-specific ones, and reports `NOT COVERED` when only catch-alls matched. `--require-coverage` turns that into a failure; it is opt-in because switching it on today would fail nearly every artifact in the repo, and a gate that always fails teaches people to pass `--no-verify`.

**Second half landed 2026-07-26, and it found a third vacuity.** Authoring the rules revealed that the two pre-existing class-specific gates **never fired**. Their `applies_to` was written run-relative (`arch/interface-contract/interfaces.json`) while the runner matches repo-relative paths (`.specorigin/state/runs/<id>/arch/…`). `SG-INTERFACE-AUTH-DECLARED` is `severity: block` and has been unreachable since it was authored — so the coverage gap was not merely missing rules, it was that the rules which existed could not match anything.

Four class-specific rules added, each asserting a property the **producing skill already mandates in its Definition of Done** — requirement provenance, agentic-threat blast radius + control classification, declared tool grants + monotonicity verdict, and eval thresholds carrying their sample size. That grounding is what makes a violation a real defect rather than a shape mismatch between gate and skill. All patterns corrected to `**/` form; all seven now fire on real artifacts.

The durable guard is a **reachability test**: every class-specific pattern must match a realistic run path. Verified by hand that reverting one pattern to its original form fails the test by name. A rule that can never match is not a rule, and nothing was checking.

Original state, for the record: **the rule table had 4 gates, and only 2 were class-specific** (`arch/interface-contract/interfaces.json`, `arch/data-architecture/data-model.json`, plus an integration-manifest warn). Every other artifact class in a 170-skill catalog — threat models, topologies, eval designs, requirements sets — matches nothing but the secret scan. That is the coverage to author, and it can now be enumerated by running the gate rather than by reading the table.

- **Depends on:** nothing.

### WP-R3 — The 11 undetectable block-severity fitness functions *(medium; decision inside)*  ·  ◐ **PARTIAL** — validator landed; 11 violations remain per-function decisions

31 of 93 fitness functions have no measurement method; **11 of those are `severity: block`**. The architecture declares 11 conditions that should stop a run and can detect none of them.

- **Decision required:** for each of the 11 — implement the measurement, downgrade the severity honestly, or delete the function. All three are legitimate; leaving `block` with no detector is not.
- **Gate:** no `severity: block` fitness function lacks a measurement method; a validator enforces it. **◐ Partially landed 2026-07-26** — the constraint and the validator exist; the 11 existing violations remain a per-function decision.

**What landed.** `FitnessSpecs.schema.yaml` encodes the rule structurally — `severity: block` requires `method_status ∈ {wired, pending}` — and `validate-artifact.ts` applies it. Run against the framework's own fitness spec, it fails on exactly the 11 functions the analysis found. The rule is no longer a sentence in a skill body.

`pending` is permitted at block severity on purpose: the instrument exists and wiring it is tracked work, which is a different situation from having no method at all. Omitting `method_status` is **not** permitted — absence must not become the escape hatch, which is the mistake WP-R2 fixed one layer down.

**Scope-artifact schemas, second increment (2026-07-26).** Three more authored, each encoding a hard fail its skill already mandates rather than merely describing shape — `RequirementsSet` (every requirement cites a `source_ref.path`), `ContextArchitecture` (every surface declares an eviction policy), `EvalDesign` (a threshold *value* carries the sample it was set against). Scope-artifact coverage 1 → 4. Also closes the catalog's one dangling schema reference: `re/extract-requirements` had pointed at `schemas/re/RequirementsSet.schema.yaml` since v1 as a "Phase 1+ deliverable".

**The EvalDesign constraint had to be corrected by the artifact.** Its first draft demanded `corpus.n` whenever a threshold was present, which failed the real eval design on every bucket-B metric — those carry `threshold: {value: null, status: PENDING}`, the artifact deliberately declining to write a number it cannot justify. That is the behaviour the rule exists to produce. Requiring `n` there would have punished the honest shape and rewarded inventing a figure. The constraint now scopes to a non-null `threshold.value`, and the test pins the PENDING case explicitly so a future tightening cannot quietly re-break it.

**The larger finding this exposed.** Twelve schemas existed before these and **every one validates framework machinery** — planner output, run lock, telemetry, ledger entries, config, profiles, skill frontmatter. **None validated an artifact the framework exists to produce, and nothing validated run artifacts at all.** So the assurance sat on the inputs and stopped at the outputs. `FitnessSpecs` is the first scope-artifact schema and `validate-artifact.ts` is the first step that applies one; the remaining scope artifacts — requirements sets, component sets, threat models, eval designs, acceptance criteria — still have neither.

**Not wired into `npm run ci`, and why.** There is nothing committed to validate: run artifacts are gitignored, and the one committed fitness spec (`tests/fixtures/expected/`) is measurement ground truth for `--compare-ground-truth`, frozen at a contract that predates `method_status`. Validating it would fail on legacy shape rather than on a defect; editing it would move the baseline the cost claim is measured against. The constraint is therefore proven on synthetic fixtures and applied on demand — the same opt-in shape as WP-R2's `--require-coverage`, for the same reason.

**The 11, dispositioned (author rulings, 2026-07-26).**

| Disposition | Functions | Note |
| --- | --- | --- |
| **Already wired** by this week's work | FF-0043 (lock coverage), FF-0028 (grant monotonicity) | PR #32/#35 closed the configs glob; PR #48 requires a `monotonicity_verdict`. The shared-block glob caveat is now asserted too. |
| **Wired here** | FF-0015, FF-0016 (prompt caps), FF-0064 (chain↔gate parity), FF-0080 (audit placement) | `tests/framework-fitness.test.ts` |
| **Threshold corrected, then wired** | FF-0027 | Said `depth ≤ 1`; **ADR-013 set the cap to 2** under chain-from-root semantics. Enforcing it as written would have applied a rule the project overturned. |
| **Kept at `block`, method `manual`** | FF-0073 (provenance) | Author ruling. Not automatable — ADR-001 §Provenance references tooling it never specifies. A manual gate still stops a release. |
| **Downgraded to `warn`** | FF-0051, FF-0074, FF-0087 | Runtime/semantic properties. A static proxy would pass while the property was violated — the defect this package exists to remove. |

**The ruling exposed a flaw in the schema shipped hours earlier.** `wired | pending | absent` could not express "deliberately human-reviewed", so keeping FF-0073 at `block` was impossible without misrepresenting it as `absent`. `manual` is now a permitted method at block severity — and requires `method_ref`, because naming who reviews and when is what stops `manual` becoming the new hiding place.

**FF-0064 found the sharpest thing in this package.** **15 of 37 `npm run ci` steps never ran in the merge gate**, including five doctrine tests added the same week. Every "checks pass" badge on every PR in this effort attested **59%** of the chain run locally. The workflow now runs the full chain as one job — kept as one job deliberately, since splitting it is how the two drifted apart.

And the check caught its own author first: an off-by-one in line counting reported every file one line over cap. It failed on itself before it failed on anything real, which is the only reason to prefer a check that can fail.

- **Depends on:** nothing. Pairs naturally with WP-R2 (same "declared but undetectable" shape).

### WP-R4 — Tool grants: make monotonicity mean something *(large; schema change)*  ·  ⏸ **DEFERRED** — blocked on the issue #1 brokering decision

156 of 165 units declare no tool grants and inherit the conductor's full 7-tool set, so the grant-monotonicity check passes **vacuously**. The run recorded the counterfactual: declaring those grants would make the check *start* failing — which is the point.

Compounding it: the `agents:` allowlist named as the enforcement mechanism for the 1-hop consultation cap is not merely unenforced, it is **inexpressible** — verified: `SkillFrontmatter.schema.yaml` is `additionalProperties: false` and has no `agents:` property.

- **Deliverables:** an `agents:`/grant field in the frontmatter schema; grants declared per unit (staged by scope, not big-bang); monotonicity check re-run and the resulting failures triaged.
- **Gate:** the monotonicity check is non-vacuous — i.e. it *can* fail — demonstrated by a fixture.
- **Depends on:** interacts with [issue #1](https://github.com/promptware-works/SpecOrigin/issues/1) (brokering) — brokering changes who holds which grant, so sequence R4 **after** the #1 decision or accept re-work.

### WP-R5 — Telemetry attribution across session files *(medium; unblocks the cost claim)*  ·  ✅ **DONE** — with the same-day correction recorded below

The run dispatched 22 subagents whose turns live in a **different session file** with a different `sessionId`; `isSidechain` is `false` there too. So the recorded remediation ("read `isSidechain`/`parentUuid`") would not have worked. Correct attribution needs multi-file correlation via `sourceToolAssistantUUID`/`parentUuid`.

Second defect found independently: consecutive-duplicate usage tuples (`baseline-iter-2` is 85.6% duplicates), so the historical corpus may be smaller than the assumed two-of-four comparable runs.

- **Why it matters beyond tidiness:** this is the precondition for validating `arch/context-architecture`'s budgets **and** for ADR-005's ≥30% savings claim, which the README still lists as Unverified. A cost claim cannot be settled by a collector that under-reports its own run.
- **Gate:** a run's telemetry accounts for its subagents' turns; the duplicate-tuple defect is fixed and the historical corpus re-tallied.

### WP-R6 — Architecture-recovery's 11 style contradictions *(medium; the author's explicit target)*  ·  ◐ **PARTIAL**

`arch/architecture-recovery` recorded 11 `style_contradictions` alongside 26 module concepts and 20 specialities. These are as-found inconsistencies in the framework's own architecture.

- **Approach:** triage into (a) genuine contradictions to resolve, (b) deliberate exceptions to document, (c) artifacts of the recovery's own inference. Expect all three; the third category is why this is not simply a fix list.
- **Gate:** every contradiction resolved, documented as deliberate, or refuted with evidence. **◐ Partially landed 2026-07-26.**

**Triage first: 11 → 6 real.** Three were refuted rather than fixed — **C5** is already answered in ADR-011's amendment history (the D6 factoring commit was *empty*: no planner section is verbatim-identical, so there was nothing to extract; the recovery read the decision but not the amendment), **C8** is a discoverability judgment rather than a contradiction, and **C2** needs re-reading (ADR-009 §2 *prescribes* a path-based folder⇔`kind` lint, so "tools infer from path" may be reading a prescribed validation as a forbidden inference). Two are deliberate and stay documented: **C6** (manifest omits `kind`/`exec` for token economy) and **C11** (path discipline audits rather than prevents; the reads-vs-writes asymmetry is intentional).

**Resolved:**

| | | |
| --- | --- | --- |
| **C3** | prompt caps claimed CI-enforced, enforced by nothing | Wired as FF-0015/FF-0016 (PR #49) |
| **C9** | plugin channel had no drift gate | Closed by the pack-completeness assertion (PR #35) + full-chain parity (PR #49) |
| **C4** | the configs governing the gates were themselves unschema'd | `SpecoriginConfig.schema.yaml` authored and wired into `validate:schemas`. Closes a **second dangling schema reference**: `specorigin.yaml` had cited this schema since it was written. Negative case verified — the exact typo C4 named (`sec/plan: bock`) now fails validation, where it previously converted a security-consultation timeout into an unrecognised value silently. |
| **C7** | the `exec: deterministic` migration backlog was invisible to CI | ADR-009 §4 specifies the warning verbatim — *"that warning IS the migration backlog"* — and nothing emitted it. `validate:schemas` now lists it: **19 skills** declare `exec: deterministic` with no `scripts/*.ts`. |
| **C10** | `--help/` directory at the repo root | Directory removed. It was created by a script treating `--help` as a positional argument — and it was **this session's own artifact**, which is the most direct possible evidence for the defect C10 names. |

**C10's remaining surface, recorded rather than half-fixed:** 11 scripts still parse `process.argv` manually with no guard against a flag landing in a positional slot (`load-profile`, `scan-sources`, `build-manifest`, `bootstrap-anchor`, `compute-run-lock`, `validate-artifact`, `validate-run-layout`, `read-profile-section`, `resolve-project-profiles`, `append-integration-ledger`, plus `per-artifact-security-gate`'s local parser). Four already guard; two use `node:util` `parseArgs`. Fixing eleven argument parsers at speed is how a weak proxy ships, so the count is written down instead.

**C1 — resolved 2026-07-26 by author ruling: amend ADR-009, drop the cluster.** Creating an empty folder and widening a name regex for zero inhabitants is the speculation §Design-constraint 2 forbids. `kind` stays two-valued in the schema; the *location* is deferred to the first real pattern, and the graduation path is recorded in the ADR so it is not rediscovered. The consequence is now stated rather than hidden: `kind` is single-valued **in practice**, and §5's four-cell dispatch switch is two live cells and two reachable-on-demand. `tests/declared-mechanism.test.ts` fails loudly if a skill declares `kind: pattern` before the graduation path lands — the silent impossibility C1 found is now a visible one.

~~Still open — and a decision, not a task:~~ **C1, for the record:** `kind: pattern` is expressible in frontmatter but a pattern skill **cannot be named**: the `name` pattern is `^(re|arch|sec|dev|qa|ux|pm|integration)/…`, which matches neither `_patterns/…` nor `pattern/…`, and `skills/_patterns/` does not exist though ADR-009's Phase 1 says to create it. So one half of a two-value taxonomy axis is unreachable. Either extend the regex and ship the folder, or amend ADR-009 to drop the cluster — leaving a taxonomy whose second value cannot be written down is the same shape as HF-001's capless cap.

### WP-R7 — The 7 staged ADRs *(small each; JUDGE decisions)*  ·  ◐ **PARTIAL** — 6 of 20 ADRs Accepted; the rest await their own gates

`arch/decision-record` staged ADR-arch-002…008, all Draft, deliberately **not** written into `docs/specorigin/arch/decisions/` because the historical direct-write path bypassed the promotion pipeline.

ADR-arch-002 (delegation cap) is **already superseded** by ADR-013. The rest need accept/reject decisions: 003 (planner-stable cache boundary — *partially supersedes ADR-005*, and overlaps the tier-2 fix in PR #28), 004 (`exec: deterministic` graduation), 005 (path discipline as a harness hook), 006 (delimit untrusted content), 007 (declare the 156 grants — the WP-R4 decision), 008 (no governance artifact ships unvalidated).

- **Open defect D-A16-01:** ADR-005's Status needs *"Superseded in part by ADR-arch-003"*; the cross-link is one-directional until promotion.
- **Gate:** each staged ADR promoted, rejected with reason, or folded into an existing ADR. **✓ Dispositioned 2026-07-26.**

| ADR | Disposition | Reason |
| --- | --- | --- |
| **arch-002** delegation cap unit + brokering | **Superseded** | ADR-013 adopted the same chain-from-root semantics. Two differences recorded rather than merged: arch-002 counts the conductor's own dispatch as depth 1 (ADR-013 counts nested contexts, conductor 0), and it brokers immediately where ADR-013 deferred to issue #1. |
| **arch-003** planner-stable cache boundary | **Implemented** | PR #28 restored the boundary computation; PR #55 added the eighth (`integration/plan`), which arch-003 caught as missing from a repair made two days earlier. |
| **arch-004** `exec: deterministic` instrument | **Half implemented** | The warning landed (C7, PR #53) — 19 units listed on every validate run. Its second half, declaring `tools:` on those 19, overlaps WP-R4 part 2 and inherits its blocker. |
| **arch-005** path discipline as a harness hook | **Rework before ruling** | The idea is the strongest remaining instance of this plan's theme — path discipline is doctrine in every skill body, which makes it an instruction a model may decline. But a `PreToolUse` hook is Claude Code only, and ADR-001's runtime neutrality says no provider is load-bearing. As written it creates a two-tier assurance story — enforced on one runtime, advisory on another — without saying so. **Reframe as defence-in-depth over universal doctrine, not a replacement for it**; that also means accepting it no longer reverses C11's deliberate audit-not-prevention position. |
| **arch-006** delimit untrusted content | **Rejected as written; need retargeted and implemented** | Its premise was refuted by the same run: s5's adversarial pass established **there is no assembler** — `cache_control` appears nowhere in the runtime — so it proposed realising a control in a component that does not exist. The need is real and unmet (mandated by `P-ATU-003` and `dev/emit-skill` step 6; covered by **0 of 105** requirements; practised at **7.6%** of the catalog). Retargeted to the boundary that does exist: `ContextArchitecture.schema.yaml` now **requires `separation`** per surface, so a context view leaving the instruction/data boundary unstated fails validation. Smaller than the ADR proposed, and it runs. |
| **arch-007** declare the 156 grants | **Method accepted; execution deferred** | This is WP-R4 part 2, blocked on #1. Its method is adopted as the agreed approach so it is not re-litigated later: derive a candidate `tools:` set from each unit's `produces` / `consumes` / `emits_external`, then have an author confirm or override. That is **auditable rather than guesswork** — a unit declaring `produces` needs write, `consumes` needs read, `emits_external` needs network — so every proposal carries its own justification. |
| **arch-008** no governance artifact ships unvalidated | **Substantially implemented** | `FitnessSpecs`, `validate-artifact.ts`, three scope-artifact schemas, `SpecoriginConfig` (PRs #47, #50, #53). |

**Open defect D-A16-01** (ADR-005's Status needs "Superseded in part by ADR-arch-003") is now moot in that form: arch-003 was implemented rather than promoted, and the cache-boundary redefinition it proposed is recorded in PR #28 and PR #55 instead. ADR-005's own gate (Phase 1 measurement) is untouched by this.

### WP-R8 — `promotes_to:` backfill, rule-driven *(large but bounded; two decisions inside)*  ·  ✅ **DONE** — 38 → 105 declared, 64 excluded-with-reason

Raised 2026-07-26 when a promotion attempt failed and the gap turned out to be wider than the one skill. Distribution across the catalog:

| scope | with | without | |
| --- | --- | --- | --- |
| `pm/` | **0** | 15 | charter, risk register, schedule are current truth by definition |
| `integration/` | 0 | 13 | **correctly zero** — see below |
| `dev/` | 7 | 26 | |
| `arch/` | 11 | 21 | `component-design`, `quality-attributes` missing |
| `ux/` | 5 | 20 | |
| `qa/` | 7 | 13 | `test-plan` missing |
| `re/` | 5 | 14 | |
| `render-*` (all scopes) | **1 of 22** | | rendered diagrams and documents are the most obvious docs-tree content in the framework |

Two explanations were floated and both are refuted by the data. It is **not semantic** — a reading of "current truth vs intermediate" fits the `re/` scope and fails everywhere else. It is **not chronological** — 24 of 50 `v1` skills carry the field, so this is not an un-backfilled post-ADR-010-D7 addition. It is simply unsystematic.

**Correction worth carrying into the work:** the report that triggered this said `re/extract-requirements` lacks the field. It does not — 5 `re/` skills declare it, not 4, and the promoter reads the *canonical* tree where it is present on line 10. The likely cause of the false reading is that runtime emissions fold non-standard frontmatter under `metadata:`, so `^promotes_to:` matches in `specorigin/skills/…` and not in `.claude/skills/…`. Scoping this sweep from that premise would mis-target it.

**The rule.** A skill declares `promotes_to:` iff its canonical artifact is **current truth** — something a reader consults later — and not an **intermediate**: coverage reports, defect lists, provenance maps, governance verdicts. Roughly 60–80 skills gain the field; a meaningful set correctly keeps it off.

**Decision 1 — destination naming.** `docs/specorigin/pm/charter/` versus a flatter `docs/specorigin/pm/`. This shapes the docs tree a reader navigates, so it is a design decision per scope, not a mechanical rename.

**Decision 2 — the exclusion list.** `integration/` should almost certainly stay at zero: those skills push to external systems and their manifests are audit records, not documentation. That is the one scope where zero looks correct rather than missed. Every other exclusion needs a recorded reason.

- **Deliverables:** the field on qualifying skills; a recorded exclusion list with reasons; a doctrine test asserting every skill with a `produces:` entry either declares `promotes_to:` or appears on that list.
- **Gate:** the doctrine test passes, and a promotion from a previously-uncovered scope (`pm/charter` is the natural probe) succeeds without `--dest`.
- **Why the test is not optional:** without it the same drift returns, and the drift is invisible until someone tries to promote — which is this plan's whole theme in miniature.
- **Sequencing:** its own PR. It touches ~70 `SKILL.md` files and must not ride along with anything else. **✓ Landed 2026-07-26.**

**What landed.** 68 skills backfilled; coverage 38 → **105 declared, 64 excluded**. `integration/` stays at zero as Decision 2 anticipated — those manifests are audit records of external side effects, not documentation. Destination naming followed the existing convention (short noun matching the artifact) rather than inventing one.

`tests/promotes-to-coverage.test.ts` enforces the contract: a skill with `produces:` either declares `promotes_to` or appears in an exclusion list **with its reason**. Nine categories, each carrying why it is an intermediate — planner outputs, integration manifests, bridge briefs, governance verdicts, clarification changelogs, defect/coverage readings, point-in-time scans, workspace manifests, and previewed deltas.

The test also **guards the guard**: it fails if exclusions ever outnumber declarations. An exclusion list that swallowed the catalog would satisfy the first assertion while restoring the original problem exactly.

**One judgment call worth surfacing:** `re/change-request` is excluded. Its `post-cr-requirements.json` is a *previewed delta pending acceptance* — promoting it would create a second, competing requirements set, and the accepted result becomes current truth through the requirements artifact itself. That is the one exclusion argued rather than obvious.

**Gate met:** a promotion from a previously-uncovered scope now resolves its destination without `--dest` (verified on `qa/eval-design` → `docs/specorigin/qa/evals/`; the test promotion was reverted, since promotion is the operator's JUDGE act).

## Additions from the 2026-07-26 eval-design run

Four items surfaced by `qa/eval-design` running against `dev/emit-skill`. Filed to existing work packages rather than as new ones.

| Finding | Home | Note |
| --- | --- | --- |
| **`qa/governance-check` has no eval-aware policy** — nothing verifies metric-has-`n`, variance-reported, or slice-separate; `configs/qa/` does not exist | **WP-R3** | A governance check that cannot detect the thing it governs. Same family as the 11 undetectable `block`-severity fitness functions. |
| **Three artifact types ship unschema'd** — `AcceptanceCriteria`, `EvalDesign`, `EvalDataset` | **WP-R3** | Same class as C4 (unschema'd configs) and the threat model's E-S5-01, in a framework whose thesis is schema validation. |
| **Bridge and integration skeleton drift** — 18 of 51 bridge and 3 of 12 integration skills follow the six-section skeleton; the rest follow neither it nor any documented alternative | **WP-R6** | Not catalog-wide drift: spec-layer conformance is **99/99 = 100%**, and the 8 planning skills differ by design (ADR-011). RE-0008 asserts over three classes with two other conventions — the fix is scoping the requirement per class, not repairing 50 files. |
| **Telemetry recorded `tokens.available: false`** | **WP-R5** | Correct behaviour — unavailability, not zeros. But it is now the *second* demonstration that the framework cannot measure its own cost. Reinforces R5's priority: it is the only item that converts into two ADR promotions (004, 005) and the README's last unverified claim. |

Method note carried forward: the catalog-wide conformance figure (70.6%) was accurate and its framing was not. Decomposing by artifact class turned "29.4% drift" into "one requirement over-asserting across three classes." **Rate findings by class before scheduling repair** — the same caution as counts-are-not-backlogs, one level down.

## WP-R5 — correction to the landed claim (2026-07-26, same day)  ·  ✅ **DONE** — with the same-day correction recorded below

PR #44 stated that *"every token figure this framework has recorded is inflated 104–162%."* **That is wrong for the measurement corpus, and the correction matters because it changes what blocks ADR-004 and ADR-005.**

Measured directly on the recorded tallies: `baseline-iter-2` (243 turns) and `specorigin-iter-2` (156 turns) contain **zero duplicates** — every turn record carries a unique timestamp and a unique full token tuple, under both consecutive-collapse and full-tuple de-duplication. The inflation is real but confined to the **session files sampled** (May 28 onward); the iter-2 tallies predate it. The generalisation from sampled sessions to unchecked records was mine.

Two consequences:

- **The corpus is not invalidated by the de-duplication defect.** ADR-004 and ADR-005 are blocked by what `measurement/runs/comparison.md` already states plainly — *"one valid iteration per arm … not the firing-the-gate figure"*, with iter-3 not run. The README's "Unverified" and the comparison's "preliminary" are **consistent**; they had been read here as a contradiction.
- **The run's own "85.6% duplicates in `baseline-iter-2`" finding is likewise not reproducible** — measured 0%. It fed the same overstatement and should not be carried forward.

What survives unchanged: the de-duplication fix itself (recent transcripts genuinely duplicate 2–2.6×, verified as identical repeats rather than cumulative partials), and the attribution gap (`subagent_turns_attributable: false`).

**What is separately true and was not the headline:** all six recorded tallies reference `~/.claude` session files that **no longer exist**. iter-2 can therefore be trusted or re-run, but never re-verified. The tally now records a `source_transcript_sha256` alongside the path — that does not rescue the historical corpus, it stops the next one evaporating, and it lets a reader distinguish "same transcript, re-tallied" from "different transcript, similar numbers".

**Method note, and the reason this section exists rather than a quiet edit:** the defect was verified on three session files and the conclusion was applied to six tallies that were never checked. Sampling establishes existence, not extent. The same caution the plan already states for finding *counts* applies to finding *scope* — check the population you intend to make a claim about.

## Cross-cutting rules

- **Every WP converts an instruction into a mechanism, or states why it cannot.** A remediation that ends in new prose has not remediated the theme — it has added to it.
- **Prefer "can it fail?" over "does it pass?"** Each gate above is specified as a demonstration that the check *can* fail on a fixture. Three of the four already-closed defects passed while doing nothing.
- Doctrine tests land in the same commit as the behaviour they pin.
- Bootstrap lock recompute + rebuild in the same commit where canonical files change.

## Sequencing

**R1 → R2 ∥ R3 → R5 → R6 ∥ R7 ∥ R8**, with **R4 after the #1 decision**.

R1 first because it is hours of work against attacker-influenceable input. R2 and R3 next because they are the same shape and share a validator pattern. R4 is the largest and is entangled with brokering. R5 unblocks a public claim. R6 and R7 are independent and can run whenever there is capacity.

**Explicitly not in scope here:** run-lock enforcement ([#2](https://github.com/promptware-works/SpecOrigin/issues/2)) and conductor brokering ([#1](https://github.com/promptware-works/SpecOrigin/issues/1)) — both are tracked, both are decisions with their own design work, and both belong to this theme. Referenced so the theme's inventory is complete, not to duplicate them.

## What this plan does not claim

It does not claim the framework is unsound. It claims something narrower and more useful: **the framework's assurances are currently weaker than its documentation implies**, and the gap is systematic rather than incidental. The evidence for that is not this plan's argument — it is four defects of one shape found in two days, three of which passed every gate while doing nothing.

The framework found them itself, which is the strongest available evidence that the promptware capability is worth what it cost.
