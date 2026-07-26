---
name: re/prioritize-requirements
description: Rank the validated requirements set — MoSCoW or weighted (WSJF-style) with explicit criteria, stakeholder weights, and per-item rationale. Feeds pm/schedule sequencing and dev/decompose-tasks ordering. Proposes; the human confirms.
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

<!-- include: path-discipline.md -->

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

<!-- include: standalone-substitution.md -->
