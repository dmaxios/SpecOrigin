**SpecOrigin** — runtime-neutral, spec-driven SDLC framework.

> [!WARNING]
> **Experimental.** SpecOrigin is an experimental, pre-1.0 project. Contracts, schemas and ADRs can change between releases without a migration path, its headline cost claim is still unverified, and it is not intended for production use. Trial runs and feedback are welcome — see *Release status* below for what each part does and does not yet assert.

SpecOrigin operates the **end-to-end path from source documents to running software** as one methodology-grounded flow. The same project goes through requirements → architecture → security → development → QA → UX → PM scopes, with every artifact auditable, mutually consistent, and steered by profile pinning (industry × tech × delivery × audience).

Start with the project concept: [`docs/concept.md`](docs/concept.md).

## Release status — `0.12.3`

This is an **early pre-1.0 release**. Honest framing of what this version asserts and what it does not:

| | Status |
|---|---|
| **Architecture** | Schema-validated; 22 schemas / 171 SKILL frontmatters / 238 fully-declared producer-consumer DAG edges; 48-step CI / 41 doctrine-property tests; tamper-evident bootstrap lock (CI-enforced) + append-only integration and routing ledgers; tri-surface build (Claude Code, Copilot Agent Mode, Copilot CLI via auto-generated `.github/copilot-instructions.md`) smoke-tested. **New in 0.12.0:** the framework's first real hooks. Route attribution is *observed* rather than reported — two silent hooks write an append-only ledger on every turn, so which turns SpecOrigin handled and which the host model answered alone is reconstructable after the fact, at zero token cost. |
| **Promptware capability** (new) | The framework builds agentic systems through the same seven scopes — 14 skills across `arch`/`sec`/`dev`/`qa`, four profile aspects, seven fragments, and a `requires_aspects:` applicability contract. **No new scope and no second framework** ([ADR-012](docs/decisions/ADR-012-promptware-as-tech-profile-domain.md), Accepted): scopes carry disciplines, the tech-profile axis carries materials. Demonstrated end to end on the framework itself. |
| **Run-lock hash chain** | **Instrumented, not exercised.** The schema, the `compute-run-lock.ts` script, and the orchestrator's instruction to emit a lock all exist and are CI-pinned — but **no run has ever produced a `run.lock.json`** (0 across 9 runs), and nothing fails when one is absent: the doctrine test covers the contract's presence, not per-run generation. So no recorded run is currently attestable. Found by the framework's own analysis of itself; making it a requirement is tracked as an issue. |
| **Provenance** | Independent original work in the AI-SDLC field; ADR-001 §Provenance is the binding source. MIT licensed. |
| **Cost estimation** (new) | **Measured, and the result is negative — recorded rather than buried.** A four-action calibration run against a real 11.2k-file brownfield target produced a **13.7× duration spread that no available predictor explains**: the structural proxy assigns all four actions the same estimate, token correlation collapsed from +0.965 at n=3 to **+0.641** at n=4, and tool-use correlation is **−0.116**. So the estimator **ranks** actions and does not budget them ([ADR-015 D3.3](docs/decisions/ADR-015-planning-effort.md)); enforcement is a **metered** token ceiling that needs no prediction, and `WEIGHTS` ships uncalibrated rather than fitted to four points that scatter 13.7×. The three ceiling values are `<TBD>` — the axis is fully specified and **not yet enforceable**. |
| **Route attribution** (new) | **Working, asymmetrically.** The ledger and `/spor:show routing` work on every surface. The *live* indicator renders in the Claude Code terminal CLI only — not in the VS Code extension ([claude-code#55643](https://github.com/anthropics/claude-code/issues/55643)) and not in Copilot. A blank indicator there means *this surface cannot display it*, never *nothing ran*. |
| **Cost instrumentation** (new in 0.12.1) | **The framework was measuring its own cost with three definitions that disagree by ~104×**, and gating on the one that captures **26 %** of it. `MEASUREMENT.md` bills `input + output` — omitting cache reads, which are 51 % of real cost and the part that grows *quadratically*, i.e. exactly where an effort axis would show savings. So the gated metric is **biased against the framework's own claim**. `tokens.billable_ite` now carries a cost-weighted figure with its `weights` emitted alongside, because price ratios are a dated external fact. Which figure the Phase-1 gate should read is an **open decision**, deliberately not taken here. |
| **Cost claim (≥30 % token savings, net of envelope)** | **Unverified**, and more precisely than before. One valid iteration per arm exists and is explicitly preliminary — n=1, iter-3 not run — so the gate has not fired. Two further limits found in 0.10.0: the tally counted streamed records rather than API responses (inflating recent transcripts 104–162 %; fixed, and the iter-2 corpus verified *unaffected*), and every recorded tally references a `~/.claude` session file that **no longer exists**, so iter-2 can be trusted or re-run but never re-verified. Tallies now record a `source_transcript_sha256`. |
| **End-to-end demo run** | **Partially recorded.** Runs have executed and produced artifacts — a `re/`+`sec/` chain on the demo fixture, and a 23-action `arch`/`re`/`sec` chain against the framework itself. What has **not** fired is ADR-006's Wave B gate: a `dev/emit-*` skill completing brief assembly → subagent dispatch → captured downstream code. That remains the milestone. |
| **ADR promotions** | Accepted: ADR-007/008/009/011/012/013. Proposed: ADR-002/003/006. Draft: ADR-001/004/005/010/014/015/016/017/018/**019**/**020** (010 awaits the live workbench run; 004/005 await Phase 1 measurement). Gates per [docs/decisions/PROMOTION.md](docs/decisions/PROMOTION.md) — work-bound, not time-bound. |
| **Stability** | Pre-1.0 — contracts may change. Track [docs/decisions/](docs/decisions/) for any breaking changes. The provenance discipline (no proprietary terminology, no artifact copying) is stable and binding. |

**Suitable for:** early-adopter feedback, friends-and-collaborators trial runs, learning the architecture. **Not yet suitable for:** production reliance on the cost-savings claim.

### What 0.12.3 changed — dependency security, and a new home

A maintenance release. No framework behaviour changed.

- **All Dependabot alerts fixed:** `npm audit` went from 7 vulnerabilities (1 critical, 3 high, 2 moderate, 1 low) to **0**. `glob` moves to 15 and `minimatch` to 11, because the `minimatch` fix exists only in 11.x. Both run on Node 20.
- **`@anthropic-ai/sdk` 0.39 → 1.25**, used only by the measurement baseline runner. It typechecks and the `--dry-run` path works. No live API call has been made with it yet.
- **CI actions:** `actions/checkout` and `actions/setup-node` v4 → v7. Dependabot now also watches `actions/gate`, and skips js-yaml and @types/node majors (the reasons are in `.github/dependabot.yml`).
- **The repository moved to the `promptware-works` organization.** Old `dmaxios/SpecOrigin` URLs redirect. Links and the gate action's checkout now name the new owner, so a target pinning `uses: …/actions/gate@v0.12.3` should use `promptware-works/SpecOrigin`.

### What 0.12.2 changed — first public release

A publication release. No framework behaviour changed; the capability rows above stand as written for 0.12.1.

- **New public home: this repository.** Development history up to 0.12.1 was kept, not squashed. It is the provenance record ([ADR-001](docs/decisions/ADR-001-specorigin-architecture.md) §Provenance). Before publication, commit authors were set to the project's noreply identity, so every commit and tag ID differs from the pre-publication copies.
- **Issues moved, with new numbers:** #31→#1, #33→#2, #71→#3, #91→#4, #92→#5. Links in the docs are updated.
- **The target gate is now usable from outside.** `actions/gate` used to check the framework out of a repository that external targets could not read; it now checks out this one.
- **Security reports go through GitHub private vulnerability reporting** ([SECURITY.md](SECURITY.md)). There is no email contact. Dependabot alerts and grouped weekly updates are on.
- **Marked experimental** — see the notice at the top.

### What 0.12.1 changed — the numbers were wrong, and the fix was already in the repo

A correction release. No new capability; the framework now reports its own cost honestly, which it was not doing.

**The most-cited number in this project was 2.18× too high.** `29.6 M billable tokens / 174 turns` — quoted in ADR-015's Context, [PROMOTION.md](docs/decisions/PROMOTION.md), the plan-size study, and three execution plans — came from telemetry collected at **09:39 UTC on 2026-07-26**. The streamed-record de-duplication fix landed **19:38 UTC the same day**, and that run was never re-collected. Claude Code emits several assistant records per API response, each repeating the same `usage` block; **108 of 187 records in that window are duplicates.**

The uncomfortable part is that **this release note's own predecessor announced the fix.** 0.10.0's status table already said the tally *"counted streamed records rather than API responses (inflating recent transcripts 104–162 %; fixed)"*. The fix shipped; the figure it should have corrected sat uncorrected for four days, inside its own measured band, because nothing re-runs a collector over a completed run.

Re-collected: **13,598,690 / 79 turns**, hit rate 96.5 %. Swept across eight documents — conformance to a fix already shipped ([ADR-018](docs/decisions/ADR-018-tier-1-membership.md) D1 row 1), not a decision. **No conclusion anywhere changed**: wall-clock figures come from timestamps and are untouched, ADR-015's promotion gate is a *relative* reduction so only its printed baseline moved, and the per-turn cache read barely shifted (~163 k → ~165 k) because numerator and denominator scale together — which is why the structural readings survived a 2.18× error in the absolutes.

**Output tokens were priced at 1×; they cost 5×.** `billable_steady_state` weights cache reads at 0.1 and cache writes at 1.25 correctly, and output at 1.0 — the most expensive category there is. Measured: output is **26 % of real cost from 1.0 % of token volume**. `billable_ite` carries the corrected figure. `billable_steady_state` is left **unchanged on purpose**: the schema calls it the Phase-1 gate figure, and re-basing a declared gate is a decision, not a bug fix.

**And a study on where the cost actually goes** — [docs/studies/2026-07-30-Theoretical_Token_Ceiling_Model.md](docs/studies/2026-07-30-Theoretical_Token_Ceiling_Model.md). Context grows linearly at **R² = 0.97**, so cost is quadratic in model calls, and **80 % of it is accumulated conversation rather than the fixed prefix**. Not returned artifacts — the dispatch contract is holding — but the conductor's own messages. The retention trade inverts twice: full retention costs **4.6×** a read-once policy, yet a re-read's dominant cost is the extra *call*, not the tokens. Hence the decisive result: **eviction lowers the cost of eviction**, so a bound must be chosen before reuse is modelled. SpecOrigin cannot evict — it is promptware, the harness owns the context — so the reachable lever is **admission**, and above all **fewer model calls**: 90 calls / 118 tool calls / 23 actions, with a separate gate *and* audit stdout per action, is the largest unexploited lever measured and the only one with no mechanism.

### What 0.12.0 changed, and how it was found

Two threads, and both ended somewhere other than where they started.

**Transparency — and the answer was to stop asking the model.** The operator needs to know whether a request was handled by SpecOrigin or by the host model alone ([ADR-019](docs/decisions/ADR-019-route-attribution.md)). The first implementation asked the orchestrator to declare its route. That cost **~165 tokens per turn for a one-line fact**, worked unreliably, and put the honesty of the claim in the hands of the thing being audited.

It is now **observed instead**: a `UserPromptSubmit` hook and a `PreToolUse` hook, silent, exit-0 always, writing an append-only `RoutingRecord` ledger. Zero model involvement, zero token cost, and the attribution no longer depends on the model's cooperation.

Three findings from getting there, each one a wrong guess corrected by a measurement:

- **The Copilot hook file format was invented, and a wrong-shaped hook config fails *nowhere*** — it is simply never invoked, which is why Copilot showed nothing at all rather than an error. The documented shape is the same event map as `.claude/settings.json`. Regression-pinned two ways.
- **Slash commands are not tool calls.** Two guesses at the payload (`Skill`/`SlashCommand` tool calls, then an expanded `<command-name>` prompt) were both wrong; the real payload is raw — `{"prompt": "/spor:show routing"}`. Confirmed against a captured payload before being pinned.
- **`statusLine` is a terminal-CLI feature.** It does not render in the VS Code extension, so `/spor:show routing` is the attribution surface that works everywhere. Tracked upstream as [claude-code#55643](https://github.com/anthropics/claude-code/issues/55643).

**Cost estimation — measured, and it failed.** [WP-E8](docs/design/2026-07-26-planning-effort-execution-plan.md) built a structural cost proxy so effort tiers could be denominated in something real. A calibration run against a live brownfield target refuted it (see the table in §Release status). Two corrections came out of the same run and both are recorded as method rules:

- **The proxy was blind to the target.** `consumes:` names framework artifacts only, and **92 of 171 skills declare `consumes: []`** — including `re/reverse-engineering` at 30 % of the observed critical path, which reads the whole target and said so only in prose. A proxy built on frontmatter alone returned **zero for the most expensive skill in the framework**. Hence `reads_workspace:`, shipped with a conformance test because all 20 affected skills declared it in prose first.
- **A magnitude measured by extension allowlist was wrong by half.** A first pass reported 23 % text on a real .NET solution; `file`-verifying the content gave **35 %**, correcting the inflation factor 4.2× → 2.8×. An allowlist silently files every extension it does not recognise as non-text, on every stack whose conventions the author did not happen to know. **Verify with `file`; do not enumerate extensions.**

Also in this release: [ADR-020](docs/decisions/ADR-020-artifact-placement-and-delivery.md) settles what persists where for brownfield targets; [ADR-017](docs/decisions/ADR-017-skill-admission-rule.md)'s clause (i) was found to be a weak filter written as a strong one — **62 `kind: capability` skills failed its original wording**; and the design-plan portfolio was audited into an index ([docs/design/README.md](docs/design/README.md)) — 58 work packages, 33 done, with status flags and a stated priority order.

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
git clone https://github.com/promptware-works/SpecOrigin.git
cd SpecOrigin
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
