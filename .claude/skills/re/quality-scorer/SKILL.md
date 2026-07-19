---
name: re-quality-scorer
description: Score a RequirementsSet against the SpecOrigin RE quality rubric.
metadata:
  canonical_name: re/quality-scorer
  produces:
  - re/quality-scorer/quality.json
  kind: capability
  exec: llm
---
# `re/quality-scorer`

## When to Use

Use this skill to compute an overall quality score and per-dimension breakdown for a `RequirementsSet`. Typical positions:

- After `re/validate-requirements` (using its defect counts as one input).
- Standalone, when a user wants a snapshot of where a requirements set stands.
- Before promotion to `<artifacts-dir>/re/`, as one of the inputs `re/governance-check` reads.

Do **not** confuse this with validation. Validation is rule-based and produces defects; scoring is rubric-based and produces a number in [0, 1] plus a per-dimension breakdown.

## Prerequisites

- `parameters.requirements_path` — path to the `RequirementsSet`.
- `parameters.defects_path` (optional) — `defects.json` from `re/validate-requirements`; if absent, the rubric uses only the structured set (clarity / atomicity dimensions degrade gracefully).
- `parameters.run_id` — active run id.
- `parameters.rubric_version` (optional) — pin a specific rubric version. Default: latest.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: IREB CPRE-FL §3.4 (quality criteria for requirements: complete, consistent, unambiguous, testable, traceable, feasible). Full catalog + supplementary references: `docs/methodology/re-scope.md`. Rubric v1 has six dimensions, each scored in [0, 1]; the overall score is a weighted average.

### Rubric v1.0.0

| Dimension       | Weight | Computation                                                                                                |
| --------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| `coverage`      | 0.20   | LLM judgment: *do the requirements address all stakeholder concerns identifiable from sources?* 0-1 scale. |
| `clarity`       | 0.20   | `1 - (clarity_defects / total_requirements)` from `defects.json`; floor 0.                                  |
| `atomicity`     | 0.15   | `1 - (atomic_defects / total_requirements)`.                                                                |
| `traceability`  | 0.15   | `count(req has non-empty source_ref) / total_requirements`.                                                 |
| `testability`   | 0.20   | LLM judgment per requirement: *can this be tested?* — average across set.                                   |
| `priority`      | 0.10   | MoSCoW distribution sanity score (declared in `configs/re/quality-scorer.yaml`); penalizes ≥ 80% in one bucket, no `must`, etc. |

Three of the six dimensions are **deterministic** (clarity, atomicity, traceability — pure script work using defect counts and field presence); two require **LLM judgment** (coverage, testability); priority is a hybrid (script computes distribution, no LLM needed). Script-first: the deterministic dimensions are computed in a script and the LLM is only invoked for the judgment dimensions.

**Overall score** = `Σ (dimension_score × weight)`. Result in [0, 1].

### Rubric v1.1.0 (draft — opt-in via `rubric_version: "1.1.0"`)

Adds two dimensions surfaced by an audit against an external maturity-assessment framework: **consistency** (cross-requirement contradiction / duplication) and **feasibility** (apparent implementability against the pinned tech profile). Both gaps are real — v1.0.0 cannot detect a requirements set that says "must support offline" in §3 and "must be online-only" in §5, nor flag a requirement that asks for a capability the tech profile excludes.

| Dimension       | Weight | Computation                                                                                                |
| --------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| `coverage`      | 0.18   | unchanged.                                                                                                  |
| `clarity`       | 0.18   | unchanged.                                                                                                  |
| `atomicity`     | 0.13   | unchanged.                                                                                                  |
| `traceability`  | 0.13   | unchanged.                                                                                                  |
| `testability`   | 0.18   | unchanged.                                                                                                  |
| `priority`      | 0.10   | unchanged.                                                                                                  |
| `consistency`   | 0.05   | LLM judgment: *do any pair of requirements contradict, duplicate, or refer ambiguously to the same concept under different names?* Score = `1 - (consistency_defects / total_requirements)`; a defect counts at most once per pair. |
| `feasibility`   | 0.05   | LLM judgment with tech-profile context: *does the pinned tech profile (when present) provide a plausible path to satisfying the requirement?* Per-requirement; average across set. Degrades to `null` (skipped) when no tech profile is pinned. |

v1.0.0 stays the **default** to keep existing measurement runs comparable. Pin v1.1.0 explicitly via `parameters.rubric_version: "1.1.0"` to opt in. The `quality.json` artifact records the rubric version used; downstream consumers must check it before comparing scores across runs.

**Overall score (v1.1.0)** = `Σ (dimension_score × weight)`. When `feasibility` is skipped (no tech profile), its weight is redistributed proportionally to the remaining dimensions.

**Confidence** — emit a confidence value in [0, 1] alongside the score: 1.0 when defects.json is present and source set is intact; degraded when defects.json is absent or LLM dimensions had to default.

**Dispatch mode hint:** *heavy* on sets > ~50 requirements (testability is per-requirement LLM work). Single-shot subagent is correct; parallel replicas pay off when the input set partitions cleanly into batches of ~25 requirements.

## Outputs

| Output            | Path                                                                |
| ----------------- | ------------------------------------------------------------------- |
| Quality report    | `<run-dir>/re/quality-scorer/quality.json`                |
| Summary           | `<run-dir>/re/quality-scorer/summary.md`                  |

`quality.json` shape:

```json
{
  "run_id": "...",
  "scored_at": "ISO-8601",
  "rubric_version": "1.0.0",
  "requirements_path": "...",
  "defects_path": "...",
  "dimensions": {
    "coverage":     { "score": 0.0, "weight": 0.20, "method": "llm" },
    "clarity":      { "score": 0.0, "weight": 0.20, "method": "deterministic", "evidence": { ... } },
    "atomicity":    { "score": 0.0, "weight": 0.15, "method": "deterministic" },
    "traceability": { "score": 0.0, "weight": 0.15, "method": "deterministic" },
    "testability":  { "score": 0.0, "weight": 0.20, "method": "llm" },
    "priority":     { "score": 0.0, "weight": 0.10, "method": "deterministic" }
  },
  "overall_score": 0.0,
  "confidence": 0.0
}
```

`summary.md` is ≤ 200 words: overall score, per-dimension breakdown, top three weakest dimensions with one-line rationale.

## Error Handling

- **Requirements file missing or schema-invalid** — fail with `{ error: "input_invalid", path }`.
- **Defects file missing** — proceed; degrade `confidence` and emit a `notes` entry. Do not fail.
- **LLM judgment dimensions blocked** (e.g. parameter cap exceeded) — emit those dimensions with `score: null, method: "skipped"`, recompute `overall_score` over the populated dimensions only with renormalized weights, and degrade `confidence`. Surface the skip in `summary.md`.

## Definition of Done

1. Every dimension has either a numeric score or an explicit `null` with a skip reason.
2. `overall_score` and `confidence` are populated.
3. `quality.json` validates against the (Phase 1+) `QualityReport` schema.
4. `summary.md` is ≤ 200 words and surfaces the weakest dimensions.
