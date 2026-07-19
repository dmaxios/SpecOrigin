---
name: ux-governance-check
description: Final gate for the ux/ scope. Persona evidence, journey coverage, IA traceability, accessibility coverage, configured policy gates from configs/ux/.
metadata:
  canonical_name: ux/governance-check
  produces:
  - ux/governance-check/governance-report.json
  kind: capability
  exec: llm
---
# `ux/governance-check`

## When to Use

Use this skill as the **final action** of a `ux/` plan, before UX artifacts are promoted from `<run-dir>/ux/` to `<artifacts-dir>/ux/`. Produces pass/fail verdict and a UX-stage governance report.

This is a **gate**, not a fix-it pass. If governance fails, the planner re-invokes earlier `ux/*` skills or surfaces clarifications.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.research_plan_path` — from `ux/research-plan`.
- `parameters.personas_path` — from `ux/personas`.
- `parameters.journey_maps_path` — from `ux/journey-map`.
- `parameters.ia_path` — from `ux/information-architecture`.
- `parameters.interactions_path` — from `ux/interaction-design`.
- `parameters.accessibility_spec_path` — from `ux/accessibility-spec`.
- `parameters.usability_test_plan_path` — from `ux/usability-test-plan`.
- `parameters.wireframe_specs_path` (optional) — from `ux/wireframe-spec` if produced.
- `parameters.clickdummy_specs_path` (optional) — from `ux/clickdummy-spec` if produced.
- `parameters.policy_path` (optional) — `configs/ux/governance.yaml`. v3 default policies (below) used otherwise.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §6 (Conducting usability evaluation — gate concept on evaluation results). Full catalog: `docs/methodology/ux-scope.md`. Execution is **script-first**: every check is a deterministic predicate.

### v3 default policies

| Policy id              | Severity | Check                                                                                                  |
| ---------------------- | -------- | ------------------------------------------------------------------------------------------------------ |
| `GU-PERSONA-EVIDENCE`  | block    | Every persona's `evidence_refs[]` is non-empty.                                                        |
| `GU-PERSONA-COVERAGE`  | block    | Every BUC primary actor maps to at least one persona.                                                  |
| `GU-JOURNEY-COVERAGE`  | block    | Every (persona × goal) pair has at least one journey map (current or future state).                    |
| `GU-IA-COVERAGE`       | block    | Every BUC primary flow has an IA entry point.                                                          |
| `GU-INTERACTION-STATES`| block    | Every interaction has all five states (empty / loading / success / error / partial) addressed.        |
| `GU-A11Y-COVERAGE`     | block    | Every required WCAG criterion at the target level has at least one applied requirement.               |
| `GU-USABILITY-TASKS`   | block    | Every persona has a participant pool target; every critical-path journey has at least one task.       |
| `GU-WIREFRAME-COVERAGE`| warn     | If wireframe-specs are produced, every IA entry point has a corresponding wireframe.                  |
| `GU-CLICKDUMMY-PATHS`  | warn     | If clickdummy-specs are produced, every critical-path journey has a corresponding clickdummy scenario.|
| `GU-OPPORTUNITY-FEED`  | warn     | Opportunities surfaced by `ux/journey-map` are linked to addressing BUCs / fitness functions / consultations to other planners. |
| `GU-PAIN-EVIDENCE`     | warn     | Every pain_point in journey maps cites at least one research evidence ref.                            |

### Verdict

- **`pass`** — all `block`-severity policies pass.
- **`fail`** — any `block`-severity policy fails. Promotion refused.

**Dispatch mode hint:** *light*. Structural checks.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Governance report  | `<run-dir>/ux/governance-check/governance-report.json`  |
| Summary            | `<run-dir>/ux/governance-check/summary.md`              |

## Error Handling

- **Required input missing** — fail with `{ error: "missing_input", policy }`.
- **Inputs from inconsistent run ids** — fail.
- **Policy file invalid** — fail.

## Definition of Done

1. Every active policy evaluated.
2. Verdict reflects union of `block`-severity results.
3. `governance-report.json` validates against the (v3+) `UxGovernanceReport` schema.
4. `summary.md` is ≤ 200 words; verdict on first line; failed policies enumerated.
