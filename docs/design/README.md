# Execution plans — portfolio status

Audited 2026-07-30 **against the live tree**, not against each plan's own prose. Where the two disagreed, the tree won and the plan was corrected.

> **Status legend** — ✅ DONE · ◐ PARTIAL · ⏸ DEFERRED (blocker named) · ⛔ OBSOLETE · ⬜ OPEN

## The portfolio

| Plan | Prefix | Status | Done | Open |
| --- | --- | --- | --- | --- |
| [operation modes](2026-07-18-operation-modes-execution-plan.md) | `WP1–6` | ✅ **closed** | 6 | — |
| [tier-1 remediation](2026-07-27-tier-1-remediation-execution-plan.md) | `WP-T*` | ✅ **closed** | 7 | T5 ◐ (T5b ⏸) |
| [route attribution](2026-07-27-route-attribution-execution-plan.md) | `WP-A*` | ✅ **closed** | 8 | A5 ⏸ |
| [promptware](2026-07-25-promptware-execution-plan.md) | `WP-P*` | ◐ **partial** | 6 | P7, P8 |
| [findings remediation](2026-07-26-findings-remediation-plan.md) | `WP-R*` | ◐ **partial** | 4 | R3, R6, R7 ◐ · R4 ⏸ |
| [artifact placement](2026-07-27-artifact-placement-execution-plan.md) | `WP-D*` | ⬜ **active** | 1 | **8** |
| [planning effort](2026-07-26-planning-effort-execution-plan.md) | `WP-E*` | ⬜ **not started** | 0 | **9** |

**33 done · 18 open · 5 partial · 2 deferred**, across 58 work packages.

*(Counted mechanically from the marked headings, not tallied by hand — an index whose numbers drift is the failure it exists to prevent. `WP-R4` and `WP-A5` carry the deferred markers; `WP-T5b` is deferred inside a partial `WP-T5`, and `arch/tool-authority-matrix` is the one obsolete item, recorded inside `WP-P8` rather than as a package of its own.)*

## Priority

### 1. `WP-E*` — planning effort *(largest unclaimed value)*

ADR-015's effort tiers are **~6× the token saving of everything in v0.11.0**, measured against a real 23-action / 29.6 M-token run. Nine packages, none started, none blocked. `WP-E8` (per-skill execution budgets) is independent of every ADR and startable today.

It ranks first on value and has ranked first for three weeks without being picked up — worth naming, because the reason is not that it is blocked.

### 2. `WP-D*` — artifact placement *(active; correctness on the surface that ships)*

The framework applies contract-driven rigor to the artifact a human reads and improvisation to the artifact that ships: emitted code's destination is a per-dispatch model inference. `WP-D1` (schema + `integrates_to:`) blocks D2–D6 and is the only entry point.

`WP-D3` (brownfield) is the one package whose cost is not knowable from the ADR — sequence it last.

### 3. `WP-P7` — statistical gates *(small, with a standing consequence)*

**Nothing enforces eval thresholds.** Every affected artifact says so honestly, which is the correct interim state and not a substitute for the mechanism. One ADR, wiring sized after.

### 4. `WP-R3` / `WP-R6` / `WP-R7` — the remediation tail *(partial; opportunistic)*

Each is the same shape: the mechanism landed, the backlog it revealed did not get worked. R3's **11 block-severity fitness functions with no measurement method** is the sharpest — they render as silent passes today.

### Deferred, with blockers named

| Item | Blocked on |
| --- | --- |
| `WP-T5b` profile slicing | re-decide after ADR-015 — the competing lever is 6× larger |
| `WP-A5` native-demand read surface | nothing writes `intent_summary`; needs a prompt-retention *and* ledger-rotation decision first |
| `WP-R4` tool-grant monotonicity | the [#31](https://github.com/dmaxios/pre-specorigin/issues/31) conductor-brokering decision |

### Obsolete

`arch/tool-authority-matrix` (`WP-P8`) — `arch/agent-topology` already covers it, found during the tier-1 closure.

## Two portfolio-level observations

**Closed plans do not promote their ADRs.** The operation-modes plan shipped all six packages, and [ADR-010](../decisions/ADR-010-operation-modes.md) is still Draft — its gate is a *live read-only workbench run*, an operational event no plan delivers. Six of twenty ADRs are Accepted; the rest await gates that are mostly measurement or live-run events, not authoring. Worth knowing before reading Draft as incomplete.

**The three closed plans all found more than they planned.** Tier-1 found an inert NIST-SSDF security surface and a skill that never needed authoring; route attribution replaced its own mechanism twice and surfaced four bugs. That is the pattern this portfolio produces, and it argues for keeping plans open to correction rather than treating them as specifications.
