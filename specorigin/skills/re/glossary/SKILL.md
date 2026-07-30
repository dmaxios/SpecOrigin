---
name: re/glossary
description: Curated domain glossary (IREB-grounded) — terms, definitions, synonyms/forbidden aliases, sources. Feeds term-consistency in validation, ux content, dev naming. Brownfield seeds from architecture-recovery vocabulary.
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

<!-- include: path-discipline.md -->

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

<!-- include: standalone-substitution.md -->
