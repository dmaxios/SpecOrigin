---
name: dev-emit-prompt
description: Emit a standalone prompt artifact — system prompt, judge rubric, or reusable template — that has no packaging contract of its own, with its context surface, budget, and consumer declared. Inline emission.
metadata:
  canonical_name: dev/emit-prompt
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  standalone: true
  layer: bridge
  delegation: inline
  consumes:
  - dev/prompt-standard/prompt-standard.json
  - arch/context-architecture/context.json
  produces:
  - dev/emit-prompt/manifest.json
  promotes_to: prompts
---
# `dev/emit-prompt`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Emit a prompt that is **not** a skill and **not** an agent: a system prompt loaded by application code, a judge rubric an eval suite references, a template a script fills and sends. These have no packaging contract of their own, which is exactly why they need one written down — a prompt with no declared consumer, surface, or budget is a file nobody can safely change.

Not a skill package (`dev/emit-skill`), not an agent definition (`dev/emit-agent-definition`), not harness configuration (`dev/emit-harness-config`). The test: if a runtime discovers it by its packaging, it is one of those three; if something *loads* it as content, it is this.

**Methodology** — primary: the dev aggregate's emission pattern + the promptware overlay's dev row. Full catalog: `docs/methodology/dev-scope.md`; overlay: `docs/methodology/promptware-overlay.md`.

## Prerequisites

- `parameters.output_dir`; prompt standard + context architecture per declared consumes.
- `parameters.prompt_purpose` — what this prompt is for and what loads it.
- Optional: `parameters.eval_design_path` (required in practice for a judge rubric — the design names the metric the rubric grades and the reliability check it is subject to).

## Skill Execution

1. **Name the consumer first.** What loads this prompt, from where, and when. A prompt whose consumer is unnamed cannot be budgeted, cannot be versioned meaningfully, and cannot be deleted safely — nobody can tell what breaks.
2. **Place it on a context surface** from the context architecture, and take that surface's budget. A prompt that does not fit its surface is an open item with the overage quantified, not a smaller prompt improvised on the spot.
3. **Write to the house standard** — structure, voice, and length discipline from the prompt standard. These artifacts drift furthest from house style precisely because no packaging contract forces them into it.
4. **Delimit untrusted content** explicitly. This is the artifact class most often assembled from user or retrieved input at load time; state which regions are instruction and which are data, and how the boundary survives interpolation.
5. **For a judge rubric**: name the metric it grades, the grading model it is written for, and how the rubric's own reliability is checked (agreement against a human-labelled subset, per the eval design). A rubric is promptware being used to judge promptware; an unversioned or unchecked one makes score movement unattributable between the system and the judge.
6. **Declare the version contract**: this is the canonical source, generated forms are never hand-edited, and what must change alongside it — per the eval design, a prompt change without a corresponding eval change is a reviewable event.
7. **Emit the manifest**: files written, consumer, surface + budget with any overage, delimiting strategy, and — for rubrics — metric, grading model, and reliability check.

## Outputs

| Artifact | Path |
|---|---|
| Emission manifest (files written, consumer, surface + budget, delimiting strategy, rubric metadata where applicable) | `<run-dir>/dev/emit-prompt/manifest.json` |
| The prompt artifact | `<run-dir>/dev/emit-prompt/<name>/` |

## Error Handling

Missing prompt standard → structured error; a prompt emitted with no standard drifts by construction, and this class drifts fastest. Missing context architecture → emit, but record that no surface or budget was assigned and that the prompt is therefore unbudgeted — say it rather than letting silence imply it was checked. An unnamed consumer is a **hard fail**: it is the one fact that makes every later decision about this artifact possible. A judge rubric with no named metric or no reliability check is a **hard fail** — an unchecked judge is a measurement instrument nobody has calibrated.

## Definition of Done

The consumer is named; the prompt sits on a declared surface within its budget or the overage is quantified as an open item; structure and voice match the standard; untrusted-content boundaries are stated and survive interpolation; a rubric names its metric, grading model, and reliability check; the version contract states what must change alongside it; the manifest records all of the above.

## Standalone

Invoked without a plan: ask what loads the prompt and what it is for — the consumer is the load-bearing answer — plus any house conventions in force. Budgeting degrades: with no context architecture there is no surface to place it on, so emit without a budget and say so, rather than asserting a fit that was never computed.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
