---
name: re-prioritize-requirements
description: Rank the validated requirements set — MoSCoW or weighted (WSJF-style) with explicit criteria, stakeholder weights, and per-item rationale. Feeds pm/schedule sequencing and dev/decompose-tasks ordering. Proposes; the human confirms.
metadata:
  canonical_name: re/prioritize-requirements
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - re/extract-requirements/requirements.json
  - re/business-use-cases/buc-set.json
  produces:
  - re/prioritize-requirements/priorities.json
  promotes_to: priorities
---
# `re/prioritize-requirements`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

After validation: rank the set with an explicit scheme (MoSCoW default; weighted WSJF-style when value/cost signals exist). Every ranking carries its rationale and the criteria weights used — a priority without a why is a preference. Consumed downstream by `pm/schedule` and `dev/decompose-tasks` via parameter injection.

## Prerequisites

- `parameters.output_dir`; requirements + BUCs per declared consumes.
- Optional: `parameters.scheme` (moscow|weighted), `parameters.stakeholder_weights`, `parameters.constraints[]` (deadlines, dependencies).

## Skill Execution

1. Fix the scheme + criteria; surface them for confirmation before ranking when interactive.
2. Rank every requirement; ties broken explicitly; conflicts between stakeholder weights surfaced, not averaged away.
3. Emit priorities with per-item rationale + the unranked list (insufficient information) as open items.

## Outputs

| Artifact | Path |
|---|---|
| `Priorities` (scheme, criteria, ranked items + rationale, open items) | `<run-dir>/re/prioritize-requirements/priorities.json` |

## Error Handling

Missing requirements → structured error. A scheme change after ranking is a re-run, never an in-place edit.

## Definition of Done

Every requirement ranked or listed open with reason; scheme + criteria recorded; conflicts surfaced.

## Standalone

Invoked without a plan: ask for the requirements (path or pasted list) and scheme, rank interactively, emit directly.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
