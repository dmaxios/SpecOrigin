---
name: spor:build
description: Emit runtime-specific artifacts from specorigin/ canonical sources.
tools: [bash]
---

# `/spor:build`

<!-- include: path-tokens.md -->
<!-- include: route-attribution.md -->

Run the SpecOrigin build step. Reads canonical sources under `specorigin/` and emits runtime-specific artifacts to `.github/` (Copilot Agent Mode) and `.claude/` (Claude Code) per ADR-001 §Runtime-Neutrality.

## Usage

```
/spor:build [--check] [--verbose]
```

## Procedure

1. Invoke `npm run build` (or `npm run build:check` when `--check` is passed) — wraps `tsx <framework-root>/specorigin/scripts/build.ts`.
2. Surface any errors verbatim.
3. On success, print a one-line summary (number of artifacts emitted, both targets).

## Flags

- `--check` — verify that generated artifacts under `.github/` and `.claude/` are in sync with `specorigin/`. Exits nonzero if any output would change. Used by CI as a sync gate.
- `--verbose` — print every file action.

## Notes

- This command is a thin wrapper around the build script. The script is the source of truth; the slash command exists so contributors can invoke the build the same way they invoke other SpecOrigin commands.
- Generated artifacts are committed to the repo (not gitignored). CI fails if they drift from canonical sources.
- For development, use `/spor:watch` to auto-sync on save.
