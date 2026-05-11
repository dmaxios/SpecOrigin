**SpecOrigin** — runtime-neutral, spec-driven SDLC framework.

SpecOrigin operates the **end-to-end path from source documents to running software** as one methodology-grounded flow. The same project goes through requirements → architecture → security → development → QA → UX → PM scopes, with every artifact auditable, mutually consistent, and steered by profile pinning (industry × tech × delivery × audience).

Start with the project concept: [`docs/concept.md`](docs/concept.md).

## Three layers

| Layer | What it produces | Examples |
|---|---|---|
| **spec** | JSON specs + summaries | `re/extract-requirements`, `arch/component-design`, `qa/test-cases` |
| **bridge** | Viewable / runnable artifacts derived from specs | `arch/render-component-diagram`, `dev/emit-api`, `qa/emit-tests`, `pm/render-gantt` |
| **integration** | External-system side effects with audit manifests | `integration/github/create-issues`, `integration/jira/create-tickets`, `integration/confluence/publish` |

Each SKILL.md declares its `layer:` in frontmatter. Planners filter by layer and sequence accordingly.

## Brief-as-canonical-artifact (Wave B contract)

Some bridge skills (`dev/emit-*`, `qa/emit-tests`) emit **code**. They don't write it directly — they assemble a structured `brief.md` (the canonical, framework-owned deliverable) and dispatch a downstream code-gen subagent (Claude Agent SDK, Cursor, or equivalent) to generate the source.

**What's guaranteed:** the brief — its methodology grounding, cross-scope consistency, profile sensitivity, and a per-skill `max_iterations` cap on the subagent loop.

**What's captured but downstream-derived:** the emitted source code — flagged `downstream_derived: true` in the run manifest, subject to a separate code-consistency-check gate.

A bad brief is a framework defect; bad code from a good brief is a subagent defect. The two failure modes are diagnosable independently.

## Try it in 5 minutes

```bash
git clone <repo-url>
cd pre-specorigin
npm ci
npm run ci             # typecheck + schemas + DAG + build + smoke + tests
```

The demo fixture lives at [`spor/sources/re/demo-fixture/`](spor/sources/re/demo-fixture/) — four small source documents (interview snippets, stakeholder brief, privacy note, README) for a first re/ pipeline run.

**In Claude Code** (recommended — the `.claude/` agents and commands are generated for it):

```
/spor:plan extract requirements from the demo fixture under spor/sources/re/demo-fixture/
```

The meta-orchestrator invokes `re/planner`, composes an action list, and presents it via PLAN & APPROVE. Inspect, approve, the dispatch runs autonomously (FIRE), then review the artifacts under `spor/runs/<run-id>/` (JUDGE). A reference run lives at [`spor/runs/`](spor/runs/) so you can see the artifact shape before running anything.

**Container alternative:** [`containers/README.md`](containers/README.md) — Podman with credentials persisted to a named volume.

## Commands

Requires Node 20+. Tooling is TypeScript via `tsx` (per [ADR-003](docs/decisions/ADR-003-scripting-language.md)).

```bash
npm install

npm run build                          # emit runtime-specific artifacts
npm run build:check                    # CI sync gate (exits nonzero on drift)
npm run validate:schemas               # JSON Schema + SKILL.md frontmatter
npm run validate:dag                   # consumes: DAG (catches typo'd producer paths)
npm run smoke                          # dual-runtime smoke test
npm run test:load-profile              # profile loader + composition
npm run test:resolve-project-profiles  # resolver script
npm run ci                             # all of the above + typecheck
```

## Layout

- [`.specorigin/`](.specorigin/) — canonical, hand-edited framework sources (see [`.specorigin/README.md`](.specorigin/README.md)).
- `.github/`, `.claude/` — generated runtime-specific artifacts. **Do not edit by hand.**
- [`docs/concept.md`](docs/concept.md) — the readable framework map.
- [`docs/decisions/`](docs/decisions/) — Architecture Decision Records.
- [`docs/methodology/`](docs/methodology/) — per-scope methodology catalogs.
- [`docs/assessment/`](docs/assessment/) — periodic status & improvement assessments.
- [`spor/`](spor/) — project-author content (default data root; configurable per project).
- [`tests/`](tests/), [`measurement/`](measurement/), [`containers/`](containers/).

## Project status & phase nomenclature

Phase 0 (clean-room bootstrap, in progress). SDLC scopes live at `v1` (re/+arch/+sec/) + `v2` (dev/+qa/) + `v3` (ux/+pm/) + `v4` (profile customization across all). Project-plan phases (0–6) are recorded in [ADR-001](docs/decisions/ADR-001-specorigin-architecture.md) §execution-plan; per-skill status lives in [`.specorigin/skills/MANIFEST.md`](.specorigin/skills/MANIFEST.md).

See [CONTRIBUTING.md](CONTRIBUTING.md) for the clean-room rules and contribution conventions.
