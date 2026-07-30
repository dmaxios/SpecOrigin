---
name: arch/change-hotspots
description: Git-history mining — churn hotspots, co-change coupling, recency-weighted risk concentration. Deterministic signal for where brownfield work and review attention should focus first.
reads_workspace: true
kind: capability
exec: deterministic
standalone: true
consumes: []
produces:
  - arch/change-hotspots/hotspots.json
promotes_to: hotspots
---
# `arch/change-hotspots`

<!-- include: path-discipline.md -->

## When to Use

Mine the target's git history for empirical risk signal: files/dirs with highest churn, pairs that always change together (hidden coupling), and recency-weighted hotspots. Pure history analysis — no code interpretation (`arch/architecture-recovery`) and no quality judgment. Shows where change *actually* concentrates before anyone plans work.

## Prerequisites

- `parameters.workspace_root` (must be a git checkout); `parameters.output_dir`.
- Optional: `parameters.window_days` (default 365), `parameters.top_n` (default 25).

## Skill Execution

1. `git log --numstat` over the window; aggregate per path: commit count, churn, distinct authors, recency weighting.
2. Co-change pairs above a support threshold → coupling candidates.
3. Emit ranked hotspots + coupling list; each entry carries its raw counts (a pure function of the log — reproducible).

## Outputs

| Artifact | Path |
|---|---|
| `Hotspots` (ranked churn, coupling pairs, parameters used) | `<run-dir>/arch/change-hotspots/hotspots.json` |

## Error Handling

Not a git checkout or empty history → structured error stating exactly that; shallow clones reported with the depth caveat on every figure.

## Definition of Done

Rankings reproducible from the stated parameters; every figure traceable to raw counts; caveats (shallow clone, window) recorded.

## Standalone

Invoked without a plan: ask for the repo root (default: CWD), run the analysis, report directly.

<!-- include: standalone-substitution.md -->
