---
name: re-glossary
description: Curated domain glossary (IREB-grounded) — terms, definitions, synonyms/forbidden aliases, sources. Feeds term-consistency in validation, ux content, dev naming. Brownfield seeds from architecture-recovery vocabulary.
metadata:
  canonical_name: re/glossary
  reads_workspace: true
  kind: capability
  exec: llm
  standalone: true
  consumes: []
  produces:
  - re/glossary/glossary.json
  promotes_to: glossary
---
# `re/glossary`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Build or extend the project's domain glossary — the terminology contract every artifact should honor (IREB: terminology consistency is requirements-quality bedrock). Greenfield: derive from sources. Brownfield: additionally seed from `arch/architecture-recovery`'s technical-vocabulary section (via parameter), separating domain terms from technical jargon. Not for module/technical concept mapping — that lives in recovery.

## Prerequisites

- `parameters.output_dir`; `parameters.sources[]` (documents under `<sources-dir>`).
- Optional: `parameters.recovery_vocabulary_path`, `parameters.requirements_path` (harvest terms already in use).

## Skill Execution

1. Extract candidate terms from sources (and optional recovery vocabulary / requirements); merge synonyms; flag collisions (one term, two meanings) and aliases to forbid.
2. Define each term in one to three sentences with its evidencing source; mark uncertain definitions as `needs-confirmation` rather than inventing authority.
3. Emit the glossary; collisions and confirmations surface as open items for JUDGE.

## Outputs

| Artifact | Path |
|---|---|
| `Glossary` (terms, definitions, synonyms, forbidden aliases, sources, open items) | `<run-dir>/re/glossary/glossary.json` |
| Rendered glossary | `<run-dir>/re/glossary/glossary.md` |

## Error Handling

No sources and no seeds → structured error; a glossary without evidence is fiction. Collisions are recorded, never silently resolved.

## Definition of Done

Every term has definition + source or `needs-confirmation`; synonym groups merged; collision list present; rendered form matches the JSON.

## Standalone

Invoked without a plan: ask which documents (or pasted text) to derive from, emit directly; confirmations stay with the user.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
