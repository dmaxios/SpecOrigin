---
mode: agent
description: Browse changes, specs, plans, runs, and frozen workflows.
tools:
- run_in_terminal
- read_file
---
# `/spor:list`

**Path tokens.** Prompt surfaces never hardcode data paths (ADR-010 D1). Tokens resolve via `specorigin/scripts/resolve-roots.ts` from the defaults in [`specorigin/configs/paths.yaml`](../../specorigin/configs/paths.yaml) — anchored targets map to the `.specorigin/` placement map, legacy embedded to the `data_root` layout: `<runs-root>` (all runs), `<run-dir>` (= `<runs-root>/<run-id>`), `<sources-dir>`, `<artifacts-dir>` (promoted, human-facing), `<audit-dir>` (WORM), `<archive-dir>`. `<framework-root>` is the framework repo itself (absolute; from the same resolver) — file-access references to canonical framework files are always `<framework-root>/specorigin/…`, never CWD-relative: in workbench mode the session runs in the *target*, where a bare `specorigin/` does not exist. The orchestrator resolves once at bootstrap and supplies concrete paths at dispatch. Emitted *code* is staged under `<run-dir>/<scope>/<skill-name>/` and lands in the workspace source tree only via governed integration — never under `<artifacts-dir>` or `.specorigin/`.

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
