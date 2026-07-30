---
name: arch/project-map
description: Brownfield structural inventory — directory roles, entry points, module boundaries, build/test surfaces and their health. The "where is what" map every downstream skill navigates by.
reads_workspace: true
kind: capability
exec: llm
standalone: true
consumes: []
produces:
  - arch/project-map/project-map.json
promotes_to: map
---
# `arch/project-map`

<!-- include: path-discipline.md -->

## When to Use

First structural touch of a brownfield workspace: survey the tree and record what each part *is* — directory roles, entry points, module boundaries, build/test/CI surfaces (including whether build and tests currently pass — structural fact, not judgment). Not for technology detection (`arch/tech-inventory`) nor for interpreting patterns/conventions (`arch/architecture-recovery`).

## Prerequisites

- `parameters.workspace_root` — the target repo (from `resolve-roots.ts`).
- `parameters.output_dir` — supplied by the orchestrator.

## Skill Execution

1. Enumerate the top two to three directory levels; classify each dir's role (source, tests, config, docs, assets, build output, vendored, unknown) with a one-line evidence note.
2. Identify entry points (mains, servers, CLIs, exported packages) and module boundaries as the tree implies them.
3. Record build/test/CI surfaces: commands, config files, and their observed health (build attempted where cheap; otherwise "not attempted").
4. Flag unknowns explicitly — an honest "unclassified" beats an invented role.
5. **Measure magnitude** — file count, byte total, directory and module counts, and a derived band. **Exclude vendored code and build output** (step 1 already classifies them): `node_modules/` alone exceeds most repositories, so counting it measures the package manager rather than the surface a skill must read. Record every exclusion in `magnitude.excluded[]` so the number can be reconciled against the tree.

   **If enumeration was capped** — depth limit, unreadable subtrees, timeout — set `magnitude.is_lower_bound: true` and record `depth_capped_at`. A capped count undercounts, and every downstream estimate derived from it is low; saying so is the difference between a small number and a number nobody should trust.

## Outputs

| Artifact | Path |
|---|---|
| `ProjectMap` (dir roles, entry points, boundaries, surfaces + health, **magnitude**) | `<run-dir>/arch/project-map/project-map.json` — schema: [`ProjectMap.schema.yaml`](../../../schemas/ProjectMap.schema.yaml) |
| Rendered map (one page) | `<run-dir>/arch/project-map/project-map.md` |

## Error Handling

Workspace unreadable or empty → structured error; never fabricate structure. Oversized trees: cap depth, and record it as `magnitude.is_lower_bound: true` + `depth_capped_at` — not merely as prose, because the cost estimator (ADR-015 D3.2) reads this magnitude and a silent undercount makes every downstream projection low.

## Definition of Done

Every top-level directory classified or explicitly `unclassified`; entry points and build/test surfaces listed with evidence; health recorded or marked not-attempted.

## Standalone

Invoked without a plan: ask for the workspace root (default: CWD), survey, and emit the map directly. Governance is advisory outside the envelope.

<!-- include: standalone-substitution.md -->
