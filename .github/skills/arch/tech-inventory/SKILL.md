---
name: arch-tech-inventory
description: Detect the stack from manifests and lockfiles — languages, frameworks, datastores, IAM, deployment. Facts only; emits a suggested project_description pinning for the ADR-004 profile resolver. Human confirms.
metadata:
  canonical_name: arch/tech-inventory
  reads_workspace: true
  kind: capability
  exec: llm
  standalone: true
  consumes: []
  produces:
  - arch/tech-inventory/tech-inventory.json
  promotes_to: inventory
---
# `arch/tech-inventory`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Second structural touch of a brownfield workspace: parse the machine-readable evidence (package.json, pom.xml, pyproject.toml, go.mod, Dockerfiles, lockfiles, CI configs) and record **what is present**. Facts only — *how and why* the stack is used is `arch/architecture-recovery`; declaring the pinning is the user's JUDGE act.

## Prerequisites

- `parameters.workspace_root`; `parameters.output_dir` (orchestrator-supplied).
- Optional: `parameters.project_map_path` — narrows manifest search to mapped surfaces.

## Skill Execution

1. Locate and parse every dependency/build manifest; record language(s), frameworks, datastores, IAM/auth solutions, messaging, deployment targets, with the evidencing file per claim.
2. Map findings onto the `project_description` aspect fields (frontend, backend_language, backend_framework, iam, database, deployment) — `unknown` where evidence is absent; never guess.
3. Emit the inventory including a `suggested_project_description` block for pinning in the project declaration — clearly labeled as a suggestion pending user confirmation.

## Outputs

| Artifact | Path |
|---|---|
| `TechInventory` (facts + evidence + suggested pinning) | `<run-dir>/arch/tech-inventory/tech-inventory.json` |

## Error Handling

No manifests found → emit an inventory of `unknown`s with the search evidence; do not infer a stack from file extensions alone without flagging the weaker evidence class.

## Definition of Done

Every discovered manifest parsed or listed as unparseable; every aspect field filled or `unknown` with reason; every claim carries its evidencing file.

## Standalone

Invoked without a plan: ask for the workspace root (default: CWD) and emit the inventory + suggested pinning directly; pinning confirmation stays with the user.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
