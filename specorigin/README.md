# `specorigin/` — canonical framework source of truth

This directory holds the **hand-edited canonical sources** for the SpecOrigin framework. Per [ADR-001](../docs/decisions/ADR-001-specorigin-architecture.md) §Runtime-Neutrality, runtime-specific artifacts under `.github/` and `.claude/` are **generated** by `specorigin build` from these sources — never hand-edited.

The directory name is an architectural **constant** (ADR-010): the framework locates itself by it, so it is deliberately not configurable.

## Layout

```text
specorigin/
├── orchestrator/orchestrator.md         # single cross-scope conductor
├── skills/<scope>/<name>/SKILL.md       # many skills per scope (six-section skeleton)
│   └── <scope>/plan/SKILL.md            # per-scope planning-skill (ADR-011)
├── commands/<name>.md                   # framework commands (init, plan, execute, …) — flat
├── workflows/<scope>/<name>.workflow.yaml   # frozen WorkflowDescriptors
├── templates/<name>.md                  # shared prose blocks, inlined at build via include directives
├── profiles/<axis>/<name>/              # industry × tech × delivery × audience pinning
├── schemas/                             # JSON Schema 2020-12 in YAML; data contracts
├── configs/                             # cross-scope at root; <scope>/ for per-scope
│   ├── specorigin.yaml                  # framework defaults
│   ├── project.yaml                     # project identity & path conventions
│   ├── paths.yaml                       # placement map — the one place layout defaults change
│   ├── skill-statuses.yaml              # status per skill; source of truth for the manifest
│   └── build.yaml                       # tool-vocabulary mapping for `specorigin build`
├── scripts/                             # framework-level scripts (script-first principle)
│   ├── build.ts                         # canonical → runtime-specific artifacts
│   ├── resolve-roots.ts                 # three-roots resolution (framework / workspace / data)
│   └── validate-schemas.ts              # JSON Schema 2020-12 self-check
├── hooks.yaml                           # canonical hook declarations (runtime-tagged where needed)
└── bootstrap.lock.json                  # signed manifest of canonical files (tamper detection)
```

## Per-scope subfolder convention

Directories that hold **many files per scope** use `<scope>/` subfolders (`skills/`, `workflows/`). Planning is not a packaging type of its own — each scope's planner is the ordinary skill at `skills/<scope>/plan/` (ADR-011).

`commands/` stays flat: every command is a framework-level entry point that funnels through PLAN & APPROVE. A scope-specific command would bypass the orchestrator — if one ever seems necessary, that is a design review, not a subfolder.

`templates/` stays flat: it holds cross-scope prose blocks (`path-discipline.md`, `path-tokens.md`) that skills and commands inline via `<!-- include: <name>.md -->` at build time.

Directories with **mostly shared content** stay flat at root with `<scope>/` reserved for emerging per-scope extensions (`schemas/`, `configs/`).

Single-global-file locations (`orchestrator/`, `hooks.yaml`) stay flat.

## Editing rules

- **Edit canonical, never generated.** If you find yourself editing `.github/agents/<x>` or `.claude/agents/<x>` directly, stop — your change will be overwritten on the next build. Edit the source under `specorigin/` and run `specorigin build`.
- **Schemas first.** New role boundary → define the schema in `schemas/` before adding the role.
- **Script first.** New deterministic transformation → write a script in `scripts/` (or per-skill `scripts/`), not a prompt.
- **Caps are CI-enforced.** `orchestrator.md` ≤ 250 lines (target) / ≤ 400 (hard cap); planning-skills ≤ 200 lines target. The Tier-1 cache prefix has its own byte budget (`npm run validate:tier1-budget`).
- **Canonical edits need a lock recompute.** Staging anything under `specorigin/` requires `npm run bootstrap-check:compute` in the same commit — the pre-commit hook enforces it.

New skills: follow [docs/reference/skill-authoring.md](../docs/reference/skill-authoring.md). See [ADR-001](../docs/decisions/ADR-001-specorigin-architecture.md) for the binding architecture and design principles.
