**SpecOrigin** — runtime-neutral, spec-driven SDLC framework.

SpecOrigin operates the **end-to-end path from source documents to running software** as one methodology-grounded flow. The same project goes through requirements → architecture → security → development → QA → UX → PM scopes, with every artifact auditable, mutually consistent, and steered by profile pinning (industry × tech × delivery × audience).

Start with the project concept: [`docs/concept.md`](docs/concept.md).

## Release status — `0.10.0`

This is an **early pre-1.0 release**. Honest framing of what this version asserts and what it does not:

| | Status |
|---|---|
| **Architecture** | Schema-validated; 17 schemas / 170 SKILL frontmatters / 238 fully-declared producer-consumer DAG edges; 10 CI jobs / 33 doctrine-property tests; tamper-evident bootstrap lock (CI-enforced) + append-only integration ledger; tri-surface build (Claude Code, Copilot Agent Mode, Copilot CLI via auto-generated `.github/copilot-instructions.md`) smoke-tested. **New in 0.10.0:** artifacts are validated, not only inputs — `validate-artifact.ts` plus the first four scope-artifact schemas. |
| **Promptware capability** (new) | The framework builds agentic systems through the same seven scopes — 14 skills across `arch`/`sec`/`dev`/`qa`, four profile aspects, seven fragments, and a `requires_aspects:` applicability contract. **No new scope and no second framework** ([ADR-012](docs/decisions/ADR-012-promptware-as-tech-profile-domain.md), Accepted): scopes carry disciplines, the tech-profile axis carries materials. Demonstrated end to end on the framework itself. |
| **Run-lock hash chain** | **Instrumented, not exercised.** The schema, the `compute-run-lock.ts` script, and the orchestrator's instruction to emit a lock all exist and are CI-pinned — but **no run has ever produced a `run.lock.json`** (0 across 9 runs), and nothing fails when one is absent: the doctrine test covers the contract's presence, not per-run generation. So no recorded run is currently attestable. Found by the framework's own analysis of itself; making it a requirement is tracked as an issue. |
| **Provenance** | Independent original work in the AI-SDLC field; ADR-001 §Provenance is the binding source. MIT licensed. |
| **Cost claim (≥30 % token savings, net of envelope)** | **Unverified**, and more precisely than before. One valid iteration per arm exists and is explicitly preliminary — n=1, iter-3 not run — so the gate has not fired. Two further limits found in 0.10.0: the tally counted streamed records rather than API responses (inflating recent transcripts 104–162 %; fixed, and the iter-2 corpus verified *unaffected*), and every recorded tally references a `~/.claude` session file that **no longer exists**, so iter-2 can be trusted or re-run but never re-verified. Tallies now record a `source_transcript_sha256`. |
| **End-to-end demo run** | **Partially recorded.** Runs have executed and produced artifacts — a `re/`+`sec/` chain on the demo fixture, and a 23-action `arch`/`re`/`sec` chain against the framework itself. What has **not** fired is ADR-006's Wave B gate: a `dev/emit-*` skill completing brief assembly → subagent dispatch → captured downstream code. That remains the milestone. |
| **ADR promotions** | Accepted: ADR-007/008/009/011/**012**/**013**. Proposed: ADR-002/003/006. Draft: ADR-001/004/005/010/014/015/016 (010 awaits the live workbench run; 004/005 await Phase 1 measurement). Gates per [docs/decisions/PROMOTION.md](docs/decisions/PROMOTION.md) — work-bound, not time-bound. |
| **Stability** | Pre-1.0 — contracts may change. Track [docs/decisions/](docs/decisions/) for any breaking changes. The provenance discipline (no proprietary terminology, no artifact copying) is stable and binding. |

**Suitable for:** early-adopter feedback, friends-and-collaborators trial runs, learning the architecture. **Not yet suitable for:** production reliance on the cost-savings claim.

### What 0.10.0 changed, and how it was found

Most of this release is remediation, and the findings came from the framework analysing itself. A promptware run against SpecOrigin produced a hard fail on its own delegation cap ([ADR-013](docs/decisions/ADR-013-delegation-depth-cap.md)) and a through-line the release is organised around: **SpecOrigin characterised far more than it enforced, and several gates passed vacuously.**

Seven defects of one shape were found and closed. Each had passed every gate — by producing *less* rather than something *wrong*, which nothing was asserting against:

- planner-stable cache boundaries silently empty since the ADR-011 migration, and still missing `integration/` after the first repair;
- the security-gate rule table outside the tamper-evidence envelope (a non-recursive glob);
- the two class-specific security gates **unreachable** — patterns written run-relative, paths matched repo-relative, so a `block`-severity gate had never fired;
- a per-artifact gate reporting "1 pass, 0 block" without examining a claim;
- 11 `block`-severity fitness functions with no measurement method;
- 15 of 37 CI steps that never ran in the merge gate, so a green badge attested 59 % of the local chain;
- `kind: pattern` admitted by the schema but impossible to *name*.

Where a fix could not be honest, it was not made: the run-lock claim was **qualified rather than implemented**, `--require-coverage` and artifact validation ship **opt-in** because the coverage they would enforce does not exist yet, and three fitness functions were **downgraded rather than given a static proxy** that would pass while the property was violated.

## Three layers

| Layer | What it produces | Examples |
|---|---|---|
| **spec** | JSON specs + summaries | `re/extract-requirements`, `arch/component-design`, `qa/test-cases` |
| **bridge** | Viewable / runnable artifacts derived from specs | `arch/render-component-diagram`, `dev/emit-api`, `qa/emit-tests`, `pm/render-gantt` |
| **integration** | External-system side effects with audit manifests | `integration/github/create-issues`, `integration/jira/create-tickets`, `integration/confluence/publish` |

A SKILL.md declares `layer:` in frontmatter when it is not a plain spec skill (`spec` is the default). Planners filter by layer and sequence accordingly.

## Brief-as-canonical-artifact (Wave B contract)

Some bridge skills (`dev/emit-*`, `qa/emit-tests`) emit **code**. They don't write it directly — they assemble a structured `brief.md` (the canonical, framework-owned deliverable) and dispatch a downstream code-gen subagent (Claude Agent SDK, Cursor, or equivalent) to generate the source.

**What's guaranteed:** the brief — its methodology grounding, cross-scope consistency, profile sensitivity, and a per-skill `max_iterations` cap on the subagent loop.

**What's captured but downstream-derived:** the emitted source code — flagged `downstream_derived: true` in the run manifest, subject to a separate code-consistency-check gate.

A bad brief is a framework defect; bad code from a good brief is a subagent defect. The two failure modes are diagnosable independently.

## Try it in 5 minutes

```bash
git clone https://github.com/dmaxios/pre-specorigin.git
cd pre-specorigin
npm ci
npm run ci             # typecheck + schemas + DAG + build + smoke + tests
```

The demo fixture lives at [`docs/specorigin/sources/re/demo-fixture/`](docs/specorigin/sources/re/demo-fixture/) — four small source documents (interview snippets, stakeholder brief, privacy note, README) for a first re/ pipeline run.

**In Claude Code** (recommended — the `.claude/` agents and commands are generated for it):

```
/spor:plan extract requirements from the demo fixture under docs/specorigin/sources/re/demo-fixture/
```

The orchestrator invokes `re/plan`, composes an action list, and presents it via PLAN & APPROVE. Inspect, approve, the dispatch runs autonomously (FIRE), then review the artifacts under `.specorigin/state/runs/<run-id>/` (JUDGE). A reference run lives at [`.specorigin/state/runs/`](.specorigin/state/runs/) so you can see the artifact shape before running anything.

**Container alternative:** [`tools/containers/README.md`](tools/containers/README.md) — Podman with credentials persisted to a named volume.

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

- [`specorigin/`](specorigin/) — canonical, hand-edited framework sources (see [`specorigin/README.md`](specorigin/README.md)).
- `.github/`, `.claude/` — generated runtime-specific artifacts. **Do not edit by hand.**
- [`docs/concept.md`](docs/concept.md) — the readable framework map.
- [`docs/decisions/`](docs/decisions/) — Architecture Decision Records.
- [`docs/methodology/`](docs/methodology/) — per-scope methodology catalogs.
- [`docs/assessment/`](docs/assessment/) — periodic status & improvement assessments.
- [`.specorigin/`](.specorigin/) — the repo's own target anchor (ADR-010 dogfooding): declaration + WORM `audit/` + `state/runs/`. [`docs/specorigin/`](docs/specorigin/) — promoted artifacts + sources.
- [`tests/`](tests/), [`measurement/`](measurement/), [`tools/containers/`](tools/containers/).
- [`LICENSE`](LICENSE) — MIT.

## Project status & phase nomenclature

Phase 0 (project bootstrap, in progress). SDLC scopes live at `v1` (re/+arch/+sec/) + `v2` (dev/+qa/) + `v3` (ux/+pm/) + `v4` (profile customization across all). Project-plan phases (0–6) are recorded in [ADR-001](docs/decisions/ADR-001-specorigin-architecture.md) §execution-plan; per-skill status lives in [`specorigin/skills/MANIFEST.md`](specorigin/skills/MANIFEST.md). ADR promotion gates are documented in [docs/decisions/PROMOTION.md](docs/decisions/PROMOTION.md).

See [CONTRIBUTING.md](CONTRIBUTING.md) for the provenance rules and contribution conventions.
