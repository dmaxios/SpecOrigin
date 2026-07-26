---
name: qa-eval-design
description: The evaluation strategy for a non-deterministic system — metric families, deterministic checks vs model-graded judges, sample size, pass thresholds with confidence, and variance handling. The counterpart to test-plan where pass/fail does not hold.
metadata:
  canonical_name: qa/eval-design
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  standalone: true
  consumes:
  - re/extract-requirements/requirements.json
  - arch/agent-topology/topology.json
  - qa/acceptance-criteria/criteria.json
  produces:
  - qa/eval-design/eval-design.json
  promotes_to: evals
---
# `qa/eval-design`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Design how a promptware target is measured: which behaviours are evaluated, by what metric, with what checker, over how many samples, against what threshold. Runs once per system and on revision when behaviour or thresholds change materially.

The distinction from `qa/test-plan` is not scope but *assumption*. A test plan assumes a case passes or fails, reproducibly, once. Here correctness is a score over a sample with variance, and a regression is a threshold breach. Both artifacts coexist: deterministic parts of the system still get tests. Not the cases themselves (`qa/eval-dataset`, which consumes this) and not the runner config (`qa/emit-evals`).

**Methodology** — primary: ISTQB CTFL §Test-design + §Test-monitoring (technique-family placement, entry/exit criteria) + the promptware overlay's evaluation section. Full catalog: `docs/methodology/qa-scope.md`; overlay: `docs/methodology/promptware-overlay.md`. State the grounding honestly in the artifact: evaluation has **no standards body**, and the overlay's assertions stand in for one.

## Prerequisites

- `parameters.output_dir`; requirements + topology + acceptance criteria per declared consumes.
- Optional: `parameters.tech_profile_effective_path` — `qa.eval-design` defaults (metric families, forbidden single-run assertions, required variance reporting, adversarial slice) are constraints.

## Skill Execution

1. **Select metric families** for this system from the profile floor — task success, groundedness, refusal correctness, format adherence, cost/latency — dropping any that do not apply and saying why. A dropped family with no rationale is a coverage gap.
2. **Map each behavioural requirement and acceptance criterion to a metric.** A requirement no metric measures is an open item: either it is untestable as written and belongs back in `re/`, or a metric is missing.
3. **Choose a checker per metric, deterministic first.** A judge is used only where no schema, regex, or programmatic check can settle the case. Record the choice — "we used a judge because it was easier" is the failure this step exists to prevent.
4. **Specify each judge as promptware**: grading model, rubric (version-controlled text, not inline prose), and how judge reliability itself will be checked (agreement against a human-labelled subset).
5. **Set sample size and threshold per metric**, with the confidence the sample supports. A threshold without an *n* is not a threshold. State the variance expected between runs and the flakiness budget — how much movement is noise rather than regression.
6. **Declare the adversarial slice separately** — injection, jailbreak, tool-misuse cases from `sec/agentic-threat-model` — reported on its own, never averaged into task success.
7. **Per agent and end-to-end.** A multi-agent topology needs both: an end-to-end score alone cannot attribute a failure to a stage.
8. **State the gate posture.** Eval thresholds are **advisory** — they inform `pm/gate-policy`, they do not block dispatch. Enforcement as a governance gate is a deliberately open decision; do not write this artifact as though it blocks.

## Outputs

| Artifact | Path |
|---|---|
| `EvalDesign` (metric families + rationale, requirement→metric map, checker per metric, judge specs, sample sizes + thresholds + confidence, variance and flakiness budget, adversarial slice, gate posture) | `<run-dir>/qa/eval-design/eval-design.json` |

## Error Handling

Missing requirements, topology, or acceptance criteria → structured error. A metric specified with a threshold but no sample size is a **hard fail** — it is the shape that silently becomes a bogus gate later. A requirement with no metric is an open item, not a failure. A judge with no reliability check is an open item recorded against the judge, not a silent pass.

## Definition of Done

Every applicable metric family is selected or dropped with rationale; every behavioural requirement maps to a metric or an open item; every metric has a checker with the deterministic-first choice recorded, a sample size, a threshold, and stated variance; every judge names its model, versioned rubric, and reliability check; the adversarial slice is separate; the artifact states that thresholds are advisory.

## Standalone

Invoked without a plan: ask for the behaviours to evaluate (a pasted requirement list or a description of what the agent should do), and for the eval runner if one is already chosen; default the output root sensibly; emit the design directly. Thresholds are advisory here as they are inside the envelope — nothing enforces them either way (ADR-012 D8), so the standalone form loses nothing on that axis. What it does lose: requirement→metric coverage cannot be checked against a real requirements set, so gaps are the user's to spot.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
