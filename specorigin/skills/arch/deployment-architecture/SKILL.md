---
name: arch/deployment-architecture
description: The deployment view (fourth iSAQB view) — topology, environments, scaling and availability decisions, mapped from components and quality attributes onto the pinned deployment profile. Greenfield and brownfield as-found alike.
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

<!-- include: path-discipline.md -->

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

<!-- include: standalone-substitution.md -->
