**SpecOrigin** — runtime-neutral, spec-driven SDLC framework.

SpecOrigin operates the **end-to-end path from source documents to running software** as one methodology-grounded flow. The same project goes through requirements → architecture → security → development → QA → UX → PM scopes, with every artifact auditable, mutually consistent, and steered by profile pinning (industry × tech × delivery × audience).

Start with the project concept: [`docs/concept.md`](docs/concept.md).

## Release status — `0.11.0`

This is an **early pre-1.0 release**. Honest framing of what this version asserts and what it does not:

| | Status |
|---|---|
| **Architecture** | Schema-validated; 17 schemas / 171 SKILL frontmatters / 238 fully-declared producer-consumer DAG edges; 42-step CI / 35 doctrine-property tests; tamper-evident bootstrap lock (CI-enforced) + append-only integration ledger; tri-surface build (Claude Code, Copilot Agent Mode, Copilot CLI via auto-generated `.github/copilot-instructions.md`) smoke-tested. **New in 0.11.0:** the run-stable prompt prefix is governed by two gates rather than one — size *and* membership — after it was found at 93.9 % of budget with half of that content ADR-005 never declared. |
| **Promptware capability** (new) | The framework builds agentic systems through the same seven scopes — 14 skills across `arch`/`sec`/`dev`/`qa`, four profile aspects, seven fragments, and a `requires_aspects:` applicability contract. **No new scope and no second framework** ([ADR-012](docs/decisions/ADR-012-promptware-as-tech-profile-domain.md), Accepted): scopes carry disciplines, the tech-profile axis carries materials. Demonstrated end to end on the framework itself. |
| **Run-lock hash chain** | **Instrumented, not exercised.** The schema, the `compute-run-lock.ts` script, and the orchestrator's instruction to emit a lock all exist and are CI-pinned — but **no run has ever produced a `run.lock.json`** (0 across 9 runs), and nothing fails when one is absent: the doctrine test covers the contract's presence, not per-run generation. So no recorded run is currently attestable. Found by the framework's own analysis of itself; making it a requirement is tracked as an issue. |
| **Provenance** | Independent original work in the AI-SDLC field; ADR-001 §Provenance is the binding source. MIT licensed. |
| **Cost claim (≥30 % token savings, net of envelope)** | **Unverified**, and more precisely than before. One valid iteration per arm exists and is explicitly preliminary — n=1, iter-3 not run — so the gate has not fired. Two further limits found in 0.10.0: the tally counted streamed records rather than API responses (inflating recent transcripts 104–162 %; fixed, and the iter-2 corpus verified *unaffected*), and every recorded tally references a `~/.claude` session file that **no longer exists**, so iter-2 can be trusted or re-run but never re-verified. Tallies now record a `source_transcript_sha256`. |
| **End-to-end demo run** | **Partially recorded.** Runs have executed and produced artifacts — a `re/`+`sec/` chain on the demo fixture, and a 23-action `arch`/`re`/`sec` chain against the framework itself. What has **not** fired is ADR-006's Wave B gate: a `dev/emit-*` skill completing brief assembly → subagent dispatch → captured downstream code. That remains the milestone. |
| **ADR promotions** | Accepted: ADR-007/008/009/011/**012**/**013**. Proposed: ADR-002/003/006. Draft: ADR-001/004/005/010/014/015/016/**017**/**018** (010 awaits the live workbench run; 004/005 await Phase 1 measurement). Gates per [docs/decisions/PROMOTION.md](docs/decisions/PROMOTION.md) — work-bound, not time-bound. |
| **Stability** | Pre-1.0 — contracts may change. Track [docs/decisions/](docs/decisions/) for any breaking changes. The provenance discipline (no proprietary terminology, no artifact copying) is stable and binding. |

**Suitable for:** early-adopter feedback, friends-and-collaborators trial runs, learning the architecture. **Not yet suitable for:** production reliance on the cost-savings claim.

### What 0.11.0 changed, and how it was found

Like 0.10.0, most of this release is remediation the framework found by analysing itself — and the shape repeats: **content that was declared but unenforced, drifting until something measured it.**

The run-stable prompt prefix (ADR-005 Tier 1) was at **93.9 % of its CI budget**. Nearly half of that was a 157-row per-skill catalog sitting in a slot the ADR declares as *"planners + scope summary lines"* — drift from a decision already on the record, which no mechanism noticed because the budget gate asserts **size** and nothing asserted **membership**.

- Cross-scope manifest restored to its declared shape: 56,186 B → 4,728 B. Per-skill rows live in the Tier-2 scope slices, where every planner already read them.
- Profile payload split by tier: `defaults` to a Tier-3 sidecar (it was being paid for twice), audit content to the resolution summary.
- **Tier 1 123,137 B → 63,020 B**, and the budget tightened 128 KB → 88 KB with an **85 % warning threshold** — the signal the old gate never gave, since a pass/fail check reports "fine" at 93.8 %.
- A **membership** conformance gate now sits beside the size gate. Both of its failure directions were negative-tested before it shipped.

Two findings came out of the same sweep and are worth naming, because both were silent:

- The **NIST SSDF profile fragment's entire security-test surface was inert.** Three `severity: must` principles, an `applies_to` entry, and a `defaults` block carrying `security_tests_required: true` all bound to `qa.test-strategy` — a skill that never existed. Any project pinning that fragment got none of it. Found only by validating *all* profile fragments rather than the ones this project happens to pin; a validator now does that in CI (470 bindings, 33 files).
- ADR-005 described a mechanism the framework cannot have: `cache_control` breakpoints placed by SpecOrigin. It is promptware — the harness owns the request. The tiers are a **stability-and-ordering discipline**, and the ADR now says so, in all three places it said otherwise.

`sec/` also gained a `clarification-handler`, closing the one spec scope with no scope-local path for resolving its own findings. Its `dismiss` action means **risk acceptance**: the finding is retained with a named owner and a `block` stays blocking.

Deferred on purpose: slicing profile principles per skill (~17.5 KB more) is [issue #71](https://github.com/dmaxios/pre-specorigin/issues/71) — its remaining case is token cost alone, and it carries a silent regression risk.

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
