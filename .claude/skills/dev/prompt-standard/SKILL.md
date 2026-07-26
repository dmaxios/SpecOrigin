---
name: dev-prompt-standard
description: House conventions for prompt-shaped artifacts — packaging and required metadata, structure, voice, terseness, untrusted-content delimiting, versioning, and review rules. The coding-standard analogue for promptware.
metadata:
  canonical_name: dev/prompt-standard
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  standalone: true
  consumes:
  - arch/agent-topology/topology.json
  - arch/quality-attributes/quality.json
  produces:
  - dev/prompt-standard/prompt-standard.json
  promotes_to: prompt-standard
---
# `dev/prompt-standard`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Establish the conventions every prompt-shaped artifact in the target follows — skill/agent packaging and required metadata, section structure, voice, length discipline, how untrusted content is delimited, how prompts are versioned and reviewed. Authored once per project, revised when the runtime's packaging contract changes.

The `dev/coding-standard` analogue, and parallel to it rather than downstream: a promptware project generally needs both, since it also contains ordinary code. Not the prompts themselves (the `emit-*` skills), not the context budget (`arch/context-architecture`), not evaluation (`qa/eval-design`).

**Methodology** — primary: the dev aggregate's style-guide-and-convention pattern (as for `dev/coding-standard`) + the promptware overlay's dev row. Full catalog: `docs/methodology/dev-scope.md`; overlay: `docs/methodology/promptware-overlay.md`. SpecOrigin's own `docs/reference/skill-authoring.md` is the reference instance of this artifact — use it as a shape example, never as a claim about the target's conventions.

## Prerequisites

- `parameters.output_dir`; topology + quality attributes per declared consumes.
- Optional: `parameters.tech_profile_effective_path` — the runtime fragment's `dev.prompt-standard` defaults (artifact format, required metadata, voice, admonition style) are the packaging floor; project conventions layer on top and may not contradict them.

## Skill Execution

1. **Fix the packaging contract** from the runtime fragment: file shape, required metadata fields, where each artifact type lives. State which fields are routing surfaces — a description the dispatcher routes on is written information-dense, and a vague one is a routing defect rather than a documentation defect.
2. **Fix the section structure** per artifact type, and require each artifact to say what it is *not* for. Neighbours that do not distinguish themselves get mis-dispatched.
3. **Set voice and length discipline.** Imperative voice; one-line admonitions in preference to multi-line blocks, especially where wording repeats across many artifacts — repeated boilerplate is paid for in context on every dispatch, so it multiplies across the catalog.
4. **Require untrusted-content delimiting** in every artifact that reads external content, in the form the context architecture declared. This is where that structural claim becomes an authoring rule.
5. **Set the versioning and review rules**: canonical source vs generated emissions (emissions are never hand-edited), what a prompt change requires alongside it — per the eval design, a prompt change without a corresponding eval change is a reviewable event.
6. **State length or token budgets per artifact type** where the quality attributes' cost target implies one, and name the escape valve when a budget binds: split the artifact, do not raise the cap.
7. **Record anti-patterns observed in this project**, not a generic list. A standard that names nothing specific to the target will not be followed.

## Outputs

| Artifact | Path |
|---|---|
| `PromptStandard` (packaging contract, section structure per type, voice + length rules, delimiting requirement, versioning + review rules, per-type budgets, project anti-patterns) | `<run-dir>/dev/prompt-standard/prompt-standard.json` |

## Error Handling

Missing topology or quality attributes → structured error. A project convention contradicting the runtime fragment's packaging floor is a **hard fail** — the runtime's contract is not negotiable by house style. A cost target that no per-type budget can satisfy surfaces as an open item with the shortfall stated, and is not silently relaxed.

## Definition of Done

Packaging contract and required metadata are fixed and consistent with the runtime fragment; section structure is defined per artifact type including the not-for rule; voice, length, and delimiting rules are stated; versioning and review rules name the prompt-change-implies-eval-change expectation; every per-type budget traces to a cost target; anti-patterns are project-specific.

## Standalone

Invoked without a plan: ask which runtime the prompts target — that one answer supplies the packaging floor, which is the load-bearing input — plus any conventions the project already follows; default the output root sensibly; emit the standard directly. Per-type budgets are omitted rather than invented when no cost target exists: a budget with no quality attribute behind it is a number pretending to be a decision.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
