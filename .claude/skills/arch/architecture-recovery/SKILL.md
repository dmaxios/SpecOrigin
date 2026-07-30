---
name: arch-architecture-recovery
description: Interpretive as-found architecture — style and patterns in use, module concepts and technical vocabulary, cross-cutting solutions, and the specialities (in-house frameworks, convention deviations) newcomers trip over.
metadata:
  canonical_name: arch/architecture-recovery
  reads_workspace: true
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - arch/project-map/project-map.json
  - arch/tech-inventory/tech-inventory.json
  produces:
  - arch/architecture-recovery/architecture-recovery.json
  promotes_to: recovery
---
# `arch/architecture-recovery`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Third structural touch: read the code the map located, through the stack the inventory established, and judge **how and why** it is built — architectural style, patterns actually in use, module concepts + technical vocabulary, cross-cutting solutions (auth, error handling, persistence idioms), and **specialities**: in-house frameworks, unusual choices, deviations from the stack's conventions. Inventory records what is present; recovery explains how it is used.

## Prerequisites

- `parameters.workspace_root`; `parameters.output_dir`.
- `parameters.project_map_path` + `parameters.tech_inventory_path` (this skill's declared consumes).

## Skill Execution

1. Per mapped module: infer its concept/responsibility and collect its recurring vocabulary.
2. Characterize the overall style (layered, hexagonal, event-driven, DDD leanings, …) with concrete evidence; note where the code contradicts the apparent style.
3. Record cross-cutting solutions and idioms; each with a code-location example.
4. Record specialities explicitly — the "you would not guess this" list is the most valuable section; every entry carries evidence and impact.
5. Emit the technical-vocabulary section for `re/glossary` to consume.

## Outputs

| Artifact | Path |
|---|---|
| `ArchitectureRecovery` (style, concepts, vocabulary, cross-cutting, specialities) | `<run-dir>/arch/architecture-recovery/architecture-recovery.json` |
| As-found architecture brief (rendered) | `<run-dir>/arch/architecture-recovery/as-found.md` |

## Error Handling

Missing map/inventory → structured error naming the prerequisites; never survey blind. Confidence per finding; low-confidence interpretations flagged, not omitted.

## Definition of Done

Every mapped module has a concept entry; style characterized with evidence and contradictions; specialities list present (possibly empty with an explicit "none found"); vocabulary section emitted.

## Standalone

Invoked without a plan: derive the map and inventory interactively first (or accept supplied paths), then recover; findings are advisory outside the envelope.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
