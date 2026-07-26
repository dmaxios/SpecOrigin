---
name: dev-emit-skill
description: Emit a skill package (SKILL.md + declared metadata) for a stated capability, following the project's prompt standard and the runtime's packaging contract. Inline emission — brief and output converge for prompt-shaped artifacts.
metadata:
  canonical_name: dev/emit-skill
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  standalone: true
  layer: bridge
  delegation: inline
  consumes:
  - dev/prompt-standard/prompt-standard.json
  - arch/agent-topology/topology.json
  produces:
  - dev/emit-skill/manifest.json
  promotes_to: skills
---
# `dev/emit-skill`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Author a skill package for one stated capability: the `SKILL.md`, its declared metadata, and any sibling files the runtime's packaging contract requires. The capability request is the input — a sentence saying what the skill must do and where it sits — and the prompt standard is the authority on how it is written.

One skill per invocation. A request naming two capabilities is two invocations, and saying so is part of this skill's job. Not the standard itself (`dev/prompt-standard`, which this consumes), not agent definitions or harness config (`dev/emit-agent-definition`, `dev/emit-harness-config`), and not evals (`qa/emit-evals`).

**Methodology** — primary: the dev aggregate's emission pattern (as for the other `emit-*` skills) + the promptware overlay's dev row. Full catalog: `docs/methodology/dev-scope.md`; overlay: `docs/methodology/promptware-overlay.md`.

## Why `delegation: inline`

The other `emit-*` skills assemble a `brief.md` and dispatch a code-gen subagent, because a brief describing an endpoint and the code implementing it are plainly different artifacts — which is what makes their failure modes separately diagnosable (bad brief = framework defect; bad code from a good brief = subagent defect).

For a skill package that separation collapses: a brief saying *"author a SKILL.md that does X, in this structure, in this voice"* is very nearly the SKILL.md. Splitting it would pay an envelope cost for a boundary that no longer separates anything. Per [ADR-012](../../../../docs/decisions/ADR-012-promptware-as-tech-profile-domain.md) D7 the default is therefore inline.

**When to override.** If the target project ships a prompt validator worth iterating against — schema, frontmatter, link, or dependency-graph checks that fail loudly — a bounded subagent fix loop earns its cost, and this skill may be invoked with `parameters.delegation: subagent` plus `max_iterations`. That is a per-target call, not a per-skill constant. Record which was used and why in the manifest.

## Prerequisites

- `parameters.output_dir`; prompt standard + agent topology per declared consumes.
- `parameters.capability_request` — what the skill must do, which scope it belongs to, and what it is explicitly *not* for.
- Optional: `parameters.tech_profile_effective_path` (the runtime fragment's packaging contract — the floor), `parameters.validator_command` (enables the subagent override above).

## Skill Execution

1. **Place the capability.** Confirm the scope and name against the existing catalog. A name colliding with an existing skill, or a capability an existing skill already covers, halts here as a structured error — the fix is a different capability request, not a second skill with a similar name.
2. **Read the packaging contract** from the prompt standard: required metadata, file shape, section structure for this artifact type. The runtime fragment's contract is the floor; project conventions layer on top and may not contradict it.
3. **Write the routing surface first.** The description is what a dispatcher routes on. Write it information-dense and distinguishing, then check it reads differently from the descriptions of its nearest neighbours — if it does not, the skill will be mis-dispatched no matter how good the body is.
4. **Write the body** to the standard's section structure, in its voice, at its length discipline. State what the skill is *not* for; that sentence is what keeps planners from mis-routing to it.
5. **Declare the metadata** the contract requires — inputs, outputs, and any applicability or eligibility fields the runtime supports. Declare what the skill actually consumes and produces, not what would be convenient.
6. **Delimit untrusted content** wherever the skill reads external input, in the form the context architecture declared.
7. **Run the validator if one is configured**, and record its verdict in the manifest. A skill emitted against an available validator but never checked is an unfinished emission.
8. **Emit the manifest**: what was written where, which delegation mode was used and why, the validator verdict, and every point where the request was under-specified and a default was applied.

## Outputs

| Artifact | Path |
|---|---|
| Emission manifest (files written, delegation mode + rationale, validator verdict, applied defaults) | `<run-dir>/dev/emit-skill/manifest.json` |
| The skill package | `<run-dir>/dev/emit-skill/<scope>/<name>/` — `downstream_derived: true` when the subagent override was used |

## Error Handling

Missing prompt standard → structured error; emitting without a standard produces a skill in nobody's house style. A name collision or a capability an existing skill already covers → structured error naming the incumbent. A configured validator that fails → the emission is reported as **failed**, not as succeeded-with-notes; the artifact stays for inspection. A request naming more than one capability → structured error listing the capabilities it should be split into.

## Definition of Done

The package validates against the runtime's packaging contract; the description is distinguishing against its nearest neighbours; the body follows the standard's structure, voice, and length rules and states what the skill is not for; declared inputs and outputs match what the body actually does; the manifest records the delegation mode with rationale, the validator verdict where one was configured, and every applied default.

## Standalone

Invoked without a plan: ask for the capability request and the target runtime — those two answers supply the packaging floor and the placement — plus any house conventions already in force; default the output root sensibly; emit the package directly. Neighbour-distinguishing degrades outside the envelope: with no catalog to compare against, collision and overlap checks rest on what the user tells you, so say so rather than implying the check was performed.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
