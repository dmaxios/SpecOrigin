# Route attribution — execution plan

> **CLOSED 2026-07-30 — every work package resolved.** Attribution records mechanically on all three surfaces, with no model involvement and no token cost. Confirmed live: five correct detections from 11:31 on 2026-07-28, with prose turns still classified `native`.
>
> | | Record | Live indicator |
> | --- | --- | --- |
> | Claude Code — terminal CLI | ✅ | ✅ statusline |
> | Claude Code — VS Code extension | ✅ | ❌ upstream [claude-code#55643](https://github.com/anthropics/claude-code/issues/55643) → [#5](https://github.com/promptware-works/SpecOrigin/issues/5) |
> | Copilot — VS Code agent mode | ✅ | ❌ no equivalent surface → [#4](https://github.com/promptware-works/SpecOrigin/issues/4) |
>
> **The mechanism was replaced twice under live testing**, each time because a test disproved a design assumption rather than because code was broken: injected instruction → rendered statusline (compliance does not hold), then instructed ledger write → `PreToolUse` observation. Four bugs surfaced, two of them self-inflicted. ADR-019 amended three times with the evidence.
>
> **The one requirement not met:** a live indicator in an IDE session. Not a wording problem and not solvable from inside promptware — it waits on #55643. `spor:show routing` is the mitigation, and it is after-the-fact rather than live.

> **Status legend** — ✅ DONE · ◐ PARTIAL · ⏸ DEFERRED (blocker named) · ⛔ OBSOLETE · ⬜ OPEN

- **Date:** 2026-07-27
- **Status:** **Closed** — see the banner above
- **Type:** execution plan (dependency-ordered work packages)
- **Binds:** [ADR-019](../decisions/ADR-019-route-attribution.md) (route attribution, Draft) — carries its Adoption plan as `WP-A*`
- **Related:** [ADR-014](../decisions/ADR-014-dependency-modes-and-coverage.md) (the unimplemented source of the `degraded` class — DEC-1) · [ADR-017](../decisions/ADR-017-skill-admission-rule.md) (consumer of WP-A5's demand signal) · [ADR-001](../decisions/ADR-001-specorigin-architecture.md) (runtime-neutrality — the rule DEC-2 follows) · [tier-1 plan](2026-07-27-tier-1-remediation-execution-plan.md) (closed; supplies the corrected budget figure WP-A6 needs) · [placement plan](2026-07-27-artifact-placement-execution-plan.md) (the other half of the ADR pair; **no shared mechanism**)
- **Prefix:** `WP-A*`, to avoid collision with `WP-D*`, `WP-E*`, `WP-P*`, `WP-R*`, `WP-T*`

Each work package is independently shippable, lands on `develop` via its own branch, full `npm run ci` green, bootstrap lock recomputed where canonical files change.

## 1. State at HEAD (verified 2026-07-27, after the tier-1 remediation closed)

**Attribution — nothing exists**, and less of ADR-019 is derivable than it assumes. No route class, no routing record, no banner. The only turn-level artifact is `run.lock.json`, which by construction covers exactly the turns that are not in question. Verified against the code on 2026-07-27:

| ADR-019 assumes | Actual state at HEAD |
| --- | --- |
| five derivable route classes | **`degraded` has no source** — no `pass-with-gaps` anywhere in `schemas/`, `scripts/`, `configs/`; ADR-014 is Draft and unimplemented |
| the ledger is session-scoped | **the framework has no session concept** — zero hits for `session_id` / `sessionId` across `specorigin/` and `tests/`. The *harness* does: `CLAUDE_CODE_SESSION_ID` is readable from any bash subprocess (DEC-2, resolved) |
| *"four existing decision points"* (WP-A2) | **one exists.** `orchestrator.md` §Picking-the-primary-planner is an 8-row table in which every row maps to a planner; there is no no-match branch anywhere in the file |
| `standalone` is recordable (D2 case 2) | **mostly case 3.** `dist/plugin/spor/` ships standalone skills with **no orchestrator and no scripts** — neither the component that would record nor the binary that would write |
| the ledger needs a run | ✅ **it does not** — `resolveRoots()` resolves the audit dir from the `.specorigin/` anchor, the same call `append-integration-ledger.ts` makes. Returns `null` on an unanchored workspace |

Three of those are decisions rather than work; §2.3 states them, and one is already resolved.

**Tier-1 prefix — 63,842 B of 90,112 B (70.8 %), headroom 26,270 B.** `orchestrator.md` is 29,265 B, now 45.8 % of the prefix.

## 2. Why this work, and what it is *not*

### 2.1 Attribution is small, and its value is not the banner

The visible half — a route banner — is four lines and an afternoon. The half that matters is the routing ledger, because a banner is a claim by the component whose control is in question and the ledger is not. If only one half ships, ship the ledger.

The honest scope: **ADR-019 makes positive attribution reliable and complete accounting merely better.** The case where the orchestrator was never loaded stays invisible until a harness hook exists. A plan that lets that read as "solved" reproduces the ADR's own stated principal risk.
### 2.2 ADR-019 D6's cost argument is built on a superseded number

D6 cites `orchestrator.md` at *"29,173 B inside a Tier-1 prefix at 93.7 % of budget with ~8 KB headroom on 2026-07-26"*, attributed to ADR-016. That was accurate when ADR-016 was written and was superseded the next day: the [tier-1 remediation](2026-07-27-tier-1-remediation-execution-plan.md) closed with Tier 1 at **70.8 % of a budget re-tuned to 90,112 B, headroom 26,270 B**.

The conclusion survives — one banner per turn rather than per action is right because per-action attribution *duplicates information already in PLAN & APPROVE*, not because four lines are unaffordable. But the ADR currently argues it on scarcity that no longer obtains, and an argument that reads as urgent-on-cost invites the wrong trade later. WP-A6 fixes the premise and keeps the conclusion.
### 2.3 Three decisions, all resolved

None is work. Each is an hour of thinking whose cost, taken late, is rewriting records rather than adding a field. **All three are now resolved; none blocks WP-A1.**

**DEC-1 — How many classes does the schema admit? *(resolved 2026-07-27)*** `degraded` cannot be derived until ADR-014 lands. **Resolved: pin four (`governed` / `standalone` / `operational` / `native`) and reserve `degraded`**, with an ADR-019 amendment saying so — D1 presents the enum as closed, so a silent omission leaves the ADR describing something the schema does not. The alternative — block WP-A1 on ADR-014 — trades a working four-class ledger for an unscheduled dependency.

**DEC-2 — What groups records, given that the framework has no session concept? *(resolved 2026-07-27)*** The framework has none; **the harness supplies one.** Verified empirically:

```text
CLAUDE_CODE_SESSION_ID = d0d179ce-bfab-4ecc-82ce-95f9e644ebf1
```

readable by any bash subprocess via `process.env`, and **identical to the basename of the session transcript** at `~/.claude/projects/<slug>/<uuid>.jsonl`. No hook is required — this was the assumed blocker and it is not one. `CLAUDE_CODE_ENTRYPOINT` (`claude-vscode` here) is available alongside it and distinguishes CLI / IDE / SDK invocations.

**Claude Code is the only target runtime that offers one.** Surveyed 2026-07-27:

| Runtime | Session id | Notes |
| --- | --- | --- |
| Claude Code | `CLAUDE_CODE_SESSION_ID` | ✅ verified; matches the transcript basename |
| Copilot agent mode (VS Code) | **none** | no env var identifies the caller as an agent *at all* — open requests [vscode#311734](https://github.com/microsoft/vscode/issues/311734), [vscode#265446](https://github.com/microsoft/vscode/issues/265446) |
| Copilot CLI | none documented | `COPILOT_MODEL`, `COPILOT_PROVIDER_*` are configuration, not identity |
| Copilot coding agent (cloud) | `GITHUB_RUN_ID` | a workflow run, not a conversation — but it groups correctly |
| SpecOrigin's MCP adapter | none today | [`mcp-server.ts`](../../specorigin/scripts/mcp-server.ts) is stdio; `initialize` / `prompts` / `tools` only |

The Copilot gap is sharper than a missing id: on that runtime a script cannot tell it was invoked by an agent rather than a human, so there is nothing to derive a session from and nothing to wait for short of upstream shipping the feature.

**Resolution: `session_id` is an optional field resolved by an ordered probe, and the record states which source supplied it.**

```text
CLAUDE_CODE_SESSION_ID  →  GITHUB_RUN_ID  →  (none)
session_id_source: harness | actions-run | none
```

`spor:show --routing` groups by session where the field is present and renders a time-ordered stream where it is not.

**`session_id_source` is not decoration.** Without it a Copilot stream and a Claude session are indistinguishable in the ledger while meaning different things — the exact defect ADR-019 exists to prevent, reappearing one level down. It is also the framework's established idiom: `derived_from` on the placement map, `verification_mode` in [ADR-016](../decisions/ADR-016-scheduled-verification-checkpoints.md) D4, *"record which source was used"* in [`standalone-substitution.md`](../../specorigin/templates/standalone-substitution.md).

This preserves runtime-neutrality ([ADR-001](../decisions/ADR-001-specorigin-architecture.md)) by **exposing the asymmetry rather than hiding it** — the same rule that ADR-001 §Runtime-neutrality already applies to hooks via `runtime: copilot-only` / `runtime: claude-only` tags in [`hooks.yaml`](../../specorigin/hooks.yaml). Session-id availability is that asymmetry one layer over and gets the same treatment.

Rejected: **synthesizing an id per process** — it groups *writes*, not turns, so it looks like a session and is not one. Wrong invisibly is the worst failure mode available here, and it would make the two runtimes appear equivalent when they are not.

**One inversion worth recording so it is not re-litigated:** that rejection is scoped to hosts where a process spans many sessions. A **stdio** MCP server is one process per client connection, so there the process *is* the session boundary and a process-scoped id is correct. If the adapter ever needs grouping, synthesize — and set `session_id_source: mcp-process`. (Streamable-HTTP MCP carries a real `Mcp-Session-Id`; the adapter is stdio and does not.)

**Untested and worth confirming during WP-A1:** whether a subagent dispatch inherits the parent's `SESSION_ID` or receives its own. `CLAUDE_CODE_CHILD_SESSION` is present as a flag (`1`), not an id, which suggests inheritance — but if subagents get distinct ids, a governed run's records fragment across several "sessions" and the grouping is worse than useless. One dispatch settles it.

**DEC-3 — Does an unanchored workspace break absence-as-evidence? *(premise corrected 2026-07-27 during WP-A1)*** The original framing — *`resolveRoots()` returns `null` with no anchor, so there is nowhere to write* — **is wrong.** It returns `null` only when the framework's own `project.yaml` is missing, i.e. a broken install. For an unanchored workspace it falls back to **embedded mode with the framework repo as the workspace**.

So the ambiguity DEC-3 worried about does not exist, and a worse one takes its place: **a separated target that omits `--audit-dir` writes its routing records into the framework repo**, which [ADR-010](../decisions/ADR-010-operation-modes.md) §Consequences forbids outright — *"no project data ever accumulates in the framework repo — the confidentiality-safe posture for multi-client use."*

Resolved for this stream by `--audit-dir`, which the conductor already supplies per orchestrator.md §Project-data bootstrap (*"Skills are root-agnostic; you supply concrete paths at dispatch"*). The resolver-wide question is **not** this stream's to fix — see open item 6.

## 3. Work packages

### WP-A6 — Correct ADR-019 D6's budget premise *(trivial) — ✅ landed with this plan*

Amend D6 to cite the post-remediation figure and restate the one-banner-per-turn rule on information-duplication grounds, with cost as the secondary reason. Amendment-history entry.

- **Gate:** review only; no CI surface.
- **Depends on:** nothing.
- **Why first:** same reasoning as [WP-T8](2026-07-27-tier-1-remediation-execution-plan.md) — the cheapest item in the plan, and the only one that stops a wrong premise propagating into later trades. Shipped in this document's own PR rather than queued, since leaving a superseded premise in a merged ADR costs more than the fix.

### WP-A1 — `RoutingRecord` schema + append-only ledger *(the durable half) — ✅ landed*

1. `specorigin/schemas/RoutingRecord.schema.yaml` — required `ts`, `route`, `session_id_source`; optional `session_id`; `route: governed` additionally requires `run_id`; `route: native` requires `reason`. `session_id_source` is required precisely because its `none` value is the informative case (DEC-2).
2. `specorigin/scripts/append-routing-ledger.ts` — schema-validate, then append with `O_APPEND`, modelled on [`append-integration-ledger.ts`](../../specorigin/scripts/append-integration-ledger.ts) minus the hash chain (ADR-019 §Implementation-notes: a session-scoped local file cannot make the tamper-evidence promise a chain implies).
3. Writes to `<audit-dir>/routing.jsonl` — **not** under `<run-dir>`; the audit dir resolves from the anchor with no run in play (§1).

- **Deliverables:** schema + script + a test asserting both required-field branches reject.
- **Gate:** `npm run ci` green; `validate:schemas` covers the new schema.
- **Depends on:** nothing — DEC-1/2/3 are all resolved (§2.3). The schema admits four classes with `degraded` reserved, and carries `session_id` (optional) + `session_id_source` (required).
- **Zero prompt surface.** This package costs nothing in Tier 1.
- **Landed 2026-07-27.** [`RoutingRecord.schema.yaml`](../../specorigin/schemas/RoutingRecord.schema.yaml) + [`append-routing-ledger.ts`](../../specorigin/scripts/append-routing-ledger.ts) + [`tests/routing-ledger.test.ts`](../../tests/routing-ledger.test.ts), wired into `npm run ci`. Four classes; `degraded` rejected. Every class's companion field enforced (`governed`→`run_id`, `standalone`→`skill`, `operational`→`command`, `native`→`reason`), the `reason` vocabulary closed to A2a's three cases, and **session identity resolved by the writer rather than accepted from input** — a record that could assert its own provenance would defeat recording the source at all. Every rejection is negative-tested; a validator shown only valid input is ADR-014's vacuous gate in a new file.
- **The test paid for itself immediately:** it caught an arg-parsing bug where an absent `--audit-dir` made `indexOf` return `-1`, and the filter then dropped index 0 — the record path itself. Every valid invocation without the flag was reporting a usage error.

### WP-A2a — Define the no-match branch *(the design work) — ✅ landed*

**The `native` decision point does not exist.** `orchestrator.md` §Picking-the-primary-planner is an 8-row table in which every row maps to a planner; nothing in the file describes declining to dispatch. Before anything can be instrumented, the doctrine has to answer a question the conductor currently never asks: **what makes a request not covered?**

That is the substantive design work in ADR-019, and it was hidden inside a package labelled *small* in the first revision of this plan. It is a doctrine addition to the most cost-sensitive file in the framework, and its byte cost is not the ~4 lines WP-A2 estimated.

- **Deliverables:** a no-match branch in §Picking-the-primary-planner + the rule for when the orchestrator declines rather than stretches a planner onto a poor fit.
- **Gate:** review; `validate:tier1-budget` recorded in the PR.
- **Depends on:** nothing — this is prose, and it was settled before A1 encodes the `reason` values.
- **Landed 2026-07-27:** §Declining-to-dispatch in `orchestrator.md` + a decline row in §Picking-the-primary-planner. Reason vocabulary fixed at `no-scope-match` / `not-artifact-work` / `framework-question` — WP-A1's schema encodes exactly these. Two admonitions carry the failure modes: *do not stretch a planner onto a poor fit*, *do not decline on size*. Cost: 193 → 209 lines (target 250), Tier 1 70.8 % → 72.1 %. **The recording sentence deliberately does not appear** — `append-routing-ledger.ts` does not exist yet, and an instruction to write to a script that is not there is the vacuous-instruction pattern this ADR exists to remove. It lands with A2b.
- **Watch for:** the failure mode is a branch so permissive that everything routes to a planner (attribution becomes decoration), or so eager that ordinary requests fall through (the framework looks narrower than it is).

### WP-A2b — Banner + derivation wiring *(small; the only Tier-1 cost in this plan) — ✅ landed*

1. `specorigin/templates/route-attribution.md` — the class table, the one-banner-per-turn rule, and the banner↔ledger co-write constraint. Included from `orchestrator.md` (the `path-tokens.md` / `path-discipline.md` pattern; `build.ts` expands the directive, no registration needed).
2. Wire derivation at the decision points that exist: post-approval dispatch (`governed`), `spor:*` commands (`operational`), and the WP-A2a branch (`native`). `standalone` per WP-A7; `degraded` deferred per DEC-1.

- **Gate:** CI green; `validate:tier1-budget` recorded in the PR; a test asserting a banner naming a `run_id` is not emitted when that run-dir is absent.
- **Depends on:** WP-A1 (nothing to co-write until the ledger exists) + WP-A2a (nothing to instrument until the branch exists).
- **Effect:** ~4 lines of Tier-1 prefix against 26,270 B headroom.
- **Landed 2026-07-28.** `templates/route-attribution.md` *(deleted — the model-facing surface was removed, not relocated)*, included by `orchestrator.md` **and by all nine `spor:*` commands** — `operational` turns are recorded by the command, not the conductor, because a command can be invoked without the conductor ever seeing it. WP-A3's promotion gate needs `operational` in the ledger, so deferring it would have blocked A3.

### WP-A8 — Turn indicator on every response *(the operator requirement)*  ·  ✅ **DONE** — mechanism replaced twice under live testing; record complete on all surfaces, live display Claude-CLI-only

**Scope correction, 2026-07-28.** The operator requirement is narrower and harder than this plan assumed: *an indicator on every response saying whether SpecOrigin or the host model handled the request — nothing more.* A2b delivered attribution **where the framework already was**, which is the minority of turns. Plain chat shows nothing.

A `UserPromptSubmit` hook is the only surface that reaches every turn. Verified 2026-07-28 that it exists **under the same name in both target runtimes** — Claude Code and VS Code agent mode share the lifecycle vocabulary — so this is the first entry in [`hooks.yaml`](../../specorigin/hooks.yaml) and needs no `runtime:` tag.

- **Deliverables:** `hook-turn-indicator.ts` *(deleted — superseded by [`hook-route-record.ts`](../../specorigin/scripts/hook-route-record.ts))*, the `hooks.yaml` declaration, [`Hooks.schema.yaml`](../../specorigin/schemas/Hooks.schema.yaml) (promised by the stub since Phase 0), hook synthesis in `build.ts`, and `tests/turn-indicator-hook.test.ts` *(deleted — superseded by [`tests/route-hooks.test.ts`](../../tests/route-hooks.test.ts))*.
- **Emission is asymmetric on purpose:** `.github/hooks/specorigin.json` is wholly generated; `.claude/settings.json` is **merged**, because it is shared with a hand-managed `permissions` block that a generated file would delete on the next build. Pinned by a test.
- **What it can and cannot promise.** `UserPromptSubmit` is observational — only `PreToolUse` can decide. So the instruction reaches every turn and **obedience is not guaranteed**. The injected default is `native`, making the failure direction under-claiming: a missed indicator reads as an ordinary answer, whereas a wrongly claimed `specorigin` would be ADR-014's vacuous gate at the turn layer.
- **Live testing, 2026-07-28 — the injected-instruction mechanism failed and was replaced.** Three tests, zero dependable indicators: Claude Code plain question (appeared, but after tool calls), Claude Code `spor:build` (nothing, though the emitted command file carries the instruction), Copilot (nothing). The instruction was verifiably delivered in at least two, so **delivery was never the problem; compliance was.** ADR-019 D3 had already said it — *a banner is a claim by a model* — and A8 had not applied that to the banner.
- **Replacement: a statusline the harness renders from the ledger** ([`statusline-route.ts`](../../specorigin/scripts/statusline-route.ts)), with no model involvement and therefore no compliance to fail. Trade: it sits in UI chrome rather than in the reply text. That is the honest cost of making it dependable.
- **The hook now writes a record unconditionally** on every turn (`reason: unclassified-at-submit`, superseded by a framework record for the same `turn_id`). This is what makes turn coverage complete rather than framework-only — and it is what reopens A3 and A5, which were demoted when coverage was partial.
- **One bug found and fixed:** the Copilot hook file used an invented shape (`{version, hooks:[{name,event,command}]}`) rather than the documented event map. VS Code silently ignored it, which is why Copilot showed nothing at all.
- **Asymmetry accepted and exposed** (ADR-001): VS Code agent mode has no statusline equivalent, so the dependable indicator is Claude-only and Copilot keeps the best-effort instruction. Tracked as [issue #4](https://github.com/promptware-works/SpecOrigin/issues/4).
- **Second mechanism change, 2026-07-28 — the model is out of the loop entirely.** The statusline fixed *display*, but the ledger still depended on the model calling the writer when instructed, which is the mechanism that had just failed. `PreToolUse` closes it: the harness already knows what it is about to invoke, so a `spor:*` command or a conductor/planner dispatch is **observed**, not announced. Two silent hooks (`--turn-open`, `--tool`), no stdout, no model involvement.
- **Everything model-facing was deleted:** the injected instruction (~165 tokens/turn, accumulating in the transcript), the banner template, its include in `orchestrator.md`, and its include in all nine `spor:*` commands. Measured: emitted orchestrator **33,087 → 32,081 B**; emitted `spor:build` **3,750 → 2,354 B** (−37 %), and the same for its eight siblings.
- **One line survives in the orchestrator**, because `run_id` is the single fact a `PreToolUse` hook cannot observe — it fires before the run exists, and `governed` is meaningless without the run it points at. So hooks record `operational` and the conductor upgrades to `governed` from its bootstrap, as a script call in a list of script calls it already makes.
- **Detection is deliberately narrow and negative-tested harder than positively:** reading a framework file, grepping it, a bash command mentioning `spor:`, a non-framework skill or subagent, and a skill merely *named* like one all record nothing. Over-detection is the dangerous direction — claiming SpecOrigin ran when it did not is ADR-014's vacuous gate at the turn layer.
- **Copilot gains more than expected:** `PreToolUse` exists there too, so the *record* is now complete on both runtimes. Only the live display is Claude-only, which narrows [#4](https://github.com/promptware-works/SpecOrigin/issues/4) from "attribution doesn't work on Copilot" to "the record is complete, the display is missing".
- **Live test 2, 2026-07-28 — the record works; the display does not appear where the operator works.** Records land correctly. The statusline does not render, and the cause is upstream, not ours: `statusLine` is honoured by the **terminal CLI** and **not by the VS Code extension** ([claude-code#55643](https://github.com/anthropics/claude-code/issues/55643)). Config, overrides, the script and the data were each eliminated first (credit: parallel session).
- **The asymmetry claim was wrong and is corrected.** `build.ts` called the statusline *"the only DEPENDABLE indicator surface we have"* and placed the split between Claude Code and Copilot. It runs **through Claude Code** — terminal vs IDE — so the dependable indicator is absent precisely where development happens. Corrected in `build.ts`, `statusline-route.ts`, the operator doctrine note and this plan. Tracked as [#5](https://github.com/promptware-works/SpecOrigin/issues/5).

  | Surface | Record | Live indicator |
  | --- | --- | --- |
  | Claude Code — terminal CLI | ✅ | ✅ |
  | Claude Code — VS Code extension | ✅ | ❌ upstream #55643 |
  | Copilot — VS Code agent mode | ✅ | ❌ no equivalent surface (#4) |

- **Path fragility fixed, and it mattered more than the display.** Every emitted command was relative, so from another CWD they died with `ERR_MODULE_NOT_FOUND` — for the hooks that means **records silently not written**, which is worse than a missing indicator. The scripts' own `try/catch` could not help: it lives in a module never loaded in that failure. Commands are now anchored with `cd "${CLAUDE_PROJECT_DIR:-.}" && …`.
- **Honest status of A8: the record half is delivered and complete on every surface; the display half is not deliverable on the operator's surface today.** Not a wording problem and not fixable from inside promptware — it waits on #55643 or an equivalent.
- **Not merged** pending a decision on the above.
- **Runtimes without a hook surface** (Cursor, Windsurf, plain API) degrade to framework-turn-only attribution — exposed per ADR-001, not hidden.

### WP-A3 — `spor:show routing` *(**re-prioritized twice** — and now the primary display) — ✅ landed*

**Reopened 2026-07-28.** A3 was demoted on the grounds that a grouped session view over *partial* turn coverage asserts a completeness it does not have. WP-A8's unconditional hook write removes that objection: every turn now leaves a record, so a session view is backed by complete coverage rather than by the governed subset. The reasoning that demoted it is the same reasoning that now promotes it.

Render the route history from `routing.jsonl` — grouped by `session_id` where present, a time-ordered stream where absent (DEC-2). Read-and-render on an existing command; no new command surface.

- **Gate:** a session containing `governed`, `operational` and `native` turns reconstructs from the ledger alone — **this is ADR-019's promotion gate**.
- **Depends on:** WP-A1.
- **Promoted a second time, 2026-07-28, for a worse reason than the first.** A3 first came back because A8's unconditional hook write made complete coverage real. It is now the **primary** display, because the live statusline renders only in the Claude Code terminal CLI — not in the VS Code extension ([claude-code#55643](https://github.com/anthropics/claude-code/issues/55643)) and not in Copilot. On both IDE surfaces this is the only attribution an operator ever sees.
- **Landed:** [`show-routing.ts`](../../specorigin/scripts/show-routing.ts) + `spor:show routing` + [`tests/show-routing.test.ts`](../../tests/show-routing.test.ts). Reconciles multi-record turns by specificity (`governed > standalone > operational > native`, with `unclassified-at-submit` below all), summarises SpecOrigin-vs-native counts, and **names its grouping source** — a stream with no session ids is labelled a stream, never presented as a session view.
- **It is after-the-fact, not live.** That is a real downgrade from the operator requirement and is stated as such rather than dressed up.

### WP-A4 — The honesty note *(ships with WP-A2b, not after) — ✅ landed*

A doctrine note in `docs/methodology/` stating plainly what the *absence* of a `native` banner does and does not prove. Covers three distinct absences, not one: the orchestrator was never loaded (case 3), the workspace is unanchored so nothing could be written (DEC-3), and `degraded` is unimplemented so a gapped run currently records as `governed` (DEC-1).

- **Depends on:** WP-A2b.
- **Why it is not optional and why it cannot lag:** ADR-019 names over-trust of the banner as its principal risk. Shipping the banner without the caveat manufactures exactly the false confidence the ADR exists to remove, and the window between the two is when it forms.
- **Landed 2026-07-28** in the same PR as A2b: [`docs/methodology/route-attribution.md`](../methodology/route-attribution.md), indexed under a new *Operator doctrine* section in the methodology README. Names the three absences separately and flags the `degraded` gap as the sharpest limitation — the one case where the signal is **present and overstated** rather than merely missing.

### WP-A7 — `standalone` on the plugin channel *(decide, then build) — ✅ decided: reclassify*

ADR-019 D2 places `standalone` in the recordable column. The build target disagrees: [`build-plugin.ts`](../../specorigin/scripts/build-plugin.ts) emits `dist/plugin/spor/` as **standalone skills only — no orchestrator, no scripts** — so on the pack's own channel neither the recorder nor the writer is present. 37 skills carry `standalone: true`.

Two honest resolutions:

- **Ship the writer.** Add `append-routing-ledger.ts` + the schema to the pack and have standalone skill bodies append their own record. Records the dominant path, at the cost of a second write mechanism and a larger pack.
- **Reclassify.** `standalone` is recordable when the orchestrator dispatches it and case-3 otherwise; ADR-019 D2's table gains the split. Free, and narrows what the ledger claims.

- **Depends on:** WP-A1. **Blocks nothing** — WP-A2b ships the other classes regardless.
- **Recommendation: reclassify first, ship the writer only if plugin-channel attribution proves to matter.** The pack exists to be a low-friction funnel (ADR-010 D6); putting the audit apparatus in it works against that, and D2 already admits an unreportable case rather than pretending otherwise.
- **Decided 2026-07-28: reclassify.** ADR-019 D2 gains a `standalone` split, and the analysis turned out sharper than this entry assumed — the class is not merely *hard* to record, it describes a situation that is **mostly unobservable by construction**. Under an approved plan the skill is `governed` and `standalone` never arises; from the pack nothing can record it; only a direct invocation inside a full workspace is recordable at all.
- **Verified while deciding:** the pack is `README.md` + **37** standalone skills, no orchestrator, no scripts. (The on-disk pack was stale at 34 — `dist/plugin` is built by `build:plugin`, not `build`. Rebuilt; the three missing were `dev/emit-agent-definition`, `dev/emit-prompt`, `ux/conversation-design`.)
- **One row deliberately left unbuilt:** direct invocation *should* be observable by `PreToolUse`, but the tool shape is unverified, and this stream has been wrong three times about harness surfaces it assumed rather than measured. It gets built from a captured payload, not from a guess.
- **Stated for operators:** a `standalone` row is something you will not see, and its absence is not evidence that no advisory skill ran — recorded in `docs/methodology/route-attribution.md`.

### WP-A5 — Native-demand read surface *(⏸ **deferred** — blocked on a design question, not on effort)*

`route: native` records carry `intent_summary` from WP-A1 onward. This package adds the read side — an aggregation over the ledger surfacing recurring unmatched intents as ADR-017 input.

- **Depends on:** WP-A1 (the data accrues from A1 regardless; only the reading is deferred).
- **Deferred 2026-07-28, with the blocker named.** A5 reads `intent_summary` from `native` records — and **nothing writes it.** The hooks deliberately do not capture prompt text: `hook-route-record.ts` reads the payload and does not reflect it, so the operator's prompt never enters the ledger. Building the read side first would render a column that is always empty.
- **What has to be decided before it is work:** *which part of an operator's prompt may a durable, append-only ledger retain?* That is a privacy-and-retention question, not an implementation one — the ledger has no rotation policy either (open item 1), so anything written there persists indefinitely. Deferring is the honest position until both are settled together.
- **Explicitly not in scope:** auto-proposing skills. ADR-019 D5 and ADR-019 §Alternatives-F both reject it — a mechanism that manufactures candidates from repetition generates the catalog bloat ADR-017 exists to stop.

## 4. Consequence inventory

| Change | Consequence | Where stated |
| --- | --- | --- |
| Banner ships (A2b) | operators will read banner-absence as governance-presence | ADR-019 §Negative — **the principal risk**; WP-A4 is the only counterweight |
| Ledger ships (A1) | a file accrues per turn indefinitely; no rotation designed | **not in the ADR** — see §6 |
| Four classes, not five (DEC-1) | a run with unsatisfied soft edges records as `governed` until ADR-014 lands — **a gapped run reading as a clean one**, at the turn layer | **not in the ADR**; WP-A4 must name it |
| No-match branch authored (A2a) | the framework's declared coverage becomes explicit and therefore arguable | **not in the ADR** — it assumes the branch exists |
| `session_id_source` recorded (A1) | the ledger states runtime capability, not just routing — a Copilot stream stops reading as a Claude session | **not in the ADR**; DEC-2 |

## 5. Priority against the rest of the open work

This stream is **smaller and less urgent** than the planning-effort work ([ADR-015](../decisions/ADR-015-planning-effort.md) / `WP-E*`), which addresses a measured 23-action / 13.6 M-token plan. ADR-019 has no measured cost attached; it fixes a correctness and legibility defect that will get more expensive, not more painful, with time.

Within that: **WP-A1 + WP-A2b + WP-A4 is the highest value-per-hour across both ADR plans** — it closes a defect an operator meets on every turn — but the first revision's *"roughly a day, no dependencies outside itself"* was wrong on both counts. It is preceded by **WP-A2a, which is design work rather than instrumentation**. Call it a day of building behind an afternoon of deciding.

**Order: ~~WP-A2a~~ → ~~WP-A1~~ → ~~WP-A2b + WP-A4~~ → WP-A8 → (A3 / A7 / A5, all optional).**

**A8 is the operator requirement; A5 and A7 are not.** Demand aggregation and plugin-channel coverage serve an auditor, not the question *"did SpecOrigin handle this?"*. They stay below the line.

**A3 came back above it.** Not because the requirement changed, but because A8's unconditional record write made A3's premise true — see A3.

**A3 must not precede A8.** A session view asserts a container — *"here is session X"* — and over partial turn coverage it silently omits every turn the framework never saw. That is the most confident-looking wrong artifact available in this design: a page reading as a complete session record while recording only the governed parts of one. A flat stream makes no such claim; a grouped view does. A2a precedes A1 because the branch defines the `reason` values the schema encodes.

## 6. Open items

1. **Ledger rotation is undesigned** — but it does **not** gate anything, contrary to this plan's first revision. That entry claimed rotation had to be decided before WP-A1 *"since the file format is the thing that gets locked in"*. **That coupling does not exist here.** With no hash chain each line is self-contained, so rotation is a rename — the same operation [`IntegrationLedgerEntry.schema.yaml`](../../specorigin/schemas/IntegrationLedgerEntry.schema.yaml) already documents (*"Rotation, when needed, is by renaming to a dated sibling"*), and there it is harder, because rotating a chained ledger splits a chain. Still worth designing: `routing.jsonl` accrues per *turn*, not per external write. Just not first.
2. **Does `run.lock.json` reference the routing record?** ADR-019 says records citing a `run_id` inherit that run's chain, which is a claim about direction — the lock does not point at the ledger. If an auditor should be able to go lock → routing, that is an unstated requirement.
3. ~~**Can prompt-side code read a harness session id?**~~ **Closed 2026-07-27 — yes.** `CLAUDE_CODE_SESSION_ID` is in the environment of any bash subprocess and matches the session transcript's basename; no hook needed. See DEC-2.
4. ~~**ADR-019 needs an amendment once DEC-1 lands.**~~ **Closed 2026-07-27** — D1 amended to ship four classes and reserve `degraded`, with the accepted cost named. *(D3's "session-scoped" survived DEC-2 unchanged, so no further amendment is owed.)*
5. **An unanchored target writes into the framework repo.** `resolveRoots()`'s embedded fallback resolves to `<framework-root>/spor/audit` for any workspace without a `.specorigin/` anchor, contradicting ADR-010 §Consequences. Pinned by an assertion in `tests/routing-ledger.test.ts` so a fix is visible from here, but the fix belongs to the resolver and affects every caller, not just this ledger. **Found during WP-A1; not introduced by it.**
6. **`validate-tier1-budget.ts` measures the wrong file.** It sizes the **canonical** `orchestrator.md` (30,492 B) while the runtime loads the **emitted** one (33,087 B) — the difference is every `<!-- include: -->` the build expands. The Tier-1 prefix is therefore understated by ~2.6 KB for the orchestrator alone, and the gap grows with each include. Reported total 72.2 %; true figure ≈ 75.1 %. Still well inside budget, so this is not urgent — but it is the same shape as [ADR-018](../decisions/ADR-018-tier-1-membership.md) D5's own finding (*the budget gate checks size, not membership*), one level over: here it checks the size of a file that is not the one billed. Pre-existing — includes predate this stream. Touches ADR-005/ADR-018 measured claims, so it wants its own change.
7. **Does a subagent inherit `CLAUDE_CODE_SESSION_ID`?** Still untested — WP-A1 shipped without it, since the schema is agnostic (`session_id` is a string either way) and the question only affects how WP-A3 *groups*. If subagents receive distinct ids, a governed run's records fragment across several apparent sessions and the grouping is worse than absent. One dispatch settles it; do it before WP-A3.

## Amendment history

| Date | Change |
| --- | --- |
| 2026-07-28 | **Display gap located upstream; asymmetry claim corrected.** Second live test: records land, statusline does not render. Cause is not ours — `statusLine` is honoured by the terminal CLI and not by the VS Code extension ([claude-code#55643](https://github.com/anthropics/claude-code/issues/55643)); config, overrides, script and data were eliminated first. **The asymmetry runs through Claude Code, not between Claude Code and Copilot**, so the dependable indicator is absent exactly where development happens — corrected in four places that claimed otherwise, and filed as [#5](https://github.com/promptware-works/SpecOrigin/issues/5). Separately fixed a real fragility found while diagnosing: every emitted command was relative and died from another CWD, which for the hooks meant records silently not written; now anchored to `CLAUDE_PROJECT_DIR`. A8's record half is complete on every surface; its display half is not deliverable on the operator's surface today. |
| 2026-07-28 | **Model removed from attribution entirely.** The statusline had fixed display, but the ledger still relied on the model calling the writer when instructed — the same mechanism that had just failed live. Replaced with a `PreToolUse` hook that **observes** invocations instead: the harness already knows what it is about to run. Deleted the injected instruction (~165 tokens/turn, accumulating), the banner template, and its includes in `orchestrator.md` and all nine `spor:*` commands — emitted orchestrator 33,087 → 32,081 B, emitted `spor:build` 3,750 → 2,354 B. One orchestrator line kept: `run_id` is the only fact `PreToolUse` cannot observe. Detection negative-tested against seven near-misses, because over-claiming is the dangerous direction. `PreToolUse` exists on Copilot too, so the record is now complete on both runtimes and only the display is asymmetric. |
| 2026-07-28 | **WP-A8's mechanism replaced after live testing; A3 re-prioritized.** The injected instruction failed on both runtimes (3 tests, 0 dependable indicators) while being verifiably delivered — compliance, not delivery. Replaced by a **statusline rendered by the harness from the ledger**, and the hook now **writes a record unconditionally on every turn**, which completes turn coverage and thereby restores A3's premise. Wording changed to `[SpecOrigin]` / `[Native AI]`. One real bug fixed: the Copilot hook file used an invented shape and VS Code silently ignored it. Runtime asymmetry accepted and exposed ([#4](https://github.com/promptware-works/SpecOrigin/issues/4)) — the dependable indicator is Claude-only. Also cleaned up a mistake of this stream's own making: test fixtures had been written into the repo's real `routing.jsonl` and committed; the file is now untracked, git-ignored, and both tests are sandboxed so no test can reach it. |
| 2026-07-28 | **Scope corrected to the operator requirement; WP-A8 added.** The requirement is an indicator on every response — SpecOrigin or native, nothing more. A2b delivered attribution only where the framework already was. A `UserPromptSubmit` hook is the only surface reaching every turn, and it exists under the same name in **both** target runtimes, so it lands as the first `runtime: both` entry in the `hooks.yaml` mechanism ADR-001 designed and never exercised. A3/A5/A7 demoted below the line as auditor features, with A3 explicitly sequenced after A8 (a grouped session view over partial coverage asserts a completeness it does not have). |
| 2026-07-28 | **WP-A2b + WP-A4 landed — the stream's first operator-visible output.** Banner template included by the orchestrator and all nine `spor:*` commands (`operational` is recorded by the command, since a command can run without the conductor). Honesty note published and indexed. One finding: **`validate-tier1-budget.ts` sizes the canonical orchestrator, not the emitted one**, so it understates the real prefix by every expanded include — ~2.6 KB today, 72.2 % reported against ≈ 75.1 % actual. Recorded as open item 6; pre-existing, and it touches ADR-005/ADR-018 measured claims. |
| 2026-07-27 | **WP-A1 landed; DEC-3's premise corrected.** Schema, writer and test shipped with every rejection negative-tested. Two findings: the test immediately caught an arg-parsing bug that broke every invocation without `--audit-dir`, and **DEC-3 was wrong** — `resolveRoots()` does not return null for an unanchored workspace, it falls back to embedded mode with the framework repo as the workspace, so a separated target omitting `--audit-dir` writes project data into the framework repo against ADR-010 §Consequences. Recorded as open item 5; the resolver-wide fix is out of scope. Also re-scoped the rotation open item: with no hash chain, rotation is a rename and never gated the format. |
| 2026-07-27 | **DEC-1 resolved and WP-A2a landed.** The schema ships four classes with `degraded` reserved (ADR-014 unimplemented), so nothing gates WP-A1. `orchestrator.md` gains §Declining-to-dispatch — the `native` decision point that did not previously exist — fixing the reason vocabulary WP-A1's schema will encode. |
| 2026-07-27 | **Split from the combined attribution + placement plan.** The combined document opened by admitting the two streams *"share no mechanism and can ship independently, in either order, by different hands"*, and three consecutive revisions touched only the attribution half — so every placement reader was being walked through diffs that were not theirs. Content unchanged by the split; section numbering and cross-references renumbered. The placement stream is now [`2026-07-27-artifact-placement-execution-plan.md`](2026-07-27-artifact-placement-execution-plan.md). |
| 2026-07-27 | **DEC-2 extended across runtimes.** Claude Code is the only target that offers a session id; Copilot agent mode offers no env var identifying the caller as an agent at all (open upstream requests), Copilot CLI none documented, the cloud coding agent has `GITHUB_RUN_ID`, and the stdio MCP adapter has none. Resolution becomes an ordered probe (`CLAUDE_CODE_SESSION_ID` → `GITHUB_RUN_ID` → none) plus a **required `session_id_source`** field — without it a Copilot stream and a Claude session are indistinguishable in the ledger while meaning different things, which is ADR-019's own defect one level down. Exposing the asymmetry rather than hiding it follows [ADR-001](../decisions/ADR-001-specorigin-architecture.md)'s existing rule for hook-lifecycle differences (`runtime: copilot-only` tags in [`hooks.yaml`](../../specorigin/hooks.yaml)). Also records an inversion: the per-process-id rejection is scoped to hosts where a process spans many sessions, and does **not** apply to a stdio MCP server, where the process *is* the session boundary. |
| 2026-07-27 | **DEC-2 resolved; the session-id open item closed.** The blocker was assumed, not verified — and it does not exist: `CLAUDE_CODE_SESSION_ID` is readable from any bash subprocess and matches the session transcript's basename, so no harness hook is needed for session grouping. Resolution is a hybrid neither original option offered: `session_id` optional, populated from the harness where present, degrading to a time-ordered stream where absent — which keeps runtime-neutrality ([ADR-001](../decisions/ADR-001-specorigin-architecture.md)) intact for Copilot. WP-A1 and WP-A3 no longer depend on DEC-2; ADR-019 D3's *"session-scoped"* survives unchanged, so the amendment open item narrows to DEC-1 alone. |
| 2026-07-27 | **Revised against the code.** A pre-implementation check of ADR-019's assumptions found four wrong (§1 table): `degraded` has no source (ADR-014 unimplemented), no session concept exists anywhere in the framework, the `native` decision point does not exist in `orchestrator.md` (WP-A2 claimed *"four existing decision points"*; one exists), and `standalone` is largely case-3 because the plugin pack ships no orchestrator and no scripts. Added §2.3 (DEC-1/2/3 — decisions that pin the record format), split WP-A2 into **A2a** (author the no-match branch — design work, not instrumentation, and the item the first revision mislabelled *small*) and **A2b** (wiring), added **WP-A7** (plugin-channel `standalone`), re-scoped WP-A4 to name three distinct absences rather than one, and corrected the priority section's *"roughly a day, no dependencies outside itself"*. |
| 2026-07-27 | Authored (as the attribution half of the combined plan). Carries ADR-019's Adoption plan as `WP-A*`. |
