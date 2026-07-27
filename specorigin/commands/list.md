---
name: spor:list
description: Browse changes, specs, plans, runs, and frozen workflows.
tools: [bash, read]
---

# `/spor:list`

<!-- include: path-tokens.md -->
<!-- include: route-attribution.md -->

List items of a given kind under SpecOrigin's project-data layout.

## Usage

```
/spor:list [kind] [--scope SCOPE] [--limit N] [--aspect ASPECT]
```

Where `kind` ∈ `runs | plans | artifacts | workflows | skills | planners`.

`--aspect ASPECT` filters `skills` / `planners` to those declaring `requires_aspects: [ASPECT]` — the applicability view (ADR-012 D3). `--aspect agent_runtime` lists the promptware skills; `--aspect frontend` the frontend-only ones. This replaces the folder-level glance a per-domain scope would have given: applicability is metadata, never location.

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
5. When `--aspect` is given for `skills` / `planners`, read the **Applicability** block of `<framework-root>/specorigin/skills/MANIFEST.md` (or the scope slice under `--scope`) and list only the named entries. An unknown aspect is an error, not an empty result — report the declarable set. For other kinds, `--aspect` is not applicable; say so rather than ignoring it.

## Notes

- This command is read-only. It never mutates plans, runs, or artifacts.
- Use `/spor:show <id>` to inspect a single item in detail.
