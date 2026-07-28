# ADR-019: Route attribution — the operator can always tell what answered

- **Status:** Draft
- **Date:** 2026-07-27
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-010](ADR-010-operation-modes.md) D5 (`standalone: true` — governance downgraded to advisory) · [ADR-014](ADR-014-dependency-modes-and-coverage.md) (recorded degradation; the vacuous-gate finding) · [ADR-017](ADR-017-skill-admission-rule.md) (the consumer of D5's demand signal) · [ADR-008](ADR-008-pm-governance-envelope.md) §5 Phase 2 (the harness-hook deferral this ADR reuses) · [ADR-005](ADR-005-prompt-cache-strategy.md) (Tier-1 budget — the cost constraint on D6)
- **Carried by:** [execution plan](../design/2026-07-27-route-attribution-execution-plan.md) — `WP-A*`

## Context

SpecOrigin is promptware executed by a host harness. The orchestrator receives the operator's request, selects a planner, and dispatches skills. When **no skill covers the request**, the request is answered by the harness's underlying model directly — correctly, usually, but with none of the framework's envelope: no plan, no approval, no gates, no run-lock, no provenance.

The operator cannot currently tell these apart. Both arrive as prose in the same terminal, from the same session, in the same voice.

This matters more here than it would in a general assistant, because SpecOrigin's entire value proposition is the envelope. An answer produced under PLAN & APPROVE with schema validation, security gates and a hash-chained run-lock, and an answer produced by a model with none of those, are different *kinds* of object. Presenting them identically makes the framework's central claim unfalsifiable from the operator's seat.

### This is the framework's own doctrine, not applied to itself

Every provenance mechanism SpecOrigin has says the same thing: **the absence of a thing must be recorded as a fact.** [ADR-014](ADR-014-dependency-modes-and-coverage.md) introduces degraded chains *"the framework can observe"*, on the grounds that the existing degradation path has *"zero provenance"*. [`standalone-substitution.md`](../../specorigin/templates/standalone-substitution.md) requires that an improvised input be named, because *"an artifact produced against an improvised input is indistinguishable later from one produced against the real thing."* ADR-014's sharpest finding is a security gate reporting `1 pass, 0 block` without examining a claim — **absence of checking rendered as positive evidence of checking.**

That doctrine is applied thoroughly at the artifact layer and **not at all at the turn layer.** An unrouted turn is today exactly what ADR-014 condemns: a degradation with zero provenance.

## Decision

**Every operator turn is assigned one of five route classes (four emitted today — see D1); the class is announced when the framework routes and recorded to an append-only session ledger, so that a turn with no routing record is identifiable as unrouted rather than assumed governed.**

### D1 — Route class is an enum of five, not a boolean

"SpecOrigin or native?" is the wrong question — three of the five classes are SpecOrigin, and they carry different governance:

| Class | What ran | Governance |
| --- | --- | --- |
| **governed** | planner → PLAN & APPROVE → dispatch → inline gates → run-lock | full envelope |
| **standalone** | a `standalone: true` skill outside the envelope (ADR-010 D5) | **advisory** — governance checks downgraded; **declared but not emitted, see D2** |
| **degraded** | governed, with unsatisfied `mode: prefer` edges (ADR-014) | `pass-with-gaps` — **reserved, not yet emitted; see below** |
| **operational** | `spor:list` / `show` / `validate` / `build` / `watch` | n/a — tooling, no methodology |
| **native** | no skill covers the request; the harness's model answered | none |

A badge that reads "SpecOrigin ✅" collapses *governed*, *standalone* and *degraded* into one signal, and the distinction it destroys — envelope versus advisory — is precisely the one an auditor needs. **A boolean badge on an advisory standalone run is ADR-014's vacuous gate in a new costume**: absence of governance rendered as presence of framework.

`degraded` and `standalone` are not new states; they exist today and are already recorded on artifacts. D1 only requires that the turn-level announcement not erase them.

**The schema ships four and reserves the fifth (DEC-1, 2026-07-27).** `degraded` has no source: it derives from ADR-014's coverage verdict, and [ADR-014](ADR-014-dependency-modes-and-coverage.md) is Draft with nothing implemented — `pass-with-gaps` appears nowhere in `schemas/`, `scripts/` or `configs/`. `RoutingRecord.schema.yaml` therefore admits `governed | standalone | operational | native`, and `degraded` is added by the same work package that lands ADR-014's coverage value.

This is stated here rather than left to the schema because the failure it creates must be visible: **until ADR-014 lands, a run with unsatisfied soft edges records as `governed`** — a gapped run reading as a clean one, at the turn layer. That is this ADR's own defect in miniature, accepted knowingly and for a bounded period, and the operator-facing doctrine note must name it. The alternative — blocking the ledger on an unscheduled ADR — trades a working four-class record for nothing an operator can use today.

### D2 — Three cases, and only one of them is unreportable

> **Amended 2026-07-28 (WP-A7).** The `standalone` class needs its own split, added after this section's table. It turns out to sit almost entirely in case 3.

The reflex objection — *"a model that has lost control cannot announce that it has lost control"* — is correct but applies to less than it appears to. Decomposed:

| Case | Orchestrator loaded | Skill matched | Recordable |
| --- | --- | --- | --- |
| 1 | yes | yes | ✅ the dispatch itself is the evidence |
| 2 | yes | **no** | ✅ the orchestrator is running and *decides* to fall through — it can record the decision **before** handing off |
| 3 | **no** | — | ❌ nothing framework-side is in the loop |

**Case 2 is the operator's actual question, and it is fully recordable.** The orchestrator does not lose control when no skill matches; it makes a routing decision and then declines to dispatch. That decision is an event like any other. Recording it is not self-attestation of absence — it is attestation of a decision the orchestrator demonstrably made.

Case 3 — the orchestrator prompt was never in the request (plain chat, a bare plugin-channel invocation, a session where SpecOrigin was never addressed) — is genuinely unreportable from inside the promptware, for the same structural reason [ADR-005](ADR-005-prompt-cache-strategy.md) gives for `cache_control`: *SpecOrigin never builds the request.* D3 handles case 3 by evidence rather than by claim; complete turn accounting for it requires a harness hook and is deferred in the Adoption plan, named, not omitted.

#### Where `standalone` actually falls (WP-A7, 2026-07-28)

D1 lists `standalone` as one of the framework's own classes, which invited the reading that it is routinely recorded. It is not, and the reason is structural rather than a gap in the implementation:

| How a `standalone: true` skill is reached | Route recorded | Why |
| --- | --- | --- |
| dispatched by the orchestrator under an approved plan | `governed` | the envelope applies; `standalone` never arises |
| invoked directly inside a full workspace | `standalone` — **recordable in principle, not detected today** | the tool shape is unverified; see below |
| from the plugin pack | **nothing — case 3** | verified: `dist/plugin/spor/` is `README.md` + 37 skills, with **no orchestrator and no scripts**, so neither the component that would record nor the binary that would write is present |

**So the class describes a situation that is mostly unobservable from inside the framework.** The plugin pack is the dominant way a standalone skill is reached, and it is exactly the channel that carries none of the recording apparatus.

**Decision: reclassify rather than ship the writer.** Adding `append-routing-ledger.ts` and its schema to the pack would record the dominant path, at the cost of a second write mechanism and a heavier pack — and the pack exists to be a low-friction adoption funnel ([ADR-010](ADR-010-operation-modes.md) D6). Loading it with audit apparatus works against the one job it has. D2 already admits an unreportable case rather than pretending otherwise; `standalone` on the plugin channel is simply another instance of it.

**The middle row is deliberately left unbuilt.** A direct skill invocation *should* be recordable — a tool call is exactly what the `PreToolUse` hook observes — but the payload shape for it is unverified, and this ADR has already been wrong three times about harness surfaces it assumed instead of measuring. It gets built when a captured payload says what it looks like, not before.

**Consequence for readers of the ledger:** a `standalone` row is currently something you will not see. Its absence is not evidence that no advisory skill ran.

### D3 — The durable signal is a ledger record, not the banner

A banner is a claim by a model. Bind attribution to a file instead:

Every turn appends one line to `<audit-dir>/routing.jsonl` — **every turn, not only routed ones**: the `UserPromptSubmit` hook writes a record unconditionally with `reason: unclassified-at-submit`, and a framework record for the same `turn_id` supersedes it. That is what makes the absence-as-evidence inference below complete rather than one-directional — session-scoped, **not** run-scoped, because a `native` turn has no run and a run-dir would therefore be the one place the record could never live. This sits beside the existing `integration-ledger.jsonl` under the same append-only, `O_APPEND` discipline, written by `scripts/append-routing-ledger.ts` against `RoutingRecord.schema.yaml`:

```json
{"ts":"2026-07-27T14:12:03Z","route":"governed","session_id_source":"harness","session_id":"d0d179ce-…","planner":"re/plan","run_id":"20260727-141203-inventory-api","action_count":6}
{"ts":"2026-07-27T14:41:55Z","route":"standalone","session_id_source":"harness","session_id":"d0d179ce-…","skill":"arch/architecture-recovery","governance":"advisory"}
{"ts":"2026-07-27T15:02:10Z","route":"native","session_id_source":"none","reason":"not-artifact-work","intent_summary":"convert the OpenAPI spec to a Postman collection"}
```

The reconstruction rule is **absence-as-evidence**, the same inferential move ADR-014 makes for coverage: a turn with no record was not routed by the framework. `spor:show --routing` renders the session's route history offline and deterministically, at zero prompt cost.

Unlike a banner, the ledger survives scrollback loss, is diffable, and is the artifact an auditor can be handed. Unlike `run.lock.json`, it spans turns that produced no run — which is the entire population of interest.

### D4 — The banner exists, and it is bound to evidence

> **Amended 2026-07-28 after live testing — see the amendment history.** The banner is **not** emitted by the model. Three tests across two runtimes produced zero dependable indicators while the instruction was verifiably delivered, so a model-authored banner was replaced by a **statusline the harness renders from the ledger**. D3 had already said why: *a banner is a claim by a model.* The subsection below is retained as authored; the wording examples now read `[SpecOrigin]` / `[Native AI]`, and *"emitted at route time"* means *rendered from the record written at route time*.

The banner is still worth having: it is the in-the-moment signal, and D3's ledger is read after the fact. One line, emitted at route time, before PLAN & APPROVE:

```
▸ specorigin · governed · re/plan → 6 actions · run 20260727-141203-inventory-api
▸ specorigin · standalone · arch/architecture-recovery · governance advisory (ADR-010 D5)
▸ native · no SpecOrigin skill covers this request · unrouted, ungoverned
```

**A banner that can be printed without the thing it announces having happened is a vacuous gate.** The constraint that prevents that: *a banner naming a `run_id` is emitted only after that run-dir exists on disk, and the same turn appends the matching ledger line.* Banner and record are written together or neither is. This is a one-line check with no envelope cost, and it is what separates an attestation from a decoration.

The `native` banner is best-effort by construction (case 2 only). It is offered as courtesy; **D3 is the mechanism.** Nothing in this ADR may be read as promising that every native turn announces itself.

### D5 — An unrouted turn is catalog demand, and it is the only place that signal exists

`native` means *the operator asked SpecOrigin for something SpecOrigin does not do.* That is the highest-value roadmap input the framework can obtain, and today it is discarded at the moment it occurs.

[ADR-017](ADR-017-skill-admission-rule.md) governs whether a **proposed** skill is admitted. Nothing governs, or even observes, **demand for skills that do not exist** — so catalog growth is authored from intuition while the evidence for it is generated every day and thrown away. D3's `intent_summary` on `route: native` records it. This is deliberately a *record*, not a mechanism: no skill is auto-proposed, no threshold auto-fires. ADR-017's clauses still decide admission; they simply get to decide against evidence.

Cheap now, unreconstructable later — which is the whole argument for taking it in this ADR rather than a future one.

### D6 — Cost placement: one banner per turn, ledger writes cost nothing

The orchestrator prompt is billed on every model call of every run. Measured at HEAD 2026-07-27, after the [tier-1 remediation](../design/2026-07-27-tier-1-remediation-execution-plan.md) closed: `orchestrator.md` is 29,265 B inside a Tier-1 prefix at **70.8 % of a budget re-tuned to 90,112 B — 26,270 B of headroom.**

**The rule below is therefore an information rule, not a scarcity rule.** Four lines are affordable; a per-action banner is still wrong, and would remain wrong at any headroom.

- **One banner per operator turn at route time — never per action.** Per-action attribution already exists in PLAN & APPROVE and the run summary. Repeating it per dispatch **buys no information** — and is billed every time, which is the secondary objection, not the first.
- The rule ships as a `route-attribution.md` template include (the [`path-tokens.md`](../../specorigin/templates/path-tokens.md) / [`path-discipline.md`](../../specorigin/templates/path-discipline.md) pattern), so the orchestrator delta stays ~4 lines.
- The ledger write is a script invocation and a schema — **runtime state, not prompt content, and therefore free** in cache terms. The heavy half of this ADR is deliberately placed on the side that costs nothing.

## Design constraints

- **No new gate class.** Route attribution is a property of a *turn*; [`artifact-gates.yaml`](../../specorigin/configs/sec/artifact-gates.yaml) gates *artifacts* by path pattern. Forcing it there is the same category error [ADR-016](ADR-016-scheduled-verification-checkpoints.md) D4 rejects, and it would put an honesty mechanism inside machinery a run found passing vacuously.
- **Attribution never gates.** It records and announces; it must not block a turn. A framework that refuses to answer because it cannot classify itself has converted a transparency feature into an availability defect.
- **`intent_summary` is operator-supplied content.** It is written verbatim to the ledger and rendered by `spor:show`; it is never re-fed into planner context, so it opens no injection path beyond what [`scan-sources.ts`](../../specorigin/scripts/scan-sources.ts) already covers for sources.

## Implementation notes

- `RoutingRecord.schema.yaml` under `specorigin/schemas/`, per CONTRIBUTING §*Schemas first*. Required: `ts`, `route`. `route: governed` additionally requires `run_id`; `route: native` requires `reason`.
- No hash chain. The integration ledger is chained because it attests **external writes**; the routing ledger attests **the framework's own dispatch decisions**, and a chain would imply a tamper-evidence guarantee that a session-scoped local file cannot make. Records referencing a `run_id` inherit that run's chain.
- `route` is derivable, not authored: `governed` = a plan was approved and dispatched; `degraded` = the run's coverage is `pass-with-gaps` per ADR-014 D6; `standalone` = the skill declares `standalone: true` and no plan governs it; `operational` = a `spor:*` command; `native` = the orchestrator dispatched nothing. No model judgment is involved.
- `spor:show --routing` is a read-and-render addition to an existing command, not a new command surface.

## Alternatives considered

**A. A boolean "SpecOrigin / native" badge.** The literal request, and rejected on D1: it erases the envelope-versus-advisory distinction, which is the one that carries governance meaning. It would also mark ADR-014's `pass-with-gaps` runs as clean.

**B. Banner only, no ledger.** Cheapest, and it fails at exactly the moment it is needed — a claim by the component whose control is in question, lost with the scrollback, un-auditable. It is a decoration wearing an attestation's clothes.

**C. Ledger only, no banner.** Rigorous but user-hostile: the operator's question is *"what is answering me right now"*, and answering it in a file they must go read is not answering it. The banner is the UX; the ledger is the evidence. Both, at their respective costs.

**D. Per-action attribution.** Rejected on D6: information already present in PLAN & APPROVE, re-billed against the tightest budget in the framework.

**E. Wait for the harness hook and do nothing now.** Rejected: the hook closes case 3 only, and case 2 — *the operator's actual question* — is fully addressable today with no harness dependency. Deferring the 90 % to get the 10 % simultaneously is a false economy, and ADR-008 §5 and the path-discipline audit both establish prompt-procedural-now / hook-enforced-later as the framework's normal sequencing.

**F. Auto-propose a skill when `native` recurs.** Rejected: admission is ADR-017's decision, and a mechanism that manufactures skill candidates from repetition is a direct generator of the catalog bloat that ADR authored the admission rule to stop. D5 records; it does not propose.

## Consequences

### Positive

- The framework's central claim becomes checkable from the operator's seat: envelope and no-envelope are visibly different objects.
- The turn layer inherits the provenance doctrine already binding at the artifact layer — one rule, now applied consistently rather than in one of two places.
- Advisory standalone output stops reading as governed output, closing a live misattribution risk that grows with every `standalone: true` skill added.
- Catalog demand becomes evidence (D5), at the moment it is cheap to capture.
- The route history is a handable artifact: *"here is every turn of this session and what governed it."*

### Negative / risks

- **The `native` banner will be over-trusted.** Its absence is not proof of governance (case 3). The doctrine must state this in the operator-facing docs, or the feature manufactures exactly the false confidence it exists to remove. This is the principal risk of this ADR.
- **Case 3 stays open until harness hooks land**, and the honest framing — "positive attribution is reliable; complete accounting is not yet" — is a harder sentence to hold to than a clean claim.
- **Five classes are a comprehension cost** on a framework that already asks a great deal of its readers. Mitigation: the banner shows one word; the table is reference material.
- **A sixth class will be proposed** the first time something does not fit. The enum's value is its closedness; extending it needs an amendment, not a judgement call at the keyboard.
- **~4 lines of Tier-1 prefix.** Small and currently affordable (70.8 % occupancy), but not free, and it competes with ADR-014 D3 and ADR-016 D3 for the same headroom.

## Adoption plan

1. `RoutingRecord.schema.yaml` + `scripts/append-routing-ledger.ts` (append-only, schema-validated, `O_APPEND`).
2. `templates/route-attribution.md`; included from `orchestrator.md` — banner rule, the five classes, the banner↔ledger co-write constraint.
3. Route derivation wired at the four existing decision points: post-approval dispatch, standalone invocation, ADR-014 coverage verdict, and the no-match fall-through.
4. `spor:show --routing` renderer.
5. Operator-facing doctrine note in `docs/methodology/` stating plainly what the absence of a `native` banner does and does not prove.
6. **Deferred, named:** harness-hook turn stamping (Claude Code `UserPromptSubmit`; Copilot equivalent) to close case 3 — the same deferral vehicle as ADR-008 §5 Phase 2 and the path-discipline runtime audit.

**○ Promote ADR-019 to Accepted** when the attribution contract is complete — the five-class enum, the routing-record schema, the append-only ledger, the banner↔evidence co-write constraint, and the `spor:show --routing` surface all authored and composing with ADR-010 D5 (standalone), ADR-014 D6 (coverage) and ADR-017 (demand signal) — **and** the live-system check is named: a session containing at least one turn of each of `governed`, `standalone` and `native` reconstructs correctly from `routing.jsonl` alone, with case-3 accounting explicitly deferred to the harness hook.

*(Gate type: design-completeness, per [PROMOTION.md](PROMOTION.md). This ADR authors a contract — a route-class enum, a record schema and a ledger discipline — and its deferral of complete turn accounting is explicit and named above.)*

## References

- [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Your-loop, §PLAN & APPROVE, §Inline-gates (the four route-derivation points)
- [`standalone-substitution.md`](../../specorigin/templates/standalone-substitution.md) — *"Record which source was used"*, the same doctrine one layer down
- [ADR-014](ADR-014-dependency-modes-and-coverage.md) §Context — the vacuous-gate finding this ADR must not reproduce
- [ADR-005](ADR-005-prompt-cache-strategy.md) §Runtime-mapping — why the framework cannot make claims about the request it does not build

## Amendment history

| Date | Change |
| --- | --- |
| 2026-07-27 | **DEC-1 resolved: the schema ships four classes and reserves `degraded`.** A pre-implementation check found `degraded` has no derivable source — it depends on ADR-014's coverage verdict, and ADR-014 is Draft with `pass-with-gaps` implemented nowhere. D1 amended to say so explicitly rather than leaving the schema to contradict the ADR silently, which would have been this ADR's own defect committed by this ADR. The accepted cost is named in D1 and must appear in the operator-facing note: until ADR-014 lands, a run with unsatisfied soft edges records as `governed`. |
| 2026-07-27 | Authored. |
| 2026-07-27 | **D6's cost premise corrected (WP-A6).** The original cited `orchestrator.md` at 29,173 B in a Tier-1 prefix at 93.7 % with ~8 KB headroom, quoting [ADR-016](ADR-016-scheduled-verification-checkpoints.md) §Implementation-notes. That figure was accurate on 2026-07-26 and superseded the next day: the [tier-1 remediation](../design/2026-07-27-tier-1-remediation-execution-plan.md) closed with Tier 1 at **70.8 % of a budget re-tuned to 90,112 B (26,270 B headroom)**. The one-banner-per-turn rule is unchanged — but it was argued on scarcity that no longer obtains, and it does not need it: per-action attribution duplicates information already in PLAN & APPROVE, which is true at any occupancy. Restated as an information rule with cost as the secondary objection. §Consequences updated to match. |
