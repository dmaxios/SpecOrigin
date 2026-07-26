---
name: re-elicitation-plan
description: Plan requirements elicitation when sources are people, not documents — technique selection per stakeholder group (interview, workshop, observation), question guides, and session sequencing. IREB elicitation techniques grounding.
metadata:
  canonical_name: re/elicitation-plan
  kind: capability
  exec: llm
  standalone: true
  consumes: []
  produces:
  - re/elicitation-plan/elicitation-plan.json
  promotes_to: elicitation
---
# `re/elicitation-plan`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Greenfield (or gaps in brownfield) where knowledge lives in heads: choose elicitation techniques per stakeholder group, produce the question/agenda guides, and sequence the sessions. Executing sessions and synthesizing findings feed back through `re/intake-triage` as new sources. UX user research (usability-oriented) remains `ux/research-plan`; this targets requirements knowledge.

## Prerequisites

- `parameters.output_dir`; `parameters.stakeholders[]` (or `stakeholder_map_path` from pm/stakeholder-map).
- Optional: `parameters.known_gaps[]` (from validation/clarifications — what we need to learn).

## Skill Execution

1. Per stakeholder group: technique selection with rationale (interview / workshop / observation / questionnaire per IREB fit criteria).
2. Per session: goal, guide (questions/agenda), required participants, expected artifact.
3. Sequence sessions (dependencies: whose answers unlock whose questions); note recording/consent needs.

## Outputs

| Artifact | Path |
|---|---|
| `ElicitationPlan` (groups, techniques + rationale, guides, sequence) | `<run-dir>/re/elicitation-plan/elicitation-plan.json` |

## Error Handling

No stakeholders identifiable → structured error pointing at pm/stakeholder-map first. Gaps without a matching session surface as open items.

## Definition of Done

Every stakeholder group has technique + guide; every known gap mapped to a session or open item; sequence rationale explicit.

## Standalone

Invoked without a plan: elicit the stakeholder list interactively and emit the plan directly.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
