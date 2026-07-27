---
name: spor:validate
description: Schema and content validation for SpecOrigin sources and artifacts.
tools: [bash, read]
---

# `/spor:validate`

<!-- include: path-tokens.md -->
<!-- include: route-attribution.md -->

Run validation across canonical sources, generated artifacts, and project-data files.

## Usage

```
/spor:validate [target] [--strict]
```

Where `target` ∈ `schemas | sources | artifacts | runs | all` (default: `all`).

## Procedure

1. **`schemas`** — JSON Schema 2020-12 sanity-check on every file under `<framework-root>/specorigin/schemas/`. Verifies cross-file `$ref` resolution.
2. **`sources`** — for each canonical source under `specorigin/`:
   - Frontmatter required fields present (`name`, `description`).
   - Tool verbs in `tools:` resolve to the build-step vocabulary table.
   - Prompt-size caps honoured (`orchestrator.md` ≤ hard cap; `<scope>.planner.md` ≤ target).
   - Skill files conform to the six-section skeleton (`When to Use`, `Prerequisites`, `Skill Execution`, `Outputs`, `Error Handling`, `Definition of Done`).
3. **`artifacts`** — promoted artifacts under `<artifacts-dir>/<scope>/` validate against their declared output schemas (when known).
4. **`runs`** — for each `<run-dir>/`: `plan.json` validates against `PlannerOutput`; per-action outputs validate against their skill's output schema; the run tree passes `scripts/validate-run-layout.ts` (artifact folders are skill-named, never action ids).
5. **`all`** — runs every check above.

`--strict` upgrades warnings to errors (e.g., a missing optional metadata field becomes an error).

## Exit codes

- `0` — all checks passed.
- `1` — at least one check failed (details printed).
- `2` — invocation error (target unknown, schema file unreadable, etc.).

## Notes

- This command runs as a **script-first** validator: schema validation, frontmatter checks, and file-shape checks are deterministic and live in scripts under `<framework-root>/specorigin/scripts/`. No LLM round-trips.
- CI invokes this command with `--strict --target all` as a gate on every change.
