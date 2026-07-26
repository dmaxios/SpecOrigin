---
name: qa-eval-dataset
description: The evaluation cases themselves — nominal, edge, and adversarial slices with expected behaviour expressed as the eval design's metrics allow, plus provenance and representativeness notes per case.
metadata:
  canonical_name: qa/eval-dataset
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  consumes:
  - qa/eval-design/eval-design.json
  - re/business-use-cases/buc-set.json
  produces:
  - qa/eval-dataset/dataset.json
  promotes_to: eval-data
---
# `qa/eval-dataset`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Author the cases the eval design calls for: input, context preconditions, expected behaviour, the metric each case scores against, and which slice it belongs to. Extend the set when behaviour changes or a production failure reveals an uncovered case.

Not the strategy (`qa/eval-design`, which this consumes and must not contradict), not the runner config (`qa/emit-evals`), and not `qa/test-cases` — a test case asserts a deterministic outcome, an eval case supplies a scored expectation.

**Methodology** — primary: ISTQB CTFL §Test-design-techniques (equivalence partitioning and boundary analysis transfer directly to case selection) + the promptware overlay's evaluation section. Full catalog: `docs/methodology/qa-scope.md`; overlay: `docs/methodology/promptware-overlay.md`.

## Prerequisites

- `parameters.output_dir`; eval design + business use cases per declared consumes.
- Optional: `parameters.threat_model_path` (`sec/agentic-threat-model` output) — required in practice to author the adversarial slice; without it, that slice is generic rather than system-specific and must say so.

## Skill Execution

1. **Derive nominal cases** from business use cases and the requirement→metric map. Coverage is measured against that map, not against case count.
2. **Derive edge cases** by partition and boundary reasoning over the inputs: empty, maximal, ambiguous, contradictory, out-of-scope, and the cases where the correct behaviour is to *refuse or escalate* rather than answer.
3. **Derive the adversarial slice** from the threat model's findings — one case per finding whose control is testable. Label the slice; per the eval design it is reported separately, never averaged into task success.
4. **Express expected behaviour in the form the metric supports.** A deterministic metric gets an exact expectation; a judged metric gets rubric-referenced criteria, not a gold answer that the rubric will then be asked to match loosely.
5. **Record provenance per case** — derived from which BUC, requirement, finding, or production incident. A case with no provenance is unmaintainable: nobody can tell later whether it still matters.
6. **Note representativeness** for the set as a whole: what population the nominal slice is meant to stand for, and where it is known to be thin. Silence here reads as a claim of coverage that was never made.
7. **Hold out where the design calls for it** — cases used to check judge reliability are marked and excluded from the reported score.

## Outputs

| Artifact | Path |
|---|---|
| `EvalDataset` (cases with input, preconditions, expected behaviour, metric, slice label, provenance; set-level representativeness notes; hold-out marks) | `<run-dir>/qa/eval-dataset/dataset.json` |

## Error Handling

Missing eval design or BUC set → structured error. A case scoring against a metric the design does not declare is a **hard fail** — the design is authoritative. A metric the design declares with zero cases is an open item naming the gap. Absent threat-model input, emit the adversarial slice as generic with an explicit note; do **not** silently omit the slice.

## Definition of Done

Every metric in the design has at least one case or a recorded gap; every case declares slice, metric, expected behaviour in the metric's form, and provenance; the adversarial slice is labelled and traceable to threat-model findings where available; representativeness limits are stated for the set; hold-out cases are marked.
