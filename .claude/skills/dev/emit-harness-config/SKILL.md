---
name: dev-emit-harness-config
description: Emit the runtime's harness configuration — tool grants, permissions, hooks, dispatch caps, MCP wiring — from the agent topology and the threat model's structural controls. The layer where a control stops being advice. Inline.
metadata:
  canonical_name: dev/emit-harness-config
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  standalone: true
  layer: bridge
  delegation: inline
  consumes:
  - arch/agent-topology/topology.json
  - sec/agentic-threat-model/agentic-threats.json
  produces:
  - dev/emit-harness-config/manifest.json
  promotes_to: harness
---
# `dev/emit-harness-config`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Emit the configuration the runtime enforces: per-agent tool grants, permission scopes, hooks for behaviour that must fire regardless of model judgment, delegation and dispatch caps, and external capability wiring. The topology says who may do what; this skill makes the runtime say it too.

Not the topology itself (`arch/agent-topology`, which this consumes), not prompts or skills (`dev/emit-skill`, `dev/emit-prompt`, `dev/emit-agent-definition`), and not the prompt standard. The dividing line is enforcement: anything a model could decline belongs in a prompt, anything that must hold belongs here.

**Methodology** — primary: the emission pattern shared with the other `emit-*` config skills (`dev/emit-ci-config` is the closest sibling — policies in, enforcement out) + the promptware overlay's dev row. Full catalog: `docs/methodology/dev-scope.md`; overlay: `docs/methodology/promptware-overlay.md`.

## The structural-control contract

`sec/agentic-threat-model` classifies each control **structural** (separation by construction, grant removal, human approval on the irreversible step) or **mitigating** (filtering, instruction hardening, output validation). Structural controls are precisely the ones a harness can enforce, and this skill is where they land.

That makes the mapping the artifact's most load-bearing content: a structural control the emitted config does not implement is a control that exists only in a document. Every one is either emitted or recorded as unenforceable with a reason — never quietly dropped.

## Prerequisites

- `parameters.output_dir`; topology + agentic threat model per declared consumes.
- Optional: `parameters.tech_profile_effective_path` — the runtime fragment names the config surfaces (settings file, permission syntax, hook events); without it, emit generically and say so.

## Skill Execution

1. **Emit tool grants per agent** from the topology, least-authority. Emit the *denial* too where the runtime expresses one: a grant list that omits a tool and a grant list that forbids it read the same to a human and differently to a runtime.
2. **Emit dispatch and delegation caps** — depth, concurrency, retry. A cap the topology declared but the config omits is not a cap.
3. **Map every structural control to a mechanism.** Grant removal → an absent or denied grant. Human approval → an approval gate on the irreversible step. Separation by construction → the surface boundary the runtime supports. Anything unmappable is recorded as unenforceable, with what would be needed.
4. **Emit hooks for what must always fire.** A behaviour instructed in a prompt is advice the model may reasonably decline; if it must hold, it is a hook. Prefer failing loudly to failing open.
5. **Wire external capability with declared scopes** and no embedded credentials. Config travels with the repo; a secret in it is a committed secret.
6. **Check monotonicity against the topology** — no emitted grant exceeds the caller's. A config that widens authority the topology narrowed silently undoes the design.
7. **Emit the manifest**: files written, control→mechanism map, unenforceable controls with reasons, and every place the runtime could not express something the design asked for.

## Outputs

| Artifact | Path |
|---|---|
| Emission manifest (files written, control→mechanism map, unenforceable controls + reasons, runtime expressiveness gaps) | `<run-dir>/dev/emit-harness-config/manifest.json` |
| The harness configuration | `<run-dir>/dev/emit-harness-config/<surfaces-per-runtime-fragment>/` |

## Error Handling

Missing topology → structured error; grants invented without one are authority nobody designed. Missing threat model → proceed on the topology alone, but record that no structural-control mapping was performed — the config is then incomplete by construction, and saying so is the point. An emitted grant exceeding its caller's is a **hard fail**: monotonicity is a safety property, and a config that breaks it defeats the topology that declared it. A credential encountered in any input → **hard fail**; do not emit it, do not redact it silently.

## Definition of Done

Every agent in the topology has an explicit grant set; declared caps are emitted; every structural control is mapped to a mechanism or recorded unenforceable with a reason; behaviour that must always fire is a hook rather than an instruction; no credentials appear in any emitted file; monotonicity holds against the topology; the manifest lists every expressiveness gap.

## Standalone

Invoked without a plan: ask which runtime and for the agent-and-grant picture (a sketch suffices), default the output root sensibly, and emit the config directly. The structural-control mapping is what degrades: with no threat model there is nothing to map, so emit grants and caps only and state plainly that no control mapping was performed — an unqualified config implies a completeness that was never checked.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
