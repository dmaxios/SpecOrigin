# ADR-005: Prompt-cache strategy for orchestrator + planner + skill dispatch

- **Status:** Draft
- **Date:** 2026-05-11
- **Deciders:** Project author (SpecOrigin)
- **Supersedes:** —
- **Superseded by:** —
- **Revised by:** [ADR-018](ADR-018-tier-1-membership.md) — **the profile lines of the Tier-1 diagram only.** The three-tier structure, invalidation doctrine, and cache-key construction stand unchanged, **and so does the manifest line**: this ADR's `• cross-scope MANIFEST.md (planners + scope summary lines)` is *correct as written*, and the 157-row catalog now loaded is drift from it. Restoring that is conformance work, not a revision (ADR-018 D1). §Alternatives-C's *"200–400 lines"* sizing of Tier 1 has been exceeded 5–6×. **Both land before this ADR's Phase-1 gate (step 5) fires**, so the ≥ 30 % measurement runs against the corrected prefix rather than one about to be halved.
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Design-Principles-Reference (performance principle); [ADR-002](ADR-002-mcp-migration-scope.md) (runtime contract); [ADR-003](ADR-003-scripting-language.md) (TypeScript scripting); [ADR-004](ADR-004-profiles.md) (profile composition); [`docs/design/MEASUREMENT.md`](../design/MEASUREMENT.md)

## Context

SpecOrigin's architecture splits cognition into three roles — meta-orchestrator, scope-planner, skill — and explicitly claims the split **pays for itself in tokens**: the Phase 1 measurement floor is ≥ 30 % token savings versus a state-machine baseline, net of planner-envelope cost.

That claim depends entirely on **prompt-prefix reuse across the many model invocations a single run produces**:

- A cross-scope `re/ → arch/ → dev/ → qa/ → ux/ → pm/` run invokes the meta-orchestrator once + 5–7 scope-planners + N skill dispatches (often N > 20 once decomposition + per-component skills fire). Each invocation re-sends a system prompt.
- Without caching, the *stable prefix* (meta body + cross-scope manifest + project.yaml + merged effective profiles) is re-billed at full token rate on every invocation.
- With provider-side prompt caching (`cache_control` breakpoints in the Anthropic API; analogous mechanisms in other runtimes), a cached prefix is read at ~10 % of the fresh-token rate — a 10× saving on the stable portion of every call.

Without an explicit, repo-level **cache strategy**:

1. Measurement is meaningless. The Phase 1 30 % gate could be flattered (or invalidated) by happenstance caching the runtime did under the covers.
2. The architecture's information surface drifts. A contributor adding a new planner or skill has no doctrine telling them which content is **stable** (load-bearing, cache-eligible) and which is **dynamic** (per-run, must not be cached).
3. Cache invalidation becomes hand-wavy. The framework cannot reason about *when* a project.yaml edit, a profile update, or a skill-spec change should invalidate which tier of cached prefix.

This ADR establishes the cache-strategy doctrine that **pins what's stable** at three nested boundaries, names invalidation rules, and locks the runtime instrumentation that Phase 1 measurement will verify.

## Decision

SpecOrigin adopts a **three-tier nested prompt-cache strategy**: content is classified by how often it may change, and each tier boundary marks the position where the next, less-stable tier begins.

**How a boundary is realised depends on the execution path, and only one path can place a literal breakpoint** — see §Runtime-mapping. On harness-resident paths (Claude Code, Copilot — everything the product runs) the boundaries are a **stability-and-ordering discipline** enforced by the size and membership gates; the framework does not build the request and cannot place `cache_control`. On the direct-API measurement arm the boundaries are instantiated as actual `cache_control: { type: "ephemeral" }` breakpoints. *(Clarified 2026-07-27; the tier structure below is unchanged.)*

```
┌─────────────────────────────────────────────────────────────────┐
│ Tier 1 — RUN-STABLE (one cache, reused by every invocation)     │
│ ─────────────────────────────────────────────────────────────── │
│ • meta-orchestrator body                                        │
│ • cross-scope MANIFEST.md (planners + scope summary lines)      │
│ • specorigin/configs/project.yaml (resolved at run start)      │
│ • industry-profile-effective.json (when pinned)                 │
│ • tech-profile-effective.json (when pinned)                     │
│ • delivery-profile-effective.json (when pinned)                 │
│ • configs/specorigin.yaml (framework defaults)                  │
├─────────────────────────────────────────────────────────────────┤  ← breakpoint
│ Tier 2 — PLANNER-STABLE (one cache per scope-planner per run)   │
│ ─────────────────────────────────────────────────────────────── │
│ • scope-planner body (e.g. re/planner.md)                       │
│ • per-scope manifest slice (e.g. specorigin/skills/re/MANIFEST.md) │
├─────────────────────────────────────────────────────────────────┤  ← breakpoint
│ Tier 3 — SKILL-STABLE (one cache per skill per run)             │
│ ─────────────────────────────────────────────────────────────── │
│ • SKILL.md body                                                 │
│ • shared skill templates (path-discipline, methodology-pointer) │
├─────────────────────────────────────────────────────────────────┤  ← breakpoint
│ DYNAMIC (per-invocation; never cached)                          │
│ ─────────────────────────────────────────────────────────────── │
│ • user goal + prior PlannerOutput context                       │
│ • per-action parameters                                         │
│ • working state references from .specorigin/state/runs/<run-id>/             │
│ • conversation history                                          │
└─────────────────────────────────────────────────────────────────┘
```

The `← breakpoint` markers denote **tier boundaries** — the positions where stability changes. They are realised as literal `cache_control` breakpoints only on the direct-API measurement arm; on harness-resident paths they mark where content ordering must change hands, and the harness does its own prefix matching. See §Runtime-mapping.

### Why three tiers rather than one or two

| Tier | Reuse pattern in a typical run                                                | What you'd lose without this boundary                                              |
| ---- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 1    | Every model call in the run (∼20–50× for a full SDLC pass)                    | Re-billing the manifest + project.yaml + profiles on every planner and skill call. |
| 2    | Every consultation + every action emitted by that planner (typically 3–10× per planner per run) | Re-billing the planner body on every consultation round (`re/planner` consulted from `arch/`, `qa/`, `pm/`). |
| 3    | Every parallel replica of a partitioned skill (typically 1–8× per skill)      | Re-billing the SKILL.md when the orchestrator fans out to N replicas on N input slices. |

Three tiers is the minimum that captures the actual reuse curves the architecture produces. A single tier collapses tier 2 + 3 reuse into tier 1 misses; two tiers (run-stable + dynamic) loses per-skill replica reuse.

### What stays uncached

- **User goal + conversation history.** Per-run by definition.
- **PlannerOutput action lists.** Per-run; passed by reference into dispatch context.
- **Per-action `parameters`** (paths, run-id, target-granularity, etc.). Per-run.
- **Working state in `.specorigin/state/runs/<run-id>/`.** Per-run by construction.
- **Tool-call results during dispatch.** Per-invocation.

### Cache invalidation triggers

Each tier's cache key includes a content hash of its constituent files; any change invalidates that tier and forces a cold read on the next invocation. Per Anthropic's caching semantics, breakpoints have a 5-minute TTL — runs longer than 5 minutes between matched-prefix calls also pay cold reads. The architecture is robust to this (it's a token cost, not a correctness issue).

| Change                                            | Tier invalidated | Effect on next run                                                 |
| ------------------------------------------------- | ---------------- | ------------------------------------------------------------------ |
| `specorigin/meta/meta-orchestrator.md` edit      | Tier 1           | All planner + skill calls re-cache Tier 1 once each.                |
| `specorigin/skills/MANIFEST.md` edit             | Tier 1           | Same as above.                                                      |
| `specorigin/configs/project.yaml` edit            | Tier 1           | Same as above. (Includes profile pinning changes.)                  |
| Industry / tech / delivery profile content edit    | Tier 1           | The merged effective-profile changes → Tier 1 invalidates.          |
| `specorigin/planners/<scope>.planner.md` edit    | Tier 2 for that planner | Only that planner's cache resets; siblings unaffected.        |
| `specorigin/skills/<scope>/MANIFEST.md` slice edit | Tier 2 for that planner | Same.                                                       |
| `specorigin/skills/<scope>/<skill>/SKILL.md` edit | Tier 3 for that skill | Only that skill's cache resets.                              |
| Shared skill template change (per ADR-004 R4 future item) | Tier 3 for every skill that includes the template | Wide impact; rare. |

### Runtime mapping

The cache strategy is **conceptually runtime-neutral**, but how a tier is *realised* differs by execution path — and the distinction is load-bearing enough that getting it wrong invites building a component that has nowhere to attach. *(Corrected 2026-07-27; see Amendment history.)*

**On harness-resident paths — Claude Code and Copilot Agent Mode, i.e. every path the product actually runs — the tier assignment is a stability-and-ordering discipline, not a `cache_control` configuration.** `cache_control` is an API-request construct, and SpecOrigin never builds the request: it is promptware (an orchestrator agent definition plus `SKILL.md` files) executed by a harness that owns the `system` / `messages` array and applies its own caching. There is no position in which the framework could place a breakpoint.

What the framework controls is what prefix-match caching actually rewards: **which content is stable, and what sits before what.** The tiers classify exactly that — run-stable, planner-stable, skill-stable, dynamic — and two mechanisms enforce it:

| Mechanism | Asserts |
| --- | --- |
| [`validate-tier1-budget.ts`](../../specorigin/scripts/validate-tier1-budget.ts) | the run-stable set's **size** |
| Membership conformance test ([ADR-018](ADR-018-tier-1-membership.md) D5) | the run-stable set's **membership** |

**On the direct-API measurement arm** — [`measurement/baseline/run.ts`](../../measurement/baseline/run.ts), which does build requests via `@anthropic-ai/sdk` — explicit `cache_control: { type: "ephemeral" }` breakpoints are placed directly. This is the only surface in the repository where the tier diagram's breakpoint positions are literally instantiated, and it currently implements the **baseline arm only**.

Consequently there is **no assembler**, and none is required. Should SpecOrigin ever ship a headless / direct-API runner, that runner would need one; no ADR proposes such a mode today.

### Cache-key construction

Tier cache keys are derived from a content hash (SHA-256 over the concatenated file contents in that tier's set, in stable sorted order). Implementation lives in [`measurement/baseline/cache.ts`](../../measurement/baseline/) (authored as part of R2 implementation). Hash collisions are not a concern at the scale we operate; mismatches always fall back to cold reads (correctness preserved).

## Implementation notes

The strategy ships in two pieces:

1. **Resolution-summary extension.** `resolve-project-profiles.ts` already writes a resolution summary at run-start. R2 extends it with a `cache_boundaries` field: paths + content hashes for each tier. The meta-orchestrator reads this once and threads tier-1 + tier-2 references into every dispatch.

2. **Measurement instrumentation.** `measurement/baseline/run.ts` is extended with:
   - A pre-pass that constructs the three-tier system message and records per-tier byte/token counts.
   - Per-invocation telemetry that distinguishes cache-hit reads from cold reads.
   - Phase 1 verdict: ≥ 30 % savings *net of planner envelopes*, with cache hits accounted for. Without cache instrumentation, the Phase 1 numbers are an upper bound, not a verdict.

Per-scope MANIFEST slices (a separate R2 item) are required for Tier 2 to be reusable; until that lands, Tier 2 reduces to the planner body alone (still a real saving, but smaller).

## Alternatives considered

### A. Single system block (no nesting)

Cache the meta + manifest + project.yaml + profiles + planner bodies + skill bodies as one big stable block.

**Rejected.** This collapses to "no Tier 2 / Tier 3" because a single block is invalidated when *any* of its constituent files changes. In practice, editing a single SKILL.md would invalidate the cache for every other skill in the same block — defeating the per-skill reuse Tier 3 captures. The savings on a steady-state run would look similar, but during active development (where files change often), the cache hit rate would collapse.

### B. No explicit strategy (rely on provider defaults)

Send the same system message structure on every call and let the runtime detect prefix reuse.

**Rejected.** Two problems: (1) Measurement validity — without controlled cache boundaries, Phase 1 numbers can't be reproduced or attributed. (2) Doctrinal silence — contributors have no guidance on where stability matters; the architecture's "stable surfaces" become accidental rather than designed.

### C. Per-skill caching only (Tier 3 alone)

Cache SKILL.md bodies; treat everything else as dynamic.

**Rejected.** Misses the largest savings. Tier 1 content (meta + manifest + profiles, typically 200–400 lines) is reused on every model call in a run; not caching it costs most of the architecture's intended token savings.

### D. Inline cache-strategy in MEASUREMENT.md

Treat caching as a measurement-protocol concern; don't elevate to an ADR.

**Rejected.** Cache boundaries are architectural — they decide what's stable vs. dynamic in the information surface, and that propagates across every part of the codebase that adds, edits, or partitions content. MEASUREMENT.md cross-references this ADR rather than duplicating the doctrine.

## Consequences

### Positive

- **Measurement validity.** Phase 1 numbers are reproducible and attributable: cache-hit accounting is explicit, not implicit.
- **Predictable per-run token cost.** A full SDLC pass on a stable project has a well-defined token model: Tier 1 cold once + N × Tier 1 hot reads + per-planner Tier 2 cold once + per-skill Tier 3 cold once + dynamic. Reasoning about cost becomes possible.
- **Hand-auditable invalidation rules.** A contributor editing a SKILL.md knows exactly what their change invalidates (Tier 3 for that skill only).
- **Locks "what's stable" as an architectural commitment.** Future scope additions (a v5 new scope, new profile axes, etc.) inherit the tier structure; the framework's information surface stays organized.
- **Runtime-neutral conceptually, provider-specific operationally.** The tier structure is the same on Claude Code or Copilot; only the mechanism differs.

### Negative / risks

- **Cache-key construction is real implementation work.** Content hashing across N files per tier is straightforward but must be correct (sorted, stable, includes all-and-only the right files). Implementation defects show up as silent cache misses (correctness preserved; performance regresses).
- **Dual-runtime asymmetry.** Anthropic-side caching is explicit and measurable; Copilot-side may be partially provider-managed. Headline Phase 1 numbers will rest on the Anthropic path; Copilot numbers may diverge.
- **5-minute TTL forces same-session execution to get the cached savings.** A run that pauses > 5 minutes between calls (e.g. a user wandering off mid-PLAN-&-APPROVE) re-pays Tier 1 on return. This is a token cost, not a correctness issue.
- **Adds one mechanism that has to stay correct.** The cache-boundary annotations + invalidation rules are a contract; drift between the doctrine and the implementation is a real maintenance risk. Mitigation: instrument the measurement harness to alert when expected cache hits don't materialize.

## Adoption plan

1. **✓ Author this ADR.** (Today.) Draft status; promotion gated on Phase 1 measurement passing with the strategy in place.
2. **✓ Cache-boundary annotations in `resolve-project-profiles.ts`.** Resolution summary now carries `cache_boundaries: { tier_1: { files, hash }, tier_2: { <planner>: { files, hash } }, tier_3_note }`.
3. **✓ Per-scope MANIFEST slices.** Emitted by `build-manifest.ts` alongside the cross-scope manifest. Each scope-planner reads its own slice from `specorigin/skills/<scope>/MANIFEST.md`.
4. **✓ Measurement harness instrumentation.** `measurement/baseline/run.ts` records per-step + aggregate `cache_creation_input_tokens` + `cache_read_input_tokens`, the `cache_hit_rate`, a `cache_strategy` block declaring the run's tier mapping (with optional `specorigin_path_tier_reference` via `--resolution-summary`), and per-skill cold/warm appearance stats with sanity anomalies for cache-miss-on-rerun.
5. **○ Run Phase 1 measurement with the strategy in place.** Verify the ≥ 30 % gate fires *with cache hits accounted for*. If the gate fails, the architecture needs revision (not the strategy).

   **Measured on the Claude-Code-resident path** (`measurement/tally-transcript.ts`), where **both arms run inside the same harness** — which makes harness-side caching a *controlled variable* rather than a confound, and is why no assembler is required (§Runtime-mapping). The direct-API arm in `measurement/baseline/run.ts` implements the baseline side only; using it for the gate would compare an arm that places `cache_control` against one that structurally cannot.

   **Real prerequisites**, neither of which is an assembler: (a) `measurement/tally-transcript.ts` repaired — it was non-functional as of run `20260725-200734`, tracked as [WP-R5](../design/2026-07-26-findings-remediation-plan.md); (b) the Tier-1 conformance work landed first, per [ADR-018](ADR-018-tier-1-membership.md) D6 — the gate must not fire against a prefix about to be halved.
6. **○ Promote ADR-005 to Accepted** once Phase 1 measurement passes.

## References

- [Anthropic — Prompt caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — `cache_control: { type: "ephemeral" }` mechanism + 5-minute TTL.
- [ADR-001](ADR-001-specorigin-architecture.md) §Design-Principles-Reference — the performance principle this ADR operationalizes.
- [`docs/design/MEASUREMENT.md`](../design/MEASUREMENT.md) — Phase 1 measurement protocol; this ADR's invalidation rules are the contract MEASUREMENT.md verifies.
- [`specorigin/skills/MANIFEST.md`](../../specorigin/skills/MANIFEST.md) — cross-scope manifest (currently a single file; Tier 2 reuse requires the per-scope-slice refactor).
- [`specorigin/scripts/resolve-project-profiles.ts`](../../specorigin/scripts/resolve-project-profiles.ts) — current resolution-summary author; will be extended with `cache_boundaries` in step 2.
- [`measurement/baseline/run.ts`](../../measurement/baseline/run.ts) — baseline runner; will be extended with cache instrumentation in step 4.

## Amendment history

- *2026-07-27* — **§Decision preamble, tier-diagram legend, and §Runtime-mapping corrected; §Adoption-plan step 5 pinned to a measurement path.** The claim appeared in three places and a first pass fixed only one, leaving the ADR contradicting itself — the preamble still asserted breakpoint placement that §Runtime-mapping had just denied. All three now agree. The original text said the Claude Code path places *"explicit `cache_control` breakpoints in the message array."* **It cannot.** `cache_control` is an API-request construct and SpecOrigin never builds the request — it is promptware executed by a harness that owns the `system` / `messages` array. There is no position at which the framework could place a breakpoint, and none is needed: on harness-resident paths the tier assignment is a **stability-and-ordering discipline**, enforced by `validate-tier1-budget.ts` (size) and [ADR-018](ADR-018-tier-1-membership.md) D5's membership test. The tier *structure*, invalidation doctrine, and cache-key construction are unchanged. Breakpoints are literally instantiated in exactly one place — `measurement/baseline/run.ts`, the direct-API **baseline** arm. Step 5 now names the Claude-Code-resident path (both arms in-harness, caching controlled) and its two real prerequisites: [WP-R5](../design/2026-07-26-findings-remediation-plan.md) and the ADR-018 D6 sequencing. **Why this correction was worth making:** the ADR read as though it configured the API, so its most likely misreading was to build an assembler that has nowhere to attach. Raised by the [Tier-1 remediation plan](../design/2026-07-27-tier-1-remediation-execution-plan.md) §2.5 (WP-T8).
- *2026-05-11* — ADR-005 created in Draft status. Authored in response to assessment §3.3.6 ("no documented prompt-cache strategy") + §3.4.4 ("document and adopt a prompt-cache strategy") + §6.9. The strategy itself, the tier structure, the invalidation rules, and the dual-runtime mapping are part of this initial draft. Promotion to Accepted is gated on Phase 1 measurement verifying the ≥ 30 % savings gate fires with cache hits accounted for.
