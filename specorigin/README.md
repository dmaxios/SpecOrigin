# `specorigin/` — canonical framework source of truth

This directory holds the **hand-edited canonical sources** for the SpecOrigin framework. Per [ADR-001](../docs/decisions/ADR-001-specorigin-architecture.md) §Runtime-Neutrality, runtime-specific artifacts under `.github/` and `.claude/` are **generated** by `specorigin build` from these sources — never hand-edited.

## Layout

```text
specorigin/
├── meta/                                # single meta-orchestrator (cross-scope conductor)
│   └── meta-orchestrator.md
├── planners/                            # one planner per scope (flat; one file per scope)
│   └── <scope>.planner.md
├── skills/<scope>/<name>/SKILL.md       # many skills per scope (six-section skeleton)
├── commands/<name>.md                   # framework commands (init, plan, execute, …) — flat
├── workflows/<scope>/<name>.workflow.yaml   # frozen WorkflowDescriptors
├── templates/<scope>/<name>.md          # artifact templates (_shared/ for cross-scope)
├── schemas/                             # JSON Schema 2020-12 in YAML; data contracts
├── configs/                             # cross-scope at root; <scope>/ for per-scope
│   ├── specorigin.yaml                  # framework defaults
│   ├── project.yaml                     # project identity & path conventions
│   └── build.yaml                       # tool-vocabulary mapping for `specorigin build`
├── scripts/                             # framework-level scripts (script-first principle)
│   ├── build.ts                         # canonical → runtime-specific artifacts
│   ├── watch.ts                         # auto-sync on save during development
│   └── validate-schemas.ts              # JSON Schema 2020-12 self-check
└── hooks.yaml                           # canonical hook declarations (runtime-tagged where needed)
```

## Per-scope subfolder convention

Directories that hold **many files per scope** use `<scope>/` subfolders (`skills/`, `workflows/`, `templates/`). Cross-scope content goes under `_shared/` (e.g., `templates/_shared/path-discipline.md`).

`commands/` stays flat: every command is a framework-level entry point that funnels through PLAN & APPROVE. A scope-specific command would bypass the meta-orchestrator — if one ever seems necessary, that is a design review, not a subfolder.

Directories with **one file per scope** stay flat with a naming convention (`planners/<scope>.planner.md`).

Directories with **mostly shared content** stay flat at root with `<scope>/` reserved for emerging per-scope extensions (`schemas/`, `configs/`).

Single-global-file directories (`meta/`, `hooks.yaml`) stay flat.

## Editing rules

- **Edit canonical, never generated.** If you find yourself editing `.github/agents/<x>` or `.claude/agents/<x>` directly, stop — your change will be overwritten on the next build. Edit `specorigin/meta/<x>` and run `specorigin build`.
- **Schemas first.** New role boundary → define the schema in `schemas/` before adding the role.
- **Script first.** New deterministic transformation → write a script in `scripts/` (or per-skill `scripts/`), not a prompt.
- **Caps are CI-enforced.** `meta-orchestrator.md` ≤ 250 lines (target) / ≤ 400 (hard cap); `<scope>.planner.md` ≤ 200 lines target.

See [ADR-001](../docs/decisions/ADR-001-specorigin-architecture.md) for the binding architecture and design principles.
