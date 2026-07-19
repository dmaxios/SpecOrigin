---
name: arch-emit-fitness-tests
description: Emit executable architecture-fitness-function tests (ArchUnit / NetArchTest / dependency-cruiser / custom) from arch/fitness-spec. Inline (templated emission).
metadata:
  canonical_name: arch/emit-fitness-tests
  layer: bridge
  consumes:
  - arch/fitness-spec/fitness-specs.json
  - arch/component-design/component-set.json
  - arch/dependency-graph/graph.json
  produces:
  - arch/emit-fitness-tests/brief.md
  - arch/emit-fitness-tests/manifest.json
  kind: capability
  exec: llm
---
# `arch/emit-fitness-tests`

## When to Use

Use this skill to emit **executable architecture-fitness-function tests** — automated checks that verify architectural constraints (no circular deps, layering rules, naming conventions, coupling limits). These tests run in CI alongside functional tests but assert architecture, not behavior.

Inline (no subagent) because fitness assertions are templated from `fitness-specs.json`'s structured rules. Distinct from `qa/emit-tests` (which emits functional tests against emitted code); fitness tests assert structural properties of the codebase itself.

Position: after `dev/scaffold-project` (target tree exists) and `arch/fitness-spec` (rules authored). Runs alongside Wave B/C.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source fitness specs** — `fitness-specs.json` entries with `measurement_method: static-analysis` (the subset this skill emits; `runtime-monitor` ones go to `dev/emit-observability-config`)
2. **Source components** — `components.json` for layer / module / package names referenced by fitness rules
3. **Source dependency graph** — `dependency-graph/graph.json` for current dependencies (the baseline; fitness rules assert constraints on this graph)
4. **Tech-stack context** — fitness-test framework: ArchUnit (Java), NetArchTest (.NET), dependency-cruiser (Node/TS), import-linter or pytest-archon (Python), cargo-modules or custom (Rust); some rules can be expressed as ESLint custom rules
5. **Severity → CI behavior mapping** — `block`-severity fitness rules fail CI; `warn`-severity emit reports but don't fail

## Emission procedure

1. **Per language**, emit fitness tests in the framework-conventional location:
   - **Java (ArchUnit)** — `src/test/java/.../architecture/ArchitectureTest.java` with `@AnalyzeClasses` + `ArchRule` declarations
   - **.NET (NetArchTest)** — `tests/Architecture/ArchitectureTests.cs` with `Types.InAssembly(...).Should()...` chains
   - **Node/TS (dependency-cruiser)** — `.dependency-cruiser.cjs` config file with `forbidden`, `allowed`, `severity` rules; runs via `depcruise` in CI
   - **Python (import-linter)** — `.importlinter` config with `contracts[]` (forbidden/layered/independent contracts)
   - **Rust** — emit a custom integration test using `cargo-modules` output parsed into assertions
2. **Per fitness rule**, translate the rule expression into framework-native syntax:
   - "Layer A may not depend on Layer B" → ArchUnit `noClasses().that().resideInAPackage("..a..").should().dependOnClassesThat().resideInAPackage("..b..")` (or equivalent)
   - "Module names must end in `Service`" → `classes().that().resideInAPackage("..service..").should().haveSimpleNameEndingWith("Service")`
   - "Cyclic deps forbidden" → `slices().matching("..(*)..").should().beFreeOfCycles()`
   - "Max coupling 8" → custom assertion or dependency-cruiser `metric` rule
3. **Severity wiring** — `block`-severity rules produce failing assertions; `warn`-severity wrap in `try/catch` or use framework-specific warning level (dependency-cruiser supports per-rule `severity: warn`)
4. **Source linkage** — each emitted test has a code comment citing the fitness-spec id (`@FitnessSpec FS-007`) so a CI failure traces back to the spec entry

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/arch/emit-fitness-tests/brief.md`             |
| Bridge manifest    | `<run-dir>/arch/emit-fitness-tests/manifest.json`        |
| Summary            | `<run-dir>/arch/emit-fitness-tests/summary.md`           |
| Fitness tests      | `<scaffold-project>/...` (framework-conventional location)        |

Manifest follows inline Wave B contract (`delegation: "inline"`, `brief_canonical: false`).

## Quality gates

- **brief_completeness_check** — all 5 sections; `fitness-specs.json` resolvable; component / dependency-graph sources cited
- **emission_consistency_check** — every `static-analysis` fitness rule has a corresponding emitted assertion; every `block`-severity rule causes CI failure when violated; spec-id back-citations present in every emitted test

## Definition of Done

1. `brief.md` populated
2. Per-language fitness-test file emitted in conventional location
3. Every `static-analysis` fitness rule has an assertion
4. Severity-to-CI-behavior mapping correct
5. Spec back-citations in comments
6. Quality gates ran
