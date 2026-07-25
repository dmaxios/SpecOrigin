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
- **Bounded depth**: one level of delegation by default; deeper requires justification.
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

- `max_delegation_depth: 1` is deliberately strict and mirrors the framework's own 1-hop consultation cap. Raise it only against a real project that demonstrated the need — depth is the parameter that most reliably turns a fan-out into a runaway.
- Revisit `authority_propagation: subset-only` if a runtime introduces principled authority *delegation* (a delegate acting with narrower but different grants); the subset rule would need to become a lattice rather than widen.
