**SpecOrigin** — runtime-neutral, spec-driven SDLC framework (working name; final naming deferred to Phase 6).

Architecture: meta-orchestrator + scope-planners + skills, dual-runtime by construction (Copilot Agent Mode + Claude Code). Built under clean-room rules — see [ADR-001](docs/decisions/ADR-001-specorigin-architecture.md).

**Status:** Phase 0 — Clean-room project bootstrap (in progress).

## Quick start

Requires Node 20+. SpecOrigin's tooling is TypeScript via `tsx` (per [ADR-003](docs/decisions/ADR-003-scripting-language.md)).

```bash
npm install

npm run build           # emit runtime-specific artifacts
npm run build:check     # CI sync gate (exits nonzero on drift)
npm run validate:schemas
npm run smoke           # dual-runtime smoke test
npm run ci              # all of the above + typecheck
```

## Layout

- [`.specorigin/`](.specorigin/) — canonical, hand-edited framework sources (see [`.specorigin/README.md`](.specorigin/README.md)).
- `.github/`, `.claude/` — generated runtime-specific artifacts. **Do not edit by hand.**
- [`docs/decisions/`](docs/decisions/) — Architecture Decision Records (ADRs).
- [`spor/`](spor/) — project-author content (default data root; configurable per project).
- [`tests/`](tests/) — fixtures and smoke tests.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the clean-room rules and contribution conventions.
