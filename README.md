**SpecOrigin** — runtime-neutral, spec-driven SDLC framework.

Architecture: meta-orchestrator + scope-planners + skills, dual-runtime by construction (Copilot Agent Mode + Claude Code). Built under clean-room rules — see [ADR-001](docs/decisions/ADR-001-specorigin-architecture.md).

**Status:** Project plan in Phase 0 (Clean-room bootstrap, in progress). SDLC scopes live at version `v1` (re/+arch/+sec/) + `v2` (dev/+qa/) + `v3` (ux/+pm/), with `v4` profile customization across all of them. See [Phase nomenclature](#phase-nomenclature) below.

## Try it in 5 minutes

This walkthrough takes a fresh clone through a slice of the re/ pipeline against the bundled demo fixture, end to end.

```bash
git clone <repo-url>
cd pre-specorigin
npm ci
npm run ci             # typecheck + schemas + build + smoke + tests
```

The fixture lives at [`spor/sources/re/demo-fixture/`](spor/sources/re/demo-fixture/) — four small source documents (interview snippets, stakeholder brief, privacy note, README). Use these as the input for your first run.

**In Claude Code** (recommended — the `.claude/` agents and commands are generated for it):

```
/spor:plan extract requirements from the demo fixture under spor/sources/re/demo-fixture/
```

The meta-orchestrator invokes `re/planner`, composes an action list, and presents it via PLAN & APPROVE. You inspect the plan, approve, the dispatch runs autonomously (FIRE phase, non-interactive — see [ADR-001 §FIRE-&-JUDGE](docs/decisions/ADR-001-specorigin-architecture.md#fire--judge)), then you review the artifacts under `spor/runs/<run-id>/` (JUDGE act).

**Prior runs in the repo** show what to expect: [`spor/runs/20260508-101949-demo-re-pipeline/`](spor/runs/) is a full re/ pipeline run against this fixture.

**Container alternative:** see [`containers/README.md`](containers/README.md) for running SpecOrigin in Podman with credentials persisted to a named volume.

## Commands

Requires Node 20+. SpecOrigin's tooling is TypeScript via `tsx` (per [ADR-003](docs/decisions/ADR-003-scripting-language.md)).

```bash
npm install

npm run build                          # emit runtime-specific artifacts
npm run build:check                    # CI sync gate (exits nonzero on drift)
npm run validate:schemas               # JSON Schema validation
npm run smoke                          # dual-runtime smoke test
npm run test:load-profile              # profile loader + composition
npm run test:resolve-project-profiles  # resolver script
npm run ci                             # all of the above + typecheck
```

## Layout

- [`.specorigin/`](.specorigin/) — canonical, hand-edited framework sources (see [`.specorigin/README.md`](.specorigin/README.md)).
- `.github/`, `.claude/` — generated runtime-specific artifacts. **Do not edit by hand.**
- [`docs/decisions/`](docs/decisions/) — Architecture Decision Records (ADRs).
- [`docs/methodology/`](docs/methodology/) — per-scope methodology catalogs (skill-author citation guidance + auditor provenance chains).
- [`docs/assessment/`](docs/assessment/) — periodic status & improvement assessments.
- [`spor/`](spor/) — project-author content (default data root; configurable per project).
- [`tests/`](tests/) — fixtures and smoke tests.
- [`containers/`](containers/) — Podman runtime for SpecOrigin (optional alternative to host install).
- [`measurement/`](measurement/) — baseline measurement harness.

## Phase nomenclature

SpecOrigin uses two distinct phase models. They don't overlap:

| Model | Scale | What it tracks | Where it's recorded |
|---|---|---|---|
| **Clean-room project plan phases** (0–6) | Project-level | The framework's own development plan (bootstrap → measurement validation → productization → naming finalization) | This README's **Status** line; [ADR-001](docs/decisions/ADR-001-specorigin-architecture.md) §execution-plan |
| **SDLC scope versions** (`v1`, `v2`, `v3`, `v4`, ...) | Skill-level | Which scopes and skills are live and at what increment | [`.specorigin/skills/MANIFEST.md`](.specorigin/skills/MANIFEST.md) status column |

We don't introduce per-version internal phases (e.g. "v4 Phase 3") as a third axis — granular work-tracking belongs in commit messages and tasks, not in skill status fields.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the clean-room rules and contribution conventions.
