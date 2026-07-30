---
name: arch/tech-inventory
description: Detect the stack from manifests and lockfiles — languages, frameworks, datastores, IAM, deployment. Facts only; emits a suggested project_description pinning for the ADR-004 profile resolver. Human confirms.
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

<!-- include: path-discipline.md -->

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

<!-- include: standalone-substitution.md -->
