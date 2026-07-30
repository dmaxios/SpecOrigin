# ADR promotion doctrine

This file states the rule for moving an ADR through Draft → Proposed → Accepted. It exists because the v2 assessment (2026-05-12) flagged a perceived divergence — ADR-007 jumped Proposed → Accepted on "design-completeness" while ADR-001/004/005/006 are gated on measurement or wave shipping. The divergence is intentional, not a bug: different ADR kinds need different gates. The rule below names the legitimate gate types and the conditions for each.

## Status values

| Value | Meaning |
|---|---|
| **Draft** | The decision is articulated but not yet validated by its own stated criterion. Most ADRs start here. |
| **Proposed** | The decision has been broadly authored + reviewed but is awaiting the final gate event. Optional intermediate state. |
| **Accepted** | The decision's stated gate has fired. Subsequent work treats this ADR as binding. |
| **Superseded** | Replaced by a later ADR. The superseding ADR is named in the frontmatter. |
| **Rejected** | Authored but not adopted. Kept for the historical record. |

## Gate types (use the one that matches the ADR's kind)

An ADR's promotion gate must be stated explicitly in its **Adoption plan** section. Use the gate type matching the decision's kind:

| Gate type | Use for | Promotion criterion |
|---|---|---|
| **Empirical measurement** | ADRs whose value is *the framework hitting a stated metric* | The metric is measured against the demo-fixture and the threshold is met. Examples: ADR-005 (≥ 30 % savings); ADR-004 (Phase 1 measurement with profiles in place). |
| **Adoption-confirmation** | ADRs that scope a tool / toolchain choice | The choice is consumed by real framework work without friction. Examples: ADR-002 (first MCP-v1 server consumed in production); ADR-003 (Phase 0 → Phase 1 migration on the chosen toolchain completes green). |
| **Design-completeness** | ADRs that author a *contract* (schema, protocol, interface set) for multi-target composition | All parts of the contract are authored, the contract composes with prior ADRs, and the mechanism for live-system verification is identified and explicitly deferred. Example: ADR-007 (integration-layer contract — skill frontmatter, three keystone skills, planner, safety defaults, ProjectConfig block — all authored in one wave). |
| **Wave-completion** | ADRs that plan a body of skill / artifact work to ship in waves | The named wave is shipped and the first downstream skill exercising it is operational on the demo fixture. Example: ADR-006 (bridge layer — promote once Wave A ships and Wave B's first skill works). |
| **Phase 5 sign-off** | The base architecture ADR | The full project-plan validation completes. Reserved for ADR-001. |

The five gate types are *not* a hierarchy. An ADR is no less binding for being design-completeness-gated than for being measurement-gated; what matters is that the gate matches the kind of claim the ADR makes.

## Authoring rules

1. **State the gate explicitly.** Every ADR's *Adoption plan* section ends with `**○ Promote ADR-N to Accepted** when <gate criterion>.` Be specific: name the measurement, the wave, the system, etc.
2. **Pick exactly one gate type.** Compound gates ("when both X and Y") obscure the test. If two conditions matter, the second one is a subsequent ADR or amendment, not a gate component.
3. **Record the firing event in Amendment history.** When you flip the status field, add an amendment dated to that day with the specific evidence the gate fired (the measurement run id, the wave commit, the integration first-use). Do not edit the original Adoption-plan checklist's `○` to `✓` silently — both updates land in the same commit.
4. **Defer-not-ignore.** A design-completeness or wave-completion gate may explicitly defer live-system verification. Deferral is fine; *omission* of the verification path is not. If the ADR doesn't say how its claim will eventually be checked, the gate is not legitimate.

## Current ADR statuses (as of 2026-07-27)

| ADR | Status | Gate type | Awaiting |
|---|---|---|---|
| ADR-001 (architecture) | Draft | Phase 5 sign-off | Full project-plan validation |
| ADR-002 (MCP scope) | Proposed | Adoption-confirmation | First real client consuming the WP6 MCP server |
| ADR-003 (scripting language) | Proposed | Adoption-confirmation | Phase 0 → Phase 1 transition (toolchain already consumed pervasively) |
| ADR-004 (profiles) | Draft | Empirical measurement | Phase 1 measurement |
| ADR-005 (prompt cache) | Draft | Empirical measurement | Phase 1 measurement |
| ADR-006 (bridge layer) | Proposed | Wave-completion | First Wave B skill end-to-end on the demo fixture |
| ADR-007 (integration layer) | Accepted | Design-completeness | — (promoted 2026-05-11) |
| ADR-008 (governance envelope) | Accepted | Design-completeness | — (promoted 2026-06-25; Phase 2 hooks harness-gated) |
| ADR-009 (skill taxonomy) | Accepted | Adoption-confirmation | — (full catalog adoption 2026-07-19) |
| ADR-010 (operation modes) | Draft | Wave-completion | Live read-only workbench run (Phase A gate) |
| ADR-011 (planning as skills) | Accepted | Adoption-confirmation | — (migration landed green 2026-07-18) |
| ADR-012 (promptware as tech-profile domain) | Accepted | Wave-completion | — (promoted 2026-07-26; all five gate elements verified on disk) |
| ADR-013 (delegation depth cap) | Accepted | Design-completeness | — (promoted 2026-07-26; structural enforcement deferred to issue #31) |
| ADR-014 (dependency modes + coverage) | Draft | Design-completeness | Contract authored + a `prefer`-degraded run terminating `pass-with-gaps` |
| ADR-015 (planning effort) | Draft | Empirical measurement | S-tier re-run: ≤ 5 actions and ≥ 60 % fewer tokens vs the 23-action / 13.6 M baseline |
| ADR-016 (scheduled verification checkpoints) | Draft | Design-completeness | Contract authored + a run with zero mid-run prompts outside a declared checkpoint |
| ADR-017 (skill admission rule) | Draft | Adoption-confirmation | Grandfather list empty + `build-manifest.ts` admission screen green over the consolidated catalog |
| ADR-018 (Tier-1 membership) | Draft | Adoption-confirmation | A full run on the sliced profile assignment + the D5 membership conformance test passing, with no skill losing profile context |
| ADR-019 (route attribution) | Draft | Design-completeness | Contract authored + a session reconstructing `governed` / `standalone` / `native` turns from `routing.jsonl` alone |
| ADR-020 (artifact placement) | Draft | Design-completeness | Contract authored + one greenfield and one brownfield emission landing at map-declared paths via `integration/git` |

## Why this is not "any-gate-goes"

The five gate types are bounded by purpose. Each is non-trivially harder than the next-lighter alternative:

- *Empirical measurement* is harder than *adoption-confirmation* (you have to define + run the experiment).
- *Adoption-confirmation* is harder than *design-completeness* (you have to ship + use something).
- *Design-completeness* is harder than *Draft* (every part of the contract is authored, not just sketched, and the verification deferral is explicit).

A future ADR that wants to skip its gate (e.g. accept an architecture-level claim on design-completeness grounds when it should be measurement-gated) violates the *kind-matches-gate* rule. The reviewer should reject the promotion until the right gate is named + fired.

## Open ADR-006 nuance

ADR-006's wave plan covers Wave A (renders) + Wave B (subagent-delegated code/test emission). As of 2026-05-12 Wave A is shipped (22 render skills) and Wave B's skill set is authored (8 subagent + 10 inline emit-* skills + schema-enforced `max_iterations` cap); what remains is **demonstrating one Wave B skill running end-to-end against the demo-fixture** with brief assembly + subagent dispatch + downstream-derived code captured. That demonstration is the gate.
