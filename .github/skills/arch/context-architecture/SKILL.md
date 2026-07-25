---
name: arch-context-architecture
description: The context view for promptware targets — per-surface token budget, load order, what is eager vs on-demand, cache-prefix layout, memory and retrieval strategy, and eviction policy. The resource architecture of the context window.
metadata:
  canonical_name: arch/context-architecture
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  consumes:
  - arch/agent-topology/topology.json
  - arch/quality-attributes/quality.json
  produces:
  - arch/context-architecture/context.json
  promotes_to: context
---
# `arch/context-architecture`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Emit the context view: for each context surface in the topology, what occupies it, in what order, at what token cost, held across turns or not, and evicted by what policy. Context is the scarce engineered resource of a promptware system; this view is where that scarcity is designed rather than discovered.

Not prompt authoring (`dev/prompt-standard` sets house style; the emit skills write the text). Not the agent set (`arch/agent-topology`, which this consumes). Not retrieval implementation — this view states the *budget and obligations* for retrieved content; the store and pipeline belong to `arch/data-architecture`.

**Methodology** — primary: iSAQB CPSA-F §Cross-cutting-concepts + §Quality-requirements (a resource treated as an architectural concern) + the promptware overlay's context-engineering section. Full catalog: `docs/methodology/arch-scope.md`; overlay: `docs/methodology/promptware-overlay.md`. The overlay is candid that this area has no standards body; SpecOrigin's own ADR-005 is the reference instance of the artifact.

## Prerequisites

- `parameters.output_dir`; topology + quality attributes per declared consumes.
- Optional: `parameters.tech_profile_effective_path` — `arch.context-architecture` defaults (budget declaration, eviction policy, instruction/data separation, cache-prefix ordering) are constraints.

## Skill Execution

1. **Enumerate context surfaces** from the topology — one per agent, plus any shared or persisted surface. A surface with no owner is a defect in the topology, not something to invent here.
2. **Budget each surface** in tokens against the cost target in the quality attributes. A budget that cannot be met is an open item; silently exceeding it is not an option.
3. **Order the load** — what is loaded eagerly, what on demand, what never. Where the runtime supports prefix caching, place stable content first and volatile content last, and say which boundary is the cache boundary.
4. **Separate instruction from data by construction.** State which parts of each surface are instruction-bearing and which carry untrusted content, and how the two are delimited. This is a structural claim the threat model will check — filtering is not separation.
5. **State memory and retrieval**: what persists across turns, what is summarized, what is dropped, and what obligations retrieved content carries (delimiting, citation) when a retrieval aspect is pinned.
6. **State eviction**: what is removed first when a surface approaches its budget, and what must never be evicted. An unstated eviction policy means the answer is "whatever falls off the end", which is a silent correctness failure.

## Outputs

| Artifact | Path |
|---|---|
| `ContextArchitecture` (surfaces, budgets, load order + cache boundary, instruction/data separation, memory + retrieval strategy, eviction policy) | `<run-dir>/arch/context-architecture/context.json` |

## Error Handling

Missing topology or quality attributes → structured error. A surface whose budget cannot be met under the stated cost target surfaces as an open item with the shortfall quantified — never rounded away. A surface with no eviction policy is a **hard fail**: the policy may be "never evict, fail loudly", but it must be stated.

## Definition of Done

Every surface in the topology has a declared budget, load order, instruction/data separation, and eviction policy; the cache boundary is named where the runtime supports one; every budget shortfall is an open item with a number attached.
