---
name: spor:watch
description: Auto-sync canonical sources to runtime targets on file change (development mode).
tools: [bash]
---

# `/spor:watch`

<!-- include: path-tokens.md -->
<!-- include: route-attribution.md -->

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
