---
name: arch-fitness-spec
description: Define fitness functions — measurable thresholds for architecture characteristics — derived from non-functional requirements.
metadata:
  canonical_name: arch/fitness-spec
  produces:
  - arch/fitness-spec/coverage.json
  - arch/fitness-spec/fitness-specs.json
  kind: capability
  exec: llm
---
# `arch/fitness-spec`

## When to Use

Use this skill to translate non-functional requirements (performance, scalability, availability, security envelope, modifiability, etc.) into **fitness functions**: machine-checkable or operator-checkable criteria with concrete thresholds. Typical position: after `arch/component-design` and `arch/data-architecture`, before `arch/quality-attributes`.

Do **not** use this skill to define functional requirements as fitness functions. A fitness function is *about a quality the architecture exhibits*, not *about a feature the system performs*.

## Prerequisites

- `parameters.requirements_path` — `RequirementsSet` (must have `kind: non-functional` or `kind: constraint` entries).
- `parameters.component_set_path` (optional) — `ComponentSet`. If provided, fitness functions are scoped to specific components where applicable.
- `parameters.run_id` — active run id.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §4 (Software architecture and quality). Full catalog + supplementary references (*Building Evolutionary Architectures*, ISO/IEC 25010 quality characteristics): `docs/methodology/arch-scope.md`. A fitness function has four required parts: a *characteristic* (what quality), a *measurable* (what to observe), a *threshold* (the number), and a *measurement-method* (how the check runs).

Procedure:

1. **Map non-functional requirements to characteristics.** Group `kind: non-functional` requirements by their dominant ISO/IEC 25010 characteristic: *performance efficiency*, *reliability*, *security*, *maintainability*, *portability*, *usability*, *compatibility*, *functional suitability*. A requirement may map to a primary characteristic + secondary; record both.
2. **For each requirement, derive ≥ 1 fitness function:**
   - `id` — `FF-<NNNN>` allocated sequentially.
   - `requirement_id` — back-reference to the source requirement.
   - `characteristic` — the ISO/IEC 25010 attribute.
   - `measurable` — the observable variable (e.g. *p99 screen-load latency*, *audit-log-event count per write*, *cyclomatic complexity per component*).
   - `threshold` — concrete number with units (`≤ 2000ms`, `≥ 99.5%`, `= 1`). Reject adjectives.
   - `measurement_method` — `automated-test | runtime-monitor | static-analysis | manual-review`. Each method has a follow-on field:
     - `automated-test` → test framework or check name.
     - `runtime-monitor` → metric path / dashboard ref.
     - `static-analysis` → tool name + rule id.
     - `manual-review` → review cadence (`per-release | quarterly | annual`).
   - `severity` — `block` (failure halts release) | `warn` (failure surfaces but does not halt) | `info` (tracked for trend).
   - `applies_to[]` — component ids when scoped; empty list means system-wide.
3. **Reject vague thresholds.** When a source requirement uses adjectives ("fast", "scalable", "robust") and the prerequisites do not include a quantification, surface a `clarifications_needed[]` item asking the user for a number. Do not invent thresholds.
4. **Coverage.** Every non-functional requirement should have ≥ 1 fitness function. Constraints (`kind: constraint`) get fitness functions too when they are observable; pure policy constraints (e.g. "must comply with GDPR") map to `manual-review` with a documented review cadence.

**Dispatch mode hint:** *light* on inputs ≤ ~15 NFRs. *heavy* when the source set is large or when measurement-method derivation requires consulting tool catalogs.

## Outputs

| Output            | Path                                                                |
| ----------------- | ------------------------------------------------------------------- |
| Fitness spec set  | `<run-dir>/arch/fitness-spec/fitness-specs.json`           |
| Coverage map      | `<run-dir>/arch/fitness-spec/coverage.json`                |
| Summary           | `<run-dir>/arch/fitness-spec/summary.md`                   |

`fitness-specs.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "fitness_functions": [{
    "id": "FF-0001", "requirement_id": "RE-0013",
    "characteristic": "performance-efficiency",
    "measurable": "p99 screen-load latency",
    "threshold": "≤ 2000ms",
    "measurement_method": "runtime-monitor",
    "method_ref": "metrics:simplestock.screen.load.p99",
    "severity": "block",
    "applies_to": []
  }]
}
```

## Error Handling

- **Vague threshold without quantification** — emit a partial result with quantifiable fitness functions, plus a `clarifications_needed[]` item for each vague case. Status: `partial_with_clarifications`. Never invent numbers.
- **Requirement with `kind: functional`** — silently skip (functional requirements are not fitness candidates) and record the skip in `coverage.json` for transparency.
- **Threshold with units missing** — fail with `{ error: "threshold_no_units", ff_id }`. A unitless number is meaningless.

## Definition of Done

1. Every non-functional requirement and constraint has either ≥ 1 fitness function or a clarification item explaining why one couldn't be derived.
2. Every fitness function has all four required parts (characteristic, measurable, threshold, measurement-method).
3. Every threshold has units.
4. `fitness-specs.json` validates against the (Phase 2+) `FitnessSpecs` schema.
5. `summary.md` is ≤ 200 words and lists fitness-function counts by severity and by characteristic.
