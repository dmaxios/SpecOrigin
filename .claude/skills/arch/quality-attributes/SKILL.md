---
name: arch-quality-attributes
description: Score the proposed architecture against the SpecOrigin architecture quality rubric.
metadata:
  canonical_name: arch/quality-attributes
  produces:
  - arch/quality-attributes/quality.json
  promotes_to: quality
  kind: capability
  exec: llm
---
# `arch/quality-attributes`

## When to Use

Use this skill near the end of an `arch/` plan, after components, interfaces, data, and fitness specs are in place. The skill produces a per-attribute score and an overall figure for governance review and subsequent comparison (e.g. evolutionary architecture: did this revision improve maintainability without regressing performance?).

Do **not** confuse this with `arch/governance-check`. Quality scoring produces *numbers*; governance produces *pass/fail*. Both are inputs to a release decision.

## Prerequisites

- `parameters.component_set_path` — `ComponentSet`.
- `parameters.interfaces_path` — `InterfaceContracts`.
- `parameters.data_model_path` — `DataModel` from `arch/data-architecture`.
- `parameters.fitness_specs_path` — `FitnessSpecs` from `arch/fitness-spec`.
- `parameters.dependency_graph_path` — `DependencyGraph`.
- `parameters.run_id` — active run id.
- `parameters.tech_profile_effective_path` (optional) — when the profile declares `agent_runtime`, `arch.quality-attributes.mandatory_attributes` makes token cost and latency **mandatory** attributes alongside task success, and `non_determinism: acknowledged` means an attribute's target is a distribution, not a point value.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §4 (Software architecture and quality) + §1 (Architecture in context — drivers). Full catalog + supplementary references (ISO/IEC 25010 product-quality characteristics, ATAM/SAAM evaluation methods): `docs/methodology/arch-scope.md`. The skill scores eight attributes; weights derive from the project's `configs/arch/quality-rubric.yaml` (when authored; default weights below). Script-first: structural attributes are computed deterministically; semantic attributes need LLM judgment.

### Default rubric (Phase 2)

| Attribute              | Weight | Computation                                                                                            |
| ---------------------- | ------ | ------------------------------------------------------------------------------------------------------ |
| `modifiability`        | 0.20   | LLM judgment: how localized is change for typical evolutions implied by the requirement set? Score 0-1. |
| `performance`          | 0.10   | `count(fitness_functions where characteristic == "performance-efficiency") / count(non-functional with that characteristic)` |
| `security_envelope`    | 0.15   | LLM judgment + structural: how complete is the security characterization (auth on contracts, data sensitivity classified, fitness functions for sec characteristic)? |
| `maintainability`      | 0.15   | Structural: 1 - (cycles_critical / max(1, count(components))) — penalize critical cycles; warn-cycles half-weight. |
| `interoperability`     | 0.10   | `count(external_boundary_contracts) / count(external_systems_in_requirements)` — every external system has a contract? |
| `reliability`          | 0.10   | Structural: every async contract has idempotency declared? `idempotent_async / total_async`.            |
| `traceability`         | 0.10   | Structural: every interface has `source_requirement_ids` non-empty? `traced_interfaces / total_interfaces`. |
| `decision_documentation` | 0.10 | Structural: ratio of non-trivial decisions to ADRs. Heuristic: count interfaces with `boundary: external`, async contracts, and persistence-shape choices; expect ≥ 1 ADR per 3.   |

**Overall score** = `Σ (attribute_score × weight)`. Result in [0, 1].

Six of eight are structural (script-computable from inputs); two (modifiability, security envelope) need LLM judgment. Per the script-first principle, deterministic dimensions run first; LLM is invoked only for the judgment dimensions, with the structural results passed in as evidence.

**Confidence** in [0, 1]: 1.0 when every required input is present and complete; degraded when any input is missing or partial.

**Dispatch mode hint:** *heavy* — even though most computation is deterministic, the LLM-judgment attributes need full input context (component descriptions, requirement texts, etc.).

## Outputs

| Output            | Path                                                                |
| ----------------- | ------------------------------------------------------------------- |
| Quality report    | `<run-dir>/arch/quality-attributes/quality.json`           |
| Summary           | `<run-dir>/arch/quality-attributes/summary.md`             |

`quality.json` shape mirrors `re/quality-scorer` output: `dimensions{}` with per-attribute `{score, weight, method, evidence}`, plus `overall_score` and `confidence`.

## Error Handling

- **Required input missing** — fail with `{ error: "missing_input", attribute, input_path }`. Partial scoring is misleading on architecture; require complete inputs.
- **Inputs from inconsistent run ids** — fail with `{ error: "input_run_id_mismatch", paths }`. Mixing artifacts from different runs produces nonsense scores.
- **LLM judgment dimensions blocked** — emit those dimensions with `score: null, method: "skipped"`; renormalize weights over remaining dimensions; degrade `confidence` and surface the skip in `summary.md`.

## Definition of Done

1. Every attribute in the active rubric has either a numeric score or an explicit `null` with skip reason.
2. `overall_score` and `confidence` are populated.
3. Evidence is recorded for every deterministic dimension (so the score is auditable).
4. `quality.json` validates against the (Phase 2+) `ArchQualityReport` schema.
5. `summary.md` is ≤ 200 words and surfaces the weakest 3 attributes.
