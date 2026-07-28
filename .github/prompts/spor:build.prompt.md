---
mode: agent
description: Emit runtime-specific artifacts from specorigin/ canonical sources.
tools:
- run_in_terminal
---
# `/spor:build`

**Path tokens.** Prompt surfaces never hardcode data paths (ADR-010 D1). Tokens resolve via `specorigin/scripts/resolve-roots.ts` from the defaults in [`specorigin/configs/paths.yaml`](../../specorigin/configs/paths.yaml) — anchored targets map to the `.specorigin/` placement map, legacy embedded to the `data_root` layout: `<runs-root>` (all runs), `<run-dir>` (= `<runs-root>/<run-id>`), `<sources-dir>`, `<artifacts-dir>` (promoted, human-facing), `<audit-dir>` (WORM), `<archive-dir>`. `<framework-root>` is the framework repo itself (absolute; from the same resolver) — file-access references to canonical framework files are always `<framework-root>/specorigin/…`, never CWD-relative: in workbench mode the session runs in the *target*, where a bare `specorigin/` does not exist. The orchestrator resolves once at bootstrap and supplies concrete paths at dispatch. Emitted *code* is staged under `<run-dir>/<scope>/<skill-name>/` and lands in the workspace source tree only via governed integration — never under `<artifacts-dir>` or `.specorigin/`.
**Route attribution (ADR-019).** Announce what answered, once per turn, before anything else:

```
▸ [SpecOrigin] · governed · re/plan → 6 actions · run 20260728-141203-inventory-api
▸ [SpecOrigin] · operational · spor:show
▸ [Native AI] · no SpecOrigin skill covers this · ungoverned
```

| Class | Announce it when | Cite |
| --- | --- | --- |
| `governed` | a plan was approved and dispatched | the primary planner + run id |
| `operational` | a `spor:*` command ran — tooling, no methodology | the command |
| `native` | you declined to dispatch (see *Declining to dispatch*) | the reason |

`standalone` is recorded by the skill, not here. `degraded` is reserved until [ADR-014](../../docs/decisions/ADR-014-dependency-modes-and-coverage.md) lands, so **a run with unsatisfied soft edges currently announces as `governed`** — say so if it matters to the reader.

Record every announced turn: `npx tsx <framework-root>/specorigin/scripts/append-routing-ledger.ts <record.json> --audit-dir <audit-dir>`.

**Banner and record are written together or neither is.** A banner naming a run id whose run-dir does not exist is a claim with nothing behind it; a routed turn with no record is indistinguishable from an unrouted one, which is the whole inference the ledger exists to support. **One banner per turn, never per action** — PLAN & APPROVE already itemizes the actions.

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
