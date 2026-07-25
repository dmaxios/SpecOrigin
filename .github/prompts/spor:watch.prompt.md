---
mode: agent
description: Auto-sync canonical sources to runtime targets on file change (development mode).
tools:
- run_in_terminal
---
# `/spor:watch`

**Path tokens.** Prompt surfaces never hardcode data paths (ADR-010 D1). Tokens resolve via `specorigin/scripts/resolve-roots.ts` from the defaults in [`specorigin/configs/paths.yaml`](../../specorigin/configs/paths.yaml) — anchored targets map to the `.specorigin/` placement map, legacy embedded to the `data_root` layout: `<runs-root>` (all runs), `<run-dir>` (= `<runs-root>/<run-id>`), `<sources-dir>`, `<artifacts-dir>` (promoted, human-facing), `<audit-dir>` (WORM), `<archive-dir>`. `<framework-root>` is the framework repo itself (absolute; from the same resolver) — file-access references to canonical framework files are always `<framework-root>/specorigin/…`, never CWD-relative: in workbench mode the session runs in the *target*, where a bare `specorigin/` does not exist. The orchestrator resolves once at bootstrap and supplies concrete paths at dispatch. Emitted *code* is staged under `<run-dir>/<scope>/<skill-name>/` and lands in the workspace source tree only via governed integration — never under `<artifacts-dir>` or `.specorigin/`.

Watch `specorigin/` for file changes and automatically re-run the build step on every save. Intended for development; not run in CI.

## Usage

```
/spor:watch [--interval SECONDS]
```

## Procedure

1. Invoke `npm run watch` — wraps `tsx <framework-root>/specorigin/scripts/watch.ts`.
2. The watcher polls (default 0.5s) for mtime changes under `specorigin/`.
3. On any change, re-runs `tsx <framework-root>/specorigin/scripts/build.ts`.
4. Stops on Ctrl-C.

## Notes

- Polling-based — no fsevents/inotify dependency. Adequate for typical edit sessions; CI uses `--check` mode in the build command instead of `watch`.
- If you prefer event-based watching, run an external tool (e.g., `entr`, `fswatch`, `nodemon`) against `specorigin/` invoking `npm run build`. The bundled `watch.ts` is a zero-extra-deps fallback.
