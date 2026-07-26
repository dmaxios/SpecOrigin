---
name: arch-agent-topology
description: The agent view for promptware targets — which agents exist, what each is responsible for, how work is dispatched and delegated, where contexts are isolated, and which tools each may call. Runs alongside component-design, never instead of it.
metadata:
  canonical_name: arch/agent-topology
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  standalone: true
  consumes:
  - re/extract-requirements/requirements.json
  - arch/component-design/component-set.json
  produces:
  - arch/agent-topology/topology.json
  promotes_to: agent-topology
---
# `arch/agent-topology`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Emit the agent view of a promptware target: the agent set with one responsibility statement each, the dispatch mode per invocation (inline / subagent / parallel), delegation edges with a declared depth cap, context-isolation boundaries, and the tool grant per agent.

Not a replacement for `arch/component-design` — a promptware system usually also has ordinary components (retrieval service, store, API) which component-design handles correctly. Run both; this skill covers only the units that carry *authority and judgment*. Not the context budget either (that is `arch/context-architecture`, which consumes this) and not the threat analysis (`sec/agentic-threat-model`).

**Methodology** — primary: iSAQB CPSA-F §Building-block-view (responsibility assignment, one level at a time) + the promptware overlay's agent-topology additions. Full catalog: `docs/methodology/arch-scope.md`; overlay: `docs/methodology/promptware-overlay.md`.

## Prerequisites

- `parameters.output_dir`; requirements + component set per declared consumes.
- Optional: `parameters.tech_profile_effective_path` — the effective tech profile's `arch.agent-topology` defaults (dispatch modes, `max_delegation_depth`, isolation, composition) are constraints, not suggestions.

## Skill Execution

1. **Derive the agent set** from responsibilities in the requirements. One responsibility statement per agent; an agent needing two unrelated statements is two agents, or one agent whose second responsibility belongs to a deterministic component.
2. **Assign a dispatch mode** per invocation with its rationale. Subagent dispatch must be justified by isolation or parallelism — "the steps are conceptually separate" is not a justification, it is sequencing the caller should own.
3. **Draw delegation edges** and state the depth cap. Depth counts **nested dispatch contexts from the conductor** (ADR-013 D1) — packaging is not counted, inline execution is not a level, and compliance is assessed against the worst *permitted* chain rather than the observed one. The cap comes from the profile (`max_delegation_depth`, default 2); exceeding it requires an ADR amendment, not a rationale recorded here. Composition is static: every edge is known before the run. An agent that decides at runtime *what* to dispatch is exercising planning cognition and must be modelled as such.
4. **Mark isolation boundaries** — which agents get a fresh context, what each returns as a typed result. A delegate needing the caller's whole context is not a delegate.
5. **Grant tools per agent**, least-authority. Record the grant *and what it excludes*. Down a delegation edge, a delegate's grants are a subset of its caller's — never a superset.
6. **Record what is deliberately not an agent**: work that is deterministic belongs in a component or a script. Over-agentification is the characteristic failure of this view.

## Outputs

| Artifact | Path |
|---|---|
| `AgentTopology` (agents, responsibilities, dispatch modes, delegation edges + cap, isolation boundaries, tool grants, non-agent rationale) | `<run-dir>/arch/agent-topology/topology.json` |

## Error Handling

Missing requirements or component set → structured error. A delegation depth exceeding the profile cap, or a delegate's grants exceeding its caller's, is a **hard fail**, not an open item — both are safety properties, not design preferences. Ambiguity about whether a unit is an agent or a component surfaces as an open item.

## Definition of Done

Every agent has exactly one responsibility statement, a dispatch mode with rationale, and an explicit tool grant; every delegation edge is within the declared cap and grant-monotonic; isolation is stated per agent; at least one entry records work deliberately left non-agentic.

## Standalone

Invoked without a plan: elicit the agent set interactively (a pasted sketch of "orchestrator plus these delegates" suffices), take the depth cap and dispatch vocabulary from the named runtime rather than a resolved profile, default the output root sensibly, and emit the view directly. The depth-cap and grant-monotonicity checks still apply — they are safety properties, not envelope conveniences. What is advisory outside the envelope is *consistency with a component set*: nothing verifies that the agents and the system's ordinary components agree.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
