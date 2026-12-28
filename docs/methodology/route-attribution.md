# Route attribution — what the banner proves, and what it does not

SpecOrigin announces what answered each turn, and records it to `<audit-dir>/routing.jsonl`. This note states the limits of that signal.

**Read this before treating attribution as an audit control.** A transparency feature that is trusted further than it can carry manufactures exactly the false confidence it was built to remove — which is the failure ADR-014 found in the security gates and [ADR-019](../decisions/ADR-019-route-attribution.md) exists to avoid repeating one layer up.

## What it does prove

**The indicator is observed, not claimed.** Two silent hooks record what the harness already knows — that a turn began, and that a `spor:*` command or a conductor/planner dispatch was actually invoked — and the statusline renders the result. No model decides what to display, so there is no compliance to fail and no wording to drift.

That is a change from the first implementation, which asked the model to announce its own route. It did not hold: across two runtimes the indicator arrived late, or not at all, while the instruction was verifiably delivered. The lesson is [ADR-019](../decisions/ADR-019-route-attribution.md) D3's own — *a banner is a claim by a model* — and it now applies to the banner as well as to the ledger.

The ledger is the durable half. Scrollback is lost; `routing.jsonl` is not. `spor:show --routing` reconstructs the history offline, and it is the artifact to hand an auditor — not a screenshot.

## Three absences, and none of them means "governed"

The inference the ledger supports is **a turn with no record was not routed by the framework.** It is one-directional, and three different situations produce a missing record. They are not interchangeable.

### 1. The orchestrator was never in the loop

If SpecOrigin's orchestrator was not part of the request — plain conversation, a bare plugin-pack skill invocation, a session where the framework was never addressed — nothing framework-side ran, so nothing recorded. **No banner appeared, and none could have.**

This is structural, not a defect: SpecOrigin is promptware executed by a harness, and it cannot report on turns it never saw. Closing it requires a harness-level hook (Claude Code `UserPromptSubmit` or equivalent), deferred and named in ADR-019's adoption plan.

**Practical consequence: the absence of a `native` banner is not evidence of governance.** It is evidence of nothing at all. Only a *present* banner carries information.

### 2. The live display exists on one surface out of three

The **record** is complete everywhere. `UserPromptSubmit` and `PreToolUse` exist in Claude Code and VS Code agent mode alike, so every turn is captured on every surface and `spor:show --routing` reconstructs the history regardless.

**The live indicator is not.** It is rendered by `statusLine`, and that is narrower than "Claude Code":

| Surface | Record | Live indicator |
| --- | --- | --- |
| Claude Code — terminal CLI | ✅ | ✅ |
| Claude Code — VS Code extension | ✅ | ❌ `statusLine` not honoured ([claude-code#55643](https://github.com/anthropics/claude-code/issues/55643)) |
| Copilot — VS Code agent mode | ✅ | ❌ no equivalent surface ([#4](https://github.com/promptware-works/SpecOrigin/issues/4)) |

**So if you develop in an IDE, you will see no indicator at all** — and that blankness means *"this surface cannot display it"*, not *"nothing ran"*. Check the ledger instead.

This is the least comfortable limitation in this note, because it is the one where the mechanism works perfectly and the surface simply is not there. Per [ADR-001](../decisions/ADR-001-specorigin-architecture.md) §Runtime-Neutrality it is exposed rather than papered over.

### 3. The workspace has no anchor

Records go to the audit dir under the `.specorigin/` anchor. A separated target that does not receive an explicit `--audit-dir` resolves to the framework repo's own audit dir instead — so records may exist, but not where the target's evidence lives. See open item 5 in the [route-attribution execution plan](../design/2026-07-27-route-attribution-execution-plan.md); this is a resolver-wide issue, not specific to routing.

If you are auditing a target repo and its `routing.jsonl` is empty, check that the workspace is anchored (`spor:init`) before concluding that nothing was routed.

### 4. `degraded` is not yet emitted

ADR-019 defines five route classes. **The schema currently admits four.** `degraded` — a governed run whose `mode: prefer` inputs were unsatisfied — derives from [ADR-014](../decisions/ADR-014-dependency-modes-and-coverage.md)'s coverage verdict, and ADR-014 is Draft with nothing implemented.

Until it lands, **a run with unsatisfied soft edges records as `governed`.** A gapped run reads as a clean one at the turn layer.

This is the sharpest limitation in this note, because it is the one where the signal is *present and overstated* rather than merely absent. It is accepted knowingly and for a bounded period; `degraded` joins the enum in the same work package that lands the coverage value. Until then, treat `governed` as *"the envelope ran"*, not as *"the envelope ran with complete inputs"* — the artifact-level coverage record remains the authority on that.

### 5. `standalone` is a row you will not see

The framework declares a `standalone` class for advisory skills running outside the envelope. **Nothing currently emits it**, and mostly cannot:

- Under an approved plan, such a skill is dispatched inside the envelope and records as `governed` — `standalone` never arises.
- From the **plugin pack**, which is how these skills are usually reached, nothing can record: the pack ships skills only, with no orchestrator and no scripts.
- A direct invocation inside a full workspace is recordable in principle, and is deliberately not built yet — see [ADR-019](../decisions/ADR-019-route-attribution.md) D2.

**So the absence of `standalone` rows is not evidence that no advisory skill ran.** If you use the plugin pack, treat its work as unattributed by construction: it carries the methodology and none of the envelope, which is what `standalone` means in the first place.

## `governed` is not the only SpecOrigin class

Three of the classes are SpecOrigin, and they do not carry the same governance:

| Class | Governance |
| --- | --- |
| `governed` | full envelope — plan, approval, gates, run-lock |
| `standalone` | **advisory** — a `standalone: true` skill outside the envelope; governance checks downgraded ([ADR-010](../decisions/ADR-010-operation-modes.md) D5) |
| `operational` | none applicable — framework tooling, no methodology |

A reader who collapses these into *"SpecOrigin ran"* has discarded the distinction the attribution exists to preserve. Advisory output is not governed output.

## What to do with a `native` turn

Nothing is wrong. `native` means the request fell outside what the framework covers, and answering it directly was correct — [`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Declining to dispatch prefers a direct answer over stretching a planner onto a poor fit.

The record carries `intent_summary`, and recurring entries are demand for a skill that does not exist. That is roadmap input, read against [ADR-017](../decisions/ADR-017-skill-admission-rule.md)'s admission clauses — **not** an automatic case for authoring one. A mechanism that manufactures skill candidates from repetition is a direct generator of the catalog bloat ADR-017 exists to stop.
