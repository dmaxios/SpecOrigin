# Plugin layering — orchestrator-included vs. pure skill-driven, combined?

- **Date:** 2026-07-25
- **Type:** analysis (no build change; informs a future ADR-010 amendment)
- **Question:** can "plugin including the orchestrator" and "pure skill-driven plugin" be combined into one plugin per platform (Claude Code, Copilot)?

## Answer in one line

Yes — as **one plugin with two explicit operating layers** (à la carte + conducted-*advisory*), but the *full* orchestrator must not ship in it: its value is exactly the governance envelope (anchor, run-lock hash chain, ledgers, PLAN & APPROVE, promotion) that a plugin install cannot provide. Ship a thin advisory conductor instead, and let the plugin advertise the anchored-workbench upgrade path.

## Why "orchestrator included" cannot mean the real orchestrator

1. **Governance theater.** In a plugin install there is no anchor, no bootstrap lock, no ledger, no promotion target. An orchestrator that *looks* like it runs governed workflows while none of the attestation machinery exists erodes exactly the trust the envelope was built to earn. Doctrine already names the honest fallback: `governance-check` standalone = *advisory-with-default-ruleset* — advisory-ness is declared, never implied.
2. **Asymmetric design intent.** Standalone skills were designed to degrade gracefully (ADR-010 D5: derive parameters interactively, default the output root, downgrade governance to advisory). The orchestrator was deliberately *not* — it is the envelope.
3. **Doctrine drift.** Two behavior profiles of one orchestrator body (enveloped + degraded) would be pinned by the same doctrine tests; every envelope change would need a mirrored "unless plugin" carve-out.
4. **Runtime weight.** The envelope's deterministic machinery (resolver, promotion, gates) is Node/tsx — the WP5 bundling question. The advisory layer needs none of it.

## The two hinges that make a combined plugin legitimate

Both already exist in accepted doctrine — no new invention required:

- **ADR-011 D7:** planning-skills may declare `standalone: true` → **advisory plans**. Sequencing intelligence is packaged as skills, so it can ship exactly like any other standalone skill.
- **The advisory precedent** (`governance-check`): a skill may run outside the envelope if its degraded authority is explicit in its output.

## Recommended shape — one plugin, two layers

| Layer | Content | Contract |
|---|---|---|
| **A — à la carte** | the 28 `standalone: true` skills (today's pack, unchanged) | user sequences manually; per-skill Standalone sections govern degradation |
| **B — conducted-advisory** | the 8 `<scope>/plan` skills (advisory) + one thin `spor:conduct` command | plan → user confirms → sequential dispatch of layer-A skills; every artifact stamped *advisory*; no run-lock/ledger/promotion claims |
| **(C — not in plugin)** | full envelope | anchored workbench only; the plugin's `spor:conduct` names the upgrade path when the user asks for governance |

Layer B's conductor is a **new small command**, not a fork of `orchestrator.md` — it reuses PlannerOutput and dispatch-mode-by-weight vocabulary but owns its own (short) advisory contract.

## Per-platform reality

- **Claude Code:** a single plugin natively bundles skills + commands (+ MCP if wanted) — both layers fit in one installable unit under the existing `spor-`/`spor:*` namespace. Straightforward.
- **Copilot:** no equivalent single plugin artifact. The combined experience is *assembled*: the WP6 MCP adapter (which already exposes planning + standalone skills — 36 prompts — plus the deterministic tool trio) + generated instructions/chatmode. Same two layers, delivered as MCP server + config rather than one package. Parity of capability, not of packaging.

## What adopting this changes

1. **Flip the plan-leak doctrine deliberately.** `plugin-pack.test.ts` currently *excludes* `<scope>/plan` from the pack while the MCP adapter *includes* planning skills — an asymmetry that becomes untenable in a combined plugin. Inclusion must be a recorded decision (ADR-010 amendment), with the test asserting advisory labeling instead of absence.
2. **`spor:conduct`** authored + standalone-contract-style test (zero-context dispatch, advisory stamps present).
3. **Build target** grows a `--layer` notion or simply always emits both layers; build-sync CI covers the conductor.

## Recommendation

Combine — one plugin per platform, layered as above. Defer implementation until after the live workbench run (ADR-010 gate): the upgrade path layer B advertises should exist in demonstrated form before the funnel pointing at it ships.
