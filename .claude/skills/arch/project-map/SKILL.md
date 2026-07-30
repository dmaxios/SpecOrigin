---
name: arch-project-map
description: Brownfield structural inventory — directory roles, entry points, module boundaries, build/test surfaces and their health. The "where is what" map every downstream skill navigates by.
metadata:
  canonical_name: arch/project-map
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

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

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
5. **Measure magnitude** — file count, **text-surface** byte total, directory and module counts, and a derived band.

   **`bytes` counts text only, and you must verify content rather than trust extensions.** Measured on a real 12,135-file .NET solution: 35 % of bytes were text, the rest binary, documents and build output — so counting everything would have overestimated that target **~2.8×**, invisibly, because the number still looks like a measurement. Record `text_share_of_bytes`; a low share is a signal about the target, not noise.

   **Use `file` to classify, not an extension allowlist.** A first pass at this measurement used an allowlist and reported 23 % — wrong by half, because `.resx`, `.csproj`, `.config`, `.wxs`, `.rdl` and a test framework's own `.tc*` family are all plainly text and an allowlist files whatever it does not recognise as non-text. That failure mode is not specific to .NET: it recurs on any stack whose conventions the author did not happen to know.

   **Exclude vendored code and build output too — by the *resolved tech profile's* conventions, not a fixed list.** The same target contained no `node_modules` and one `bin/`: a JS/Python-shaped list matches almost nothing on a .NET tree, where it is `bin/`, `obj/`, `packages/`, `.vs/`. Record every exclusion in `magnitude.excluded[]` so the number can be reconciled against the tree.

   **Documents are excluded from `bytes` but not discarded** — record their volume under `reason: document`. A `re/` skill reading requirement documents legitimately cares about 49 MB of `.docx`/`.pdf` even though a code-reading skill does not.

   **If enumeration was capped** — depth limit, unreadable subtrees, timeout — set `magnitude.is_lower_bound: true` and record `depth_capped_at`. A capped count undercounts, and every downstream estimate derived from it is low; saying so is the difference between a small number and a number nobody should trust.

## Outputs

| Artifact | Path |
|---|---|
| `ProjectMap` (dir roles, entry points, boundaries, surfaces + health, **magnitude**) | `<run-dir>/arch/project-map/project-map.json` — schema: [`ProjectMap.schema.yaml`](../../../../specorigin/schemas/ProjectMap.schema.yaml) |
| Rendered map (one page) | `<run-dir>/arch/project-map/project-map.md` |

## Error Handling

Workspace unreadable or empty → structured error; never fabricate structure. Oversized trees: cap depth, and record it as `magnitude.is_lower_bound: true` + `depth_capped_at` — not merely as prose, because the cost estimator (ADR-015 D3.2) reads this magnitude and a silent undercount makes every downstream projection low.

## Definition of Done

Every top-level directory classified or explicitly `unclassified`; entry points and build/test surfaces listed with evidence; health recorded or marked not-attempted.

## Standalone

Invoked without a plan: ask for the workspace root (default: CWD), survey, and emit the map directly. Governance is advisory outside the envelope.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
