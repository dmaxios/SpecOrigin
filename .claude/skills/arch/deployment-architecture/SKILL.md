---
name: arch-deployment-architecture
description: The deployment view (fourth iSAQB view) — topology, environments, scaling and availability decisions, mapped from components and quality attributes onto the pinned deployment profile. Greenfield and brownfield as-found alike.
metadata:
  canonical_name: arch/deployment-architecture
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - arch/component-design/component-set.json
  - arch/quality-attributes/quality.json
  produces:
  - arch/deployment-architecture/deployment.json
  promotes_to: deployment
---
# `arch/deployment-architecture`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Emit the deployment view: which building blocks run where (nodes, containers, services), environment set (dev/stage/prod deltas), scaling + availability mechanisms per quality-attribute driver, and operational boundaries (what the platform provides vs. the system owns). Consumes the pinned deploy profile (cloud/on-prem fragments) as constraints. Brownfield: run in as-found mode against recovery output via parameter to document the existing topology.

## Prerequisites

- `parameters.output_dir`; components + quality attributes per declared consumes.
- Optional: `parameters.deploy_profile_path` (pinned fragments as constraints), `parameters.recovery_path` (as-found mode).

## Skill Execution

1. Map components onto deployment units with the placement rationale (affinity, isolation, scaling unit).
2. Environment set with explicit deltas only (what differs, why).
3. Per driving quality attribute: the scaling/availability mechanism and its cost; unmet drivers surface as open items.
4. Ownership boundary table: platform-provided vs system-owned concerns.

## Outputs

| Artifact | Path |
|---|---|
| `DeploymentArchitecture` (units, placements, environments, mechanisms, ownership) | `<run-dir>/arch/deployment-architecture/deployment.json` |

## Error Handling

Missing components/quality attributes → structured error. Profile constraints that conflict with attribute drivers surface as open items — never silently resolved.

## Definition of Done

Every component placed or explicitly external; environment deltas complete; every driving attribute mapped to a mechanism or an open item; ownership table present.

## Standalone

Invoked without a plan: elicit the component list and drivers interactively; emit the view directly.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
