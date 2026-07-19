---
name: re-validate-requirements
description: Apply the SpecOrigin requirements-validation rule set to a RequirementsSet; emit a defect list.
metadata:
  canonical_name: re/validate-requirements
  produces:
  - re/validate-requirements/defects.json
  kind: capability
  exec: llm
---
# `re/validate-requirements`

## When to Use

Use this skill to check a `RequirementsSet` against SpecOrigin's validation rule set. Typical positions in a `re/` plan:

- Immediately after `re/extract-requirements` on a fresh extraction.
- After `re/clarification-handler` has applied user answers to a prior defect set (regression check).
- Standalone, when a user wants a diagnostic against an existing artifact.

Do **not** use this skill to score quality holistically — that is `re/quality-scorer`. Validation is rule-based and produces defects; scoring is rubric-based and produces a number.

## Prerequisites

- `parameters.requirements_path` — path to a `RequirementsSet` artifact (typically `<run-dir>/re/extract-requirements/requirements.json`).
- `parameters.run_id` — active run id.
- The path exists and the file validates against the `RequirementsSet` schema (Phase 1+; until then, the shape is `{ run_id, generated_at, requirements: [] }` with the attribute set defined in `re/extract-requirements`).

This skill does not read external sources; it operates only on the structured set.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: IREB CPRE-FL §5 (Requirements Validation and Negotiation) + §3.4 (quality criteria for requirements). Full catalog + supplementary references: `docs/methodology/re-scope.md`.

Apply each rule below to every requirement. A rule produces zero or more defects per requirement; no rule short-circuits the others.

### Rule set (v1)

| Rule id        | Severity | Check                                                                                                  |
| -------------- | -------- | ------------------------------------------------------------------------------------------------------ |
| `R-ATOMIC`     | error    | Single modal-verb clause per requirement. Compound (`A and B`, `X or Y`) → split candidate.             |
| `R-CLARITY`    | error    | No ambiguous terms: *user-friendly*, *fast*, *appropriate*, *intuitive*, *robust*, *seamless*, *easy*. |
| `R-TESTABLE`   | error    | The requirement implies an observable, verifiable check (concrete actor + verb + criterion).            |
| `R-CONSISTENT` | error    | Pairwise check: no two requirements assert directly contradictory criteria on the same actor/object.   |
| `R-TRACEABLE`  | error    | `source_ref` is non-empty and points at a real file/locator.                                            |
| `R-COMPLETE`   | warning  | Required attributes (`id`, `text`, `kind`, `priority`) are populated; defaults are flagged.             |
| `R-PRIORITY`   | warning  | MoSCoW distribution sanity: at least one `must`; no more than 80% `should`; flag absent `wont`.         |
| `R-RELATED`    | info     | If `related_ids[]` references an id, that id exists in the set.                                         |
| `R-DUPLICATE`  | info     | Near-duplicate text (Levenshtein > 0.85 normalized) flagged for review.                                 |

For each defect, emit `{ id, requirement_id, rule, severity, description, suggested_fix }`. The `suggested_fix` is best-effort: split text for `R-ATOMIC`, replacement word for `R-CLARITY`, "add testable criterion" for `R-TESTABLE`, etc. The user's clarification step (`re/clarification-handler`) consumes these.

**Dispatch mode hint:** *light*. Most checks are deterministic regex/string ops; only `R-CLARITY` and `R-TESTABLE` need language judgment, and they are bounded per-requirement work. Inline dispatch is correct for this skill on typical input volumes (≤ a few hundred requirements).

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Defect list        | `<run-dir>/re/validate-requirements/defects.json`        |
| Validation summary | `<run-dir>/re/validate-requirements/summary.md`         |

`defects.json` shape:

```json
{
  "run_id": "...",
  "validated_at": "ISO-8601",
  "requirements_path": "...",
  "rule_set_version": "1.0.0",
  "defects": [{ "id": "D-0001", "requirement_id": "RE-0042", "rule": "R-ATOMIC", "severity": "error", "description": "...", "suggested_fix": "..." }],
  "counts": { "error": 0, "warning": 0, "info": 0 }
}
```

`summary.md` is ≤ 200 words: counts by severity, top three rule violations, paths to the defect file.

## Error Handling

- **Requirements file missing or schema-invalid** — fail with `{ error: "input_invalid", path, schema_errors }`. Do not partially-validate.
- **Empty requirements set (`requirements: []`)** — emit `defects: []` with `summary.md` noting "no requirements to validate". Do not fail; the upstream extractor or governance check will flag this as a `RE-EMPTY` condition.
- **Pairwise check N² blow-up on large sets** — when `requirements.length > 1000`, switch `R-CONSISTENT` to bucketed actor/object grouping (declared in `configs/re/validate-requirements.yaml` once authored). Phase 1 default: linear pairwise.

The orchestrator's uniform retry policy applies.

## Definition of Done

1. Every requirement in the input set has been checked against every rule in the rule set.
2. `defects.json` validates against the `DefectList` schema (Phase 1+) and includes a `counts` block.
3. `summary.md` exists and is ≤ 200 words.
4. The defect ids are stable across reruns on the same input (deterministic ordering).
