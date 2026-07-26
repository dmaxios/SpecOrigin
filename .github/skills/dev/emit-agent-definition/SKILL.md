---
name: dev-emit-agent-definition
description: Emit an agent definition — role prompt, routing description, tool grants, dispatch and model settings — for one agent in the topology, in the runtime's packaging format. Inline emission; grants descend from the topology, never widen.
metadata:
  canonical_name: dev/emit-agent-definition
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  standalone: true
  layer: bridge
  delegation: inline
  consumes:
  - arch/agent-topology/topology.json
  - dev/prompt-standard/prompt-standard.json
  produces:
  - dev/emit-agent-definition/manifest.json
  promotes_to: agents
---
# `dev/emit-agent-definition`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Emit the definition for **one** agent the topology declares: its role prompt, the description a dispatcher routes on, its tool grants, and whatever dispatch or model settings the runtime's format carries. One agent per invocation; a goal naming N agents is N actions.

Not the topology (`arch/agent-topology`, which this consumes — this skill writes down what that view decided, it does not decide it). Not a capability package (`dev/emit-skill` — a skill is work a conductor invokes; an agent is a role that holds authority and its own context). Not the enforcement surface (`dev/emit-harness-config` owns hooks, permission files, and anything that must fire regardless of model judgment). Not a bare prompt (`dev/emit-prompt`).

**Methodology** — primary: the dev aggregate's emission pattern + the promptware overlay's dev row. Full catalog: `docs/methodology/dev-scope.md`; overlay: `docs/methodology/promptware-overlay.md`.

## Prerequisites

- `parameters.output_dir`; topology + prompt standard per declared consumes.
- `parameters.agent_id` — which agent in the topology to emit.
- Optional: `parameters.tech_profile_effective_path` (the runtime fragment's definition format and its dispatch vocabulary — the floor).

## Skill Execution

1. **Take the role from the topology, verbatim in substance.** One responsibility statement. An agent whose emitted prompt describes a second responsibility has been widened here, and widening belongs upstream in the topology, not in an emission.
2. **Write the routing description as a routing surface.** It is what a dispatcher selects on; write it information-dense and distinguishing against the other agents in the topology. A description that reads like a title is a routing defect.
3. **Emit the grant set from the topology, and only from it.** Grants are least-authority and **descend**: an emitted grant that exceeds what the topology gave this agent, or what its caller holds, is a hard fail. Emit the denial where the runtime expresses one — an omitted tool and a forbidden tool read the same to a human and differently to a runtime.
4. **Carry the dispatch facts** the topology declared: isolation, the delegation depth this agent sits at and the cap it must respect (ADR-013 — depth counts nested contexts from the conductor), and any concurrency bound. A cap the definition omits is not a cap.
5. **State what this agent must not do**, including what it must escalate rather than decide. An agent definition that only says what to do leaves the boundary to inference.
6. **Delimit untrusted content** wherever the role reads external input, in the form the context architecture declared.
7. **Emit the manifest**: files written, the agent's grant set with its topology source, the depth position, and every place the runtime's format could not express something the topology declared.

## Outputs

| Artifact | Path |
|---|---|
| Emission manifest (files written, grants + topology source, depth position, format-expressiveness gaps) | `<run-dir>/dev/emit-agent-definition/manifest.json` |
| The agent definition | `<run-dir>/dev/emit-agent-definition/<agent-id>/` |

## Error Handling

Missing topology → structured error; an agent invented without one holds authority nobody designed. `agent_id` absent from the topology → structured error naming the declared agents. A grant exceeding the topology's or the caller's → **hard fail**: monotonicity is a safety property (ADR-013), and an emission that widens it silently undoes the design. A credential encountered in any input → **hard fail**; do not emit it, do not redact it silently. A runtime format that cannot express a declared constraint → recorded as a gap in the manifest, never dropped.

## Definition of Done

The emitted role carries exactly one responsibility, traceable to the topology; the routing description distinguishes this agent from its siblings; grants match the topology and violate neither monotonicity nor the depth cap; must-not and escalation behaviour are stated; untrusted content is delimited; no credentials appear; the manifest records grants with their source, the depth position, and every expressiveness gap.

## Standalone

Invoked without a plan: ask which agent to emit, what it is responsible for, and which tools it may call — those three answers are the topology slice this skill needs — plus the target runtime for the format. Monotonicity degrades outside the envelope: with no declared topology there is no caller grant set to check against, so state that the subset check was not performed rather than implying it passed.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
