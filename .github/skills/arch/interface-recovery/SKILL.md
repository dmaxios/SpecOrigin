---
name: arch-interface-recovery
description: Recover the as-found API surface — routes/endpoints/messages from code and configs, with auth expectations and consumer hints. Reverse of emit-api-specs; brownfield input for interface-contract alignment and integration work.
metadata:
  canonical_name: arch/interface-recovery
  reads_workspace: true
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - arch/project-map/project-map.json
  produces:
  - arch/interface-recovery/interfaces.json
  promotes_to: interfaces
---
# `arch/interface-recovery`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Brownfield: reconstruct what the system actually exposes and consumes — HTTP routes, RPC/message contracts, scheduled surfaces — from route definitions, controllers, and API configs the map located. Records auth expectations per surface and known-consumer hints. Forward contract design is `arch/interface-contract`; spec emission is `arch/emit-api-specs`.

## Prerequisites

- `parameters.workspace_root`; `parameters.output_dir`; project map per declared consume.

## Skill Execution

1. From mapped surfaces: enumerate exposed endpoints/messages with method, path/topic, payload shape as evidenced (code-derived, marked as such).
2. Auth expectation per surface (mechanism observed; unauthenticated surfaces flagged prominently).
3. Consumed externals: outbound calls/queues with their configuration source.
4. Divergences vs. any existing API docs surface explicitly.

## Outputs

| Artifact | Path |
|---|---|
| `InterfaceRecovery` (exposed, consumed, auth map, divergences) | `<run-dir>/arch/interface-recovery/interfaces.json` |

## Error Handling

No interface surfaces in the map → honest empty result with search evidence. Payload shapes only as evidenced — unknown fields stay unknown.

## Definition of Done

Every mapped interface surface enumerated; auth recorded per surface (unauthenticated flagged); divergence list present.

## Standalone

Invoked without a plan: ask for the repo root, locate surfaces directly (reduced targeting noted), report.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
