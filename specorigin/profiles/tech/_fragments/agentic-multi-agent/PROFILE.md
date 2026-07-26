# Fragment: `agentic-multi-agent` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Conventions for promptware whose topology involves **more than one agent** — orchestrator plus delegates, fan-out sweeps, or independent-verification panels. Single-concern: it asserts nothing about which runtime executes the agents or what they retrieve.

## When included

- **Project-description-driven composition**: the resolver maps `agent_composition: multi` to this fragment.
- **Explicit `includes`** from a curated umbrella whose vetted combination is multi-agent.

`agent_composition: single` and `none` resolve to no fragment — a single-agent system inherits only the runtime baseline.

## What it asserts

- **Static composition**: who may dispatch whom is visible before the run, never discovered during it.
- **Bounded depth**: the cap and its unit come from the baseline fragment (ADR-013); this fragment asserts only that composition is static and delegates are isolated.
- **Isolation**: each delegate gets a fresh context and returns a typed result.
- **Independent verification**: a delegate never judges its own output.
- **Bounded, honest fan-out**: declared concurrency and total budget; truncation is reported.
- **Monotonic authority**: a delegate's grants are a subset of its caller's, never a superset.

## What it does NOT assert

- **Which runtime.** Compose a runtime fragment via `agent_runtime`.
- **How many agents.** The count is a design output of `arch/agent-topology`, not a profile constant.
- **Orchestration shape** (pipeline, panel, tournament). Pattern choice belongs to the architecture, not the profile.
- **That multi-agent is preferable.** It is more expensive and harder to attest; this fragment governs it when chosen, it does not recommend it.

## Maintenance

- **The depth cap is no longer here.** It moved to [`agentic-tool-use`](../agentic-tool-use/) per [ADR-013](../../../../../docs/decisions/ADR-013-delegation-depth-cap.md) D3: this fragment resolves only for `agent_composition: multi`, so a bound living here evaporated for single-agent targets that still delegate. Raising the value requires an ADR amendment, never a profile edit.
- Revisit `authority_propagation: subset-only` if a runtime introduces principled authority *delegation* (a delegate acting with narrower but different grants); the subset rule would need to become a lattice rather than widen.
