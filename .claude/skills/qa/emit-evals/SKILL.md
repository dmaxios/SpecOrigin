---
name: qa-emit-evals
description: Emit an executable eval suite in the pinned runner's format from the eval design, dataset and adversarial slice — config, cases, assertions, thresholds. Runner-neutral body; the eval_runner fragment carries the specifics. Inline.
metadata:
  canonical_name: qa/emit-evals
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  - eval_runner
  standalone: true
  layer: bridge
  delegation: inline
  consumes:
  - qa/eval-design/eval-design.json
  - qa/eval-dataset/dataset.json
  - qa/adversarial-suite/adversarial-cases.json
  produces:
  - qa/emit-evals/manifest.json
  promotes_to: evals
---
# `qa/emit-evals`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Turn the declared eval design, dataset and adversarial slice into a suite the pinned runner can execute: config file, cases, assertions, thresholds, and the reporting split the design requires. Templated transformation of declared inputs — the judgment already happened upstream.

Not the strategy (`qa/eval-design`), not the cases (`qa/eval-dataset`, `qa/adversarial-suite`), and not test emission (`qa/emit-tests` — a test asserts a deterministic outcome, an eval scores a sample).

**Methodology** — primary: the emission pattern shared with the other `emit-*` skills + the promptware overlay's evaluation section. Full catalog: `docs/methodology/qa-scope.md`; overlay: `docs/methodology/promptware-overlay.md`.

## Runner neutrality

This skill's body names no runner. It reads `parameters.tech_profile_effective_path` and emits against whatever the `eval_runner` aspect resolved — file layout, config shape and assertion vocabulary all come from that fragment, exactly as `dev/emit-api` picks Spring Boot vs FastAPI from the tech profile (ADR-012 D5). Adding a runner is a fragment, never an edit here.

Because a runner is genuinely required, this skill declares **two** aspects. A project with `agent_runtime` pinned but `eval_runner: none` is correctly out of scope: the design and cases are still worth producing, but there is nothing to emit them into.

## Prerequisites

- `parameters.output_dir`; eval design + dataset + adversarial suite per declared consumes.
- `parameters.tech_profile_effective_path` — required in practice; without the runner fragment there is no target format.

## Skill Execution

1. **Take the runner's contract from the fragment**: config file name, suite layout, and the assertion families it declares. Use only vocabulary the fragment names — reaching for an assertion the fragment does not declare emits a suite that fails at load rather than at evaluation.
2. **Order assertions deterministic-first** per the design. A case a schema or regex check can settle never pays for a judge.
3. **Emit judges as configured artifacts**: grading model and rubric referenced as versioned files, not inlined prose. An inlined rubric makes score movement unattributable between the system and the judge.
4. **Carry thresholds and sample counts verbatim** from the design. Do not round, infer, or supply a default for a threshold the design left open — an open threshold is emitted as an explicit gap, because a fabricated one silently becomes a gate later.
5. **Keep the adversarial slice separate** in the emitted structure, so the runner reports it on its own rather than folding it into task success.
6. **Wire cost and latency capture** if the runner supports it; record its absence if not.
7. **Emit the manifest**: files written, runner and fragment used, threshold/sample values carried, judges configured, and every gap — an open threshold, an unsupported assertion, a case the runner cannot express.

## Outputs

| Artifact | Path |
|---|---|
| Emission manifest (files written, runner + fragment, thresholds carried, judges configured, gaps) | `<run-dir>/qa/emit-evals/manifest.json` |
| The eval suite | `<run-dir>/qa/emit-evals/<suite-layout-per-fragment>/` |

## Error Handling

Missing design, dataset or adversarial suite → structured error. No `eval_runner` resolved → structured error naming the aspect; this skill cannot pick a runner on the project's behalf. A design assertion the runner cannot express → recorded as a **gap in the manifest and the case is still emitted with the closest supported assertion plus a note** — silently downgrading it would make the suite claim coverage it does not have. A threshold absent from the design → **hard fail**; inventing one manufactures a gate.

## Definition of Done

Every case in the dataset and adversarial suite is emitted or recorded as a gap; assertions use only the fragment's declared vocabulary and run deterministic-first; thresholds and sample counts match the design exactly; judges reference versioned rubrics; the adversarial slice is separately reported; the manifest lists every gap.

## Standalone

Invoked without a plan: ask for the cases and the runner, default the output root sensibly, and emit the suite directly. Thresholds are the one thing not to improvise — with no design to carry them from, emit the suite with thresholds left explicitly open and say so, rather than seeding plausible numbers a reader will mistake for decisions.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
