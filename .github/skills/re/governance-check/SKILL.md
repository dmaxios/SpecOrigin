---
name: re-governance-check
description: Final gate for the re/ scope. Completeness, traceability, and policy gates from configs/re/.
metadata:
  canonical_name: re/governance-check
  produces:
  - re/governance-check/governance-report.json
  kind: capability
  exec: llm
---
# `re/governance-check`

## When to Use

Use this skill as the **final action** of an `re/` plan, before the requirements set is promoted from `<run-dir>/re/` to `<artifacts-dir>/re/`. The check produces a pass/fail verdict and a human-readable governance report. A failure blocks promotion; a pass allows the orchestrator to copy artifacts forward.

This is a **gate**, not a fix-it pass. If governance fails, the planner re-invokes earlier skills (`re/clarification-handler`, `re/validate-requirements`) or surfaces a clarification — `re/governance-check` itself does not mutate the requirements set.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.requirements_path` — path to the `RequirementsSet`.
- `parameters.defects_path` — `defects.json` from `re/validate-requirements`.
- `parameters.quality_path` — `quality.json` from `re/quality-scorer`.
- `parameters.bucs_path` (optional) — `buc-set.json` if BUCs are in scope.
- `parameters.policy_path` (optional) — path to `configs/re/governance.yaml`. If absent, the skill uses Phase 1 default policies (below).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: IREB CPRE-FL §6 (Requirements Management — baseline approval, traceability completeness, configuration control). Full catalog: `docs/methodology/re-scope.md`. Execution is **script-first**: every check is a deterministic boolean against a configured threshold. The LLM is not invoked for v1; if a future policy needs judgment, it is added to `configs/re/governance.yaml` with an explicit `method: llm` flag.

### Phase 1 default policies

Used when `configs/re/governance.yaml` is absent. Documented here so the gate is self-explanatory until the config is authored.

| Policy id            | Severity | Check                                                                              |
| -------------------- | -------- | ---------------------------------------------------------------------------------- |
| `G-COMPLETENESS`     | block    | `requirements.length > 0`                                                          |
| `G-TRACEABILITY`     | block    | All requirements have non-empty `source_ref`.                                      |
| `G-NO-BLOCKERS`      | block    | `defects.counts.error == 0`                                                        |
| `G-QUALITY-FLOOR`    | block    | `quality.overall_score ≥ 0.70`                                                     |
| `G-WARN-FLOOR`       | warn     | `defects.counts.warning ≤ 0.20 × requirements.length`                              |
| `G-BUC-COVERAGE`     | warn     | If `bucs_path` present: every BUC has ≥ 1 `source_requirement_ids[]`.              |
| `G-MOSCOW-MUST`      | block    | At least one requirement with `priority: must`.                                    |
| `G-PROVENANCE`       | warn     | `provenance.json` from extraction is present and references existing source paths. |

### Verdict

- **`pass`** — all `block`-severity policies pass; warnings are recorded but do not block.
- **`fail`** — any `block`-severity policy fails. Promotion is refused.

The verdict is not a single boolean; the report enumerates every policy with `pass | fail | warn | skip` and reasoning.

**Dispatch mode hint:** *light*. Inline dispatch — pure file reads + structured comparisons.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Governance report  | `<run-dir>/re/governance-check/governance-report.json`  |
| Summary            | `<run-dir>/re/governance-check/summary.md`              |

`governance-report.json` shape:

```json
{
  "run_id": "...",
  "checked_at": "ISO-8601",
  "policy_set": { "version": "1.0.0", "source": "default" },
  "verdict": "pass",
  "policies": [
    { "id": "G-COMPLETENESS", "severity": "block", "result": "pass", "evidence": { "count": 42 } },
    { "id": "G-QUALITY-FLOOR", "severity": "block", "result": "pass", "evidence": { "score": 0.78, "threshold": 0.70 } }
  ]
}
```

`summary.md` is ≤ 200 words: verdict, count of pass/fail/warn, the failed policies if any, with one-line rationale per failure.

## Error Handling

- **Required input missing** (`requirements_path`, `defects_path`, or `quality_path`) — fail with `{ error: "missing_input", policy: "<which-needs-it>" }`. Governance cannot pass on incomplete evidence.
- **Policy file invalid YAML** — fail with `{ error: "policy_invalid", path }`. Do not fall back to defaults silently when the user explicitly authored a policy file.
- **Policy file references unknown policy id** — fail with `{ error: "unknown_policy_id", id, valid_ids }`.

## Definition of Done

1. Every policy in the active policy set has been evaluated; the report enumerates each with a result.
2. The `verdict` reflects the union of `block`-severity results.
3. `governance-report.json` validates against the (Phase 1+) `GovernanceReport` schema.
4. `summary.md` is ≤ 200 words and clearly states the verdict on the first line.
