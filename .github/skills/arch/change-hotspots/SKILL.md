---
name: arch-change-hotspots
description: Git-history mining — churn hotspots, co-change coupling, recency-weighted risk concentration. Deterministic signal for where brownfield work and review attention should focus first.
metadata:
  canonical_name: arch/change-hotspots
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

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
