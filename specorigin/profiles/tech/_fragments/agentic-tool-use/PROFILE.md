# Fragment: `agentic-tool-use` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Runtime-neutral baseline for **promptware** targets — systems whose load-bearing artifacts are prompts, tool surfaces, agent definitions, and harness configuration rather than compiled modules. Captures what is true of every agentic system regardless of which runtime executes it: tool contracts, least-authority grants, context budgeting, the inverted trust boundary, and correctness-as-a-distribution.

This is the fragment the other agentic fragments build on. Per [ADR-012](../../../../../docs/decisions/ADR-012-promptware-as-tech-profile-domain.md) D1, promptware is a target *material* carried on the tech axis, not a scope.

## When included

- **Project-description-driven composition** (preferred): the resolver in [`load-profile.ts`](../../../../scripts/load-profile.ts) maps `agent_runtime: generic` to this fragment directly.
- **Transitively**, via `includes`, from [`runtime-claude-code`](../runtime-claude-code/) and [`runtime-mcp`](../runtime-mcp/) — the runtime fragments assert this baseline plus their own conventions.

Do **not** map `agent_runtime: none` here — that value is the sentinel for "this project is not promptware" and resolves to no fragment.

## What it asserts

- **Tool contracts**: typed I/O + declared side-effect class per tool; undeclared effects default to the most dangerous class.
- **Authority**: least-authority, per-agent tool grants; broad grants require an ADR.
- **Delegation depth**: capped at 2, counted as nested dispatch contexts from the conductor (ADR-013). Consultation dispatches are grant-narrowed so a consultee cannot consult onward.
- **Trust boundary**: retrieved content is data, never instruction; instruction and data surfaces separated by construction.
- **Context**: declared token budget, load order, and eviction policy per surface.
- **Quality attributes**: token cost and latency are mandatory, tracked alongside task success.
- **Verification**: correctness is a score over a sample with declared variance; single-run assertions are forbidden.
- **Refusal**: declines and escalations are specified requirements, not emergent behavior.
- **Observability**: dispatch decisions and tool calls are auditable after the fact.

## What it does NOT assert

- **Which runtime.** Claude Code, MCP, an SDK loop, or a bespoke harness — that is the `agent_runtime` value's job.
- **Which model or provider.** Model selection is a project decision; no provider is load-bearing (ADR-001 §Runtime-Neutrality).
- **Single- vs multi-agent topology.** Orthogonal — see [`agentic-multi-agent`](../agentic-multi-agent/).
- **Retrieval strategy.** Orthogonal — see [`agentic-rag-retrieval`](../agentic-rag-retrieval/).
- **Eval runner.** Orthogonal — see the `eval_runner` aspect; this fragment mandates *that* evals exist, not *which harness* runs them.
- **Enforcement of eval thresholds as gates.** Deferred per ADR-012 D8; evals are artifacts before they are gates.

## Maintenance

- OWASP LLM Top 10 and the Agentic Security Initiative revise on a faster cadence than classic security catalogs — review the `sec.agentic-threat-model.frames` list every 6 months.
- The `arch.quality-attributes.mandatory_attributes` list is deliberately short; resist growth until a project shows a fourth attribute is load-bearing.
- `max_delegation_depth: 2` records the framework's own reachable depth, not an ideal. ADR-013 D5 keeps the path back to 1 open via conductor brokering; when that lands, this value changes by ADR amendment.
