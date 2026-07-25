---
name: spor:list
description: Browse changes, specs, plans, runs, and frozen workflows.
tools: [bash, read]
---

# `/spor:list`

<!-- include: _shared/path-tokens.md -->

List items of a given kind under SpecOrigin's project-data layout.

## Usage

```
/spor:list [kind] [--scope SCOPE] [--limit N]
```

Where `kind` ∈ `runs | plans | artifacts | workflows | skills | planners`.

## Procedure

1. Resolve `kind`. If omitted, prompt or default to `runs`.
2. Look up the resolved root directory:
   - `runs` → `<runs-root>/`
   - `artifacts` → `<artifacts-dir>/<scope>/` (or all scopes if `--scope` not given)
   - `workflows` → `specorigin/workflows/<scope>/`
   - `skills` → `<framework-root>/specorigin/skills/<scope>/`
   - `planners` → `<framework-root>/specorigin/skills/<scope>/plan/` (planning skills, one per scope)
   - `plans` → recent `<run-dir>/plan.json` files
3. Emit a short table — one line per item:
   - Run id / artifact name / workflow name
   - Date (ISO-8601, descending)
   - Status (in-progress / complete / superseded) where applicable
4. Honour `--limit N` (default 20).

## Notes

- This command is read-only. It never mutates plans, runs, or artifacts.
- Use `/spor:show <id>` to inspect a single item in detail.
