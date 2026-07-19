---
name: arch-governance-check
description: Final gate for the arch/ scope. Coverage, ADR completeness, dependency-graph health, fitness coverage, and policy gates from configs/arch/.
metadata:
  canonical_name: arch/governance-check
  produces:
  - arch/governance-check/governance-report.json
  kind: capability
  exec: llm
---
# `arch/governance-check`

## When to Use

Use this skill as the **final action** of an `arch/` plan, before the architecture artifacts are promoted from `<run-dir>/arch/` to `<artifacts-dir>/arch/`. The check produces a pass/fail verdict and an architecture governance report. A failure blocks promotion; a pass allows the orchestrator to copy artifacts forward.

This is a **gate**, not a fix-it pass. If governance fails, the planner re-invokes the relevant earlier skill — `arch/clarification-handler` for ambiguities, or specific design skills for structural defects. `arch/governance-check` itself does not mutate artifacts.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.component_set_path` — `ComponentSet`.
- `parameters.interfaces_path` — `InterfaceContracts`.
- `parameters.data_model_path` — `DataModel`.
- `parameters.fitness_specs_path` — `FitnessSpecs`.
- `parameters.dependency_graph_path` — `DependencyGraph`.
- `parameters.quality_path` — quality report from `arch/quality-attributes`.
- `parameters.integrations_path` (optional) — integration designs (required if any boundary contracts exist).
- `parameters.policy_path` (optional) — `configs/arch/governance.yaml`. Default policies (below) used otherwise.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §4 (SWA and quality — gate concept). Full catalog: `docs/methodology/arch-scope.md`. Execution is **script-first**: every check is a deterministic predicate against a configured threshold. The LLM is not invoked for v2; if a future policy needs judgment, it is added to `configs/arch/governance.yaml` with `method: llm`.

### Phase 2 default policies

| Policy id              | Severity | Check                                                                                                |
| ---------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `GA-COVERAGE`          | block    | Every functional requirement has exactly one owning component.                                       |
| `GA-INTERFACE-COVERAGE`| block    | Every cross-component edge in the dependency graph has at least one interface contract.              |
| `GA-NO-CRITICAL-CYCLES`| block    | `count(cycles where severity == "critical") == 0`. Event-mediated cycles allowed; sync cycles aren't. |
| `GA-NO-ORPHANS`        | block    | No component has `fan_in == 0 AND fan_out == 0` unless explicitly flagged as a system entry point.   |
| `GA-FITNESS-COVERAGE`  | block    | Every non-functional requirement has ≥ 1 fitness function (or a documented `clarification`).         |
| `GA-IDEMPOTENCY`       | block    | Every async interface contract declares an idempotency strategy.                                     |
| `GA-EXTERNAL-DESIGN`   | block    | Every interface with `boundary: external` has a corresponding `integration-design` entry.            |
| `GA-DATA-OWNERSHIP`    | block    | Every persistent entity has exactly one owner component.                                             |
| `GA-QUALITY-FLOOR`     | block    | `quality.overall_score ≥ 0.65`. Lower than `re/governance-check` because architecture LLM-judgment dimensions are noisier; calibrate with measurement. |
| `GA-ADR-PRESENT`       | warn     | ≥ 1 ADR exists in `<artifacts-dir>/arch/decisions/` linked to this run, or run produced only mechanical choices. |
| `GA-VENDOR-LOCK-FLAG`  | warn     | Every `vendor_specific: true` integration has a corresponding ADR documenting the lock-in.           |

### Verdict

- **`pass`** — all `block`-severity policies pass; warnings are recorded but do not block.
- **`fail`** — any `block`-severity policy fails. Promotion is refused.

The verdict is not a single boolean; the report enumerates every policy with `pass | fail | warn | skip` and reasoning.

**Dispatch mode hint:** *light*. Pure file reads + structured comparisons.

## Outputs

| Output             | Path                                                                |
| ------------------ | ------------------------------------------------------------------- |
| Governance report  | `<run-dir>/arch/governance-check/governance-report.json`  |
| Summary            | `<run-dir>/arch/governance-check/summary.md`              |

`governance-report.json` shape mirrors `re/governance-check` output: `verdict`, `policies[]` with per-policy `{id, severity, result, evidence}`, optional `warnings[]`.

## Error Handling

- **Required input missing** — fail with `{ error: "missing_input", policy: "<which-needs-it>" }`. Governance cannot pass on incomplete evidence.
- **Inputs from inconsistent run ids** — fail with `{ error: "input_run_id_mismatch", paths }`.
- **Policy file invalid YAML** — fail with `{ error: "policy_invalid", path }`. No silent fallback to defaults when a policy file is explicitly authored.

## Definition of Done

1. Every policy in the active policy set has been evaluated; the report enumerates each with a result.
2. The `verdict` reflects the union of `block`-severity results.
3. `governance-report.json` validates against the (Phase 2+) `ArchGovernanceReport` schema.
4. `summary.md` is ≤ 200 words; verdict on the first line; failed policies enumerated with reasoning.
