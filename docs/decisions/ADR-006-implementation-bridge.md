# ADR-006: From specifications to implementation — bridge layer

- **Status:** Proposed
- **Date:** 2026-05-11
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Roles-and-contracts (this ADR amends the scope boundary); [ADR-002](ADR-002-mcp-migration-scope.md) (runtime contract — bridge skills inherit it); [ADR-003](ADR-003-scripting-language.md) (TypeScript scripting — bridge tooling target); [ADR-004](ADR-004-profiles.md) (profiles drive bridge output conventions); [ADR-005](ADR-005-prompt-cache-strategy.md) (bridge skills participate in Tier 3 caching); [`docs/design/MEASUREMENT.md`](../design/MEASUREMENT.md) (Phase 2 measurement gate to be added)

## Context

The framework currently produces structured **specifications** across 7 scopes (`re/`, `arch/`, `sec/`, `dev/`, `qa/`, `ux/`, `pm/`). Every output is JSON conforming to a schema; some scopes also emit a `summary.md`. As of 2026-05-11, the demo-fixture run produces 60–126 such artifacts depending on the run path.

The project author's original intent (confirmed 2026-05-11 in session review) is broader: **the framework should produce specs *and trigger* the implementation that follows from them**. Specifically:

| Scope | Expected deliverables (per author) | Current output (specs only) |
| --- | --- | --- |
| `re/` | Requirements documents | ✓ requirements.json + BUCs + quality + governance |
| `arch/` | Real **entity diagrams**, **component diagrams**, dependency graphs | JSON specs only (component-set.json, data-model.json, graph.json) — **no rendered visuals** |
| `sec/` | Threat models + compliance + policy outcomes | ✓ threat-model + compliance + violations (specs are the deliverable) |
| `dev/` | Real **source code**, build config, infrastructure scaffolding | Coding standards, tasks, policies — **no source code emitted** |
| `qa/` | Real **tests against the implemented components** | Test plans + cases + criteria — **no executable test code** |
| `ux/` | Real **wireframes** + **clickdummies** (visual + clickable) | wireframes.json + clickdummies.json (JSON specs of layout) — **no rendered UI** |
| `pm/` | Project plan artifacts | ✓ charter + stakeholder map + risk register + schedule + status template (with rendered markdown for Gantt + RACI) |

So roughly **two distinct gaps**:

1. **Visual-render gap** (arch, ux): the JSON specs are complete but unviewable. A team member can't open them and "see" anything without external tooling.
2. **Code-generation gap** (dev, qa): the JSON specs describe *what* to build and *how*, but stop short of actually emitting source files or test files.

The current framework's value is real — systematized upstream artifacts grounded in IREB / iSAQB / ISTQB / UXQB / IPMA methodologies — but the author's framing was always *specs as precursor to implementation*, not *specs as the terminal deliverable*. The framework has been built as the latter.

This ADR closes the gap by adding a **bridge layer**: skills that consume scope specs and produce real, viewable or runnable artifacts. The bridge is additive; the spec layer remains the canonical source of truth.

### Naming consideration

The project name "SpecOrigin" implies the deliverable boundary stops at specifications. Both the author and the assistant working on the codebase have, at points, interpreted the framework's purpose through that lens — which the author has now identified as a misreading of intent.

The naming choice is more than aesthetic — it's a **positioning decision** with two distinct strategies:

| Strategy | What it signals | Brand independence |
| --- | --- | --- |
| **Methodology alignment** | Explicitly within the "Spec-Driven Development" (SDD) movement (cf. github/spec-kit, the broader SDD discourse). Free positioning + an existing audience. | Lower: shares the methodology name with peer tools; differentiation is on implementation, not naming. |
| **Independent brand** | An ownable name that evokes the *behavior* (forge / build / deliver) without methodology tie-in. | Higher: distinct identity, but no free movement-tailwind. |

Renaming options (author to decide; this ADR adopts the new name once chosen):

| Candidate | Strategy | Rationale | Drawbacks |
| --- | --- | --- | --- |
| **SpecDev** | Methodology alignment | Aligns with "Spec-Driven Development" — a recognized AI-era practice. Short, brand-friendly. Expansion "Spec-Driven Development" is the elevator pitch for free. "Dev" signals implementation in scope. | Naming overlap risk (likely existing tools/blogs/projects); requires GitHub + npm + general web check before commit. "SpecDev" alone (without the expansion) may be misread as a developer role or DevOps cousin. |
| **SpecForge** | Independent brand (SDD-adjacent) | Keeps the "Spec" prefix for continuity; "Forge" adds craft / implementation signal. Two syllables, easy to type. Stays adjacent to SDD without explicitly claiming it. | Doesn't ride the SDD movement's tailwind; doesn't auto-explain the methodology. |
| **OriginForge** | Independent brand | "Forge" carries craft / end-to-end-making; well-used in software (SourceForge, Codeforge). Concise. | No "spec" anchor; loses continuity with the existing name. Slightly informal. |
| **BuildOrigin** | Independent brand | "Build" implies running artifacts, not just designs. Direct. | "Build" is overloaded (build tools, build systems). |
| **BlueprintForge** | Independent brand | Blueprints + forge = specs *and* implementation, balanced. | Loses brand simplicity; two-word compound. |
| **DeliveryOrigin** | Independent brand | Explicit about end-to-end delivery. | Slightly corporate-feeling. |
| **SpecDevOrigin** | Methodology alignment | Combines current name + "Dev" + "Origin". Explicit about all three concerns. | Three concatenated words; reads heavy; awkward to say aloud. Tries to do too many things in one name. |
| **(Keep SpecOrigin)** | n/a | Re-anchor "Spec" to mean "specification of what to build" rather than "deliverable end-point". Cheapest option — no rename PR. | Doesn't fix the readability problem; future contributors may still misread the scope ("SpecOrigin = origin of specs, not implementation"). |

**Author guidance:** Pick the **positioning strategy** first; the name follows. If methodology alignment is the goal, **SpecDev** is the strongest pick (verify naming conflicts first via GitHub / npm / general web search). If independent brand is the goal, **SpecForge** is the strongest pick (continuity with current name + implementation signal). **SpecDevOrigin** is not recommended.

The naming decision is **independent of this ADR's technical content** — bridge layer applies regardless. The author's choice triggers a rename PR touching `.specorigin/` directory + config + branding references; that work is tracked separately, not in this ADR's adoption plan.

## Decision

Adopt a **bridge layer** — a set of skills per scope that consume the scope's structured specs and produce real, viewable or executable artifacts. The bridge is additive: every existing skill remains; bridge skills sit alongside them, downstream of them in the dependency graph.

```
┌──────────────────────────────────────────────────────────────────────┐
│ SOURCE LAYER (unchanged)                                             │
│ spor/sources/<scope>/<fixture>/  — user input docs                    │
└─────────────────────────┬────────────────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────────────────────┐
│ SPECIFICATION LAYER (unchanged — current framework)                  │
│ re/, arch/, sec/, dev/, qa/, ux/, pm/                                 │
│ Outputs: JSON specs + summaries, methodology-grounded                 │
└─────────────────────────┬────────────────────────────────────────────┘
                          │  (specs as input to bridge)
                          ▼
┌──────────────────────────────────────────────────────────────────────┐
│ BRIDGE LAYER (NEW)                                                   │
│ • arch/render-diagrams     Mermaid (.mmd) → component + entity views │
│ • ux/render-mockups        HTML+CSS pages from wireframes.json        │
│ • ux/render-clickdummy     Static site with hash-route navigation     │
│ • dev/scaffold-project     Project skeleton from tech profile          │
│ • dev/emit-code            Source files per task (delegates to agent) │
│ • qa/emit-tests            Test files in target test framework        │
│ • qa/emit-fixtures         Test data / mocks                           │
│ • pm/render-gantt          (already markdown; richer formats optional)│
└─────────────────────────┬────────────────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────────────────────┐
│ IMPLEMENTATION ARTIFACTS                                             │
│ spor/runs/<run-id>/<scope>/<bridge-skill>/<file>                     │
│ Diagrams render in VS Code (Mermaid native); HTML opens in browser;   │
│ source compiles; tests run.                                           │
└──────────────────────────────────────────────────────────────────────┘
```

### Bridge-skill contract

Every bridge skill conforms to a shared shape:

- **Input**: one or more scope specs (paths to JSON files produced by spec-layer skills) + the project's effective profiles (`industry-profile-effective.json`, `tech-profile-effective.json`, `delivery-profile-effective.json`) + an optional `target_path` parameter.
- **Output**: emitted files at scope-canonical paths (e.g. `spor/runs/<run-id>/arch/render-diagrams/*.mmd`) **plus** a single `manifest.json` listing every file emitted, its source spec(s), the conventions applied, and any caveats (e.g. "emitted-code requires manual dependency install").
- **Methodology grounding**: bridge skills do *not* introduce new methodologies. They apply the tech profile's conventions (language, framework, test pattern, diagram style) to the existing spec content.
- **Caching tier**: bridge skills are full SKILL.md units and participate in Tier 3 caching per [ADR-005](ADR-005-prompt-cache-strategy.md). Per-render output is non-cacheable (per-run by definition).

### Where bridge skills live

Bridge skills live **under each scope's directory**, alongside spec-layer skills, in a **flat layout**. They share the scope's planner, MANIFEST slice, and governance check. Naming convention: `<verb>-<artifact>` (e.g. `render-diagrams`, `emit-code`, `scaffold-project`).

The alternative — a separate top-level `bridges/` directory — was rejected because it would fragment the per-scope governance + planner ownership, and force the meta-orchestrator to reason about cross-tree dependencies.

A second alternative — nesting bridge skills under `skills/<scope>/bridge/<skill>/` — was also rejected (decision 2026-05-11) in favor of metadata-based layer encoding (see below).

### Layer encoding via metadata

Each skill's frontmatter declares which layer it belongs to:

```yaml
---
name: arch/render-diagrams
description: Render component-set.json + data-model.json + graph.json as Mermaid diagrams.
layer: bridge                       # spec | bridge | integration
methodology_ref: iSAQB CPSA-F view-types; C4 model where applicable
---
```

Valid values: `spec` (default for existing skills), `bridge`, `integration`. The build step (`build-manifest.ts`) validates that `layer:` is one of those values and that bridge skills declare which spec skills they consume. MANIFEST.md per scope groups skills by layer for human readability; planners filter by `layer:` to make sequencing decisions.

Rationale for metadata over directory structure:
- The layer is a *property* of a skill, not its location. Encoding it in frontmatter lets tooling reason about it without parsing paths.
- File tree stays simple. New skills don't pick a directory based on a structural decision the author has to make at creation time.
- Cross-cutting integration skills can still get a top-level home (`skills/integration/`) without splitting the per-scope structure.

### Integration layer placement (forward reference)

The integration layer's directory structure is **not** under any scope — it's a top-level `skills/integration/<target-system>/<skill>/` tree, with per-target shared helpers (auth, API client, rate limiting) as siblings:

```
skills/integration/
├── jira/
│   ├── push-tickets/
│   ├── sync-burndown/
│   └── client/                    ← shared auth + rate-limit helpers
├── github/
│   ├── open-prs/
│   ├── emit-actions/
│   └── client/
├── figma/
│   └── publish-mockups/
└── confluence/
    └── publish-docs/
```

Rationale: integration skills are **cross-cutting** (most consume artifacts from multiple scopes — e.g. `jira-push-tickets` consumes `pm/charter` and `dev/tasks`). A scope-prefixed location would mislead the reader. Target-system grouping captures the natural authentication + API-client sharing within each integration target.

Integration skills declare which scope artifacts they consume via frontmatter:

```yaml
---
name: integration/jira/push-tickets
description: Push tickets to Jira derived from pm/charter + dev/tasks artifacts.
layer: integration
consumes: [pm/charter/charter.json, dev/decompose-tasks/tasks.json]
target_system: jira
---
```

Detailed integration-layer architecture (auth handling, rate limiting, target-system catalog, error recovery) is deferred to a future ADR-007.

### Planner architecture under the three-layer model

Locked 2026-05-11:

- **7 scope-planners** (`re.planner`, `arch.planner`, `sec.planner`, `dev.planner`, `qa.planner`, `ux.planner`, `pm.planner`) handle **spec + bridge** skills within their scope. Each reads its scope's MANIFEST slice (now includes both spec and bridge skills with `layer:` metadata) and uses the metadata to sequence bridge actions after their upstream spec actions.
- **1 integration.planner** (new) handles **all integration** skills cross-scope. Reads `skills/integration/MANIFEST.md` (organized by target system). Reasons about which scope artifacts have been produced and which integrations to dispatch for the user's goal.
- **Meta-orchestrator** sequences planners as it does today — no structural change. It now also resolves cross-layer dependencies (spec must complete before bridge in the same scope; bridge must complete before integration consuming its output).

This means:
- 8 planners total (was 7). Modest increase.
- Scope-planner bodies grow by ~30-50 lines each to handle the bridge-aware sequencing section.
- `integration.planner` is a new ~150-line planner authored as part of the integration layer rollout (gated on ADR-007).
- ADR-005 cache strategy needs no structural change: `integration.planner` gets its own Tier 2 cache entry; bridge skills participate in Tier 3 caching like every other SKILL.md.

### Subagent delegation policy

**Brief-as-canonical-artifact model (locked 2026-05-11; see [`docs/concept.md`](../concept.md#delegation-policy)).**

For bridge skills that emit code or tests, the framework owns the *brief* (a methodology-grounded, spec-derived structured prompt) and delegates execution to a downstream code-gen agent. The brief — not the emitted source files — is the canonical bridge artifact. Emitted source/test files are captured into the run directory for inspection and downstream use, but are flagged as downstream-derived.

Rationale: the framework's differentiated value is *upstream methodology* (cross-scope consistency, methodology grounding, profile-driven conventions). Code emission itself is well-served by existing AI coding tools (Claude Agent SDK, Cursor, Copilot). Wrapping rather than duplicating those tools keeps the framework focused on its value and tool-agnostic by design.

| Bridge skill | Delegation | Canonical artifact | Downstream-derived |
| --- | --- | --- | --- |
| `arch/render-diagrams` | **Inline** (no subagent) | `.mmd` files | — |
| `ux/render-mockups` | **Inline** | `.html` + `.css` files | — |
| `ux/render-clickdummy` | **Inline** for shell; inline per-page HTML | Static-site files | — |
| `dev/scaffold-project` | **Inline** for config files; tool call for `bun init` / `npm init` | Config files + dir scaffold | (init-command output) |
| `dev/emit-api` *(target_type: api)* | **Subagent** per task | `brief.md` + dispatch manifest | API endpoint code emitted by subagent |
| `dev/emit-view` *(target_type: view)* | **Subagent** per task | `brief.md` + dispatch manifest | View/page code emitted by subagent |
| `dev/emit-ui` *(target_type: ui)* | **Subagent** per task | `brief.md` + dispatch manifest | UI component code emitted by subagent |
| `dev/emit-business-logic` *(target_type: business-logic)* | **Subagent** per task | `brief.md` + dispatch manifest | Domain/service code emitted by subagent |
| `dev/emit-data-access` *(target_type: data-access)* | **Subagent** per task | `brief.md` + dispatch manifest | Repository / ORM mapping code emitted by subagent |
| `dev/emit-worker` *(target_type: worker)* | **Subagent** per task | `brief.md` + dispatch manifest | Worker / job code emitted by subagent |
| `dev/emit-state` *(target_type: state)* | **Subagent** per task | `brief.md` + dispatch manifest | State-management code emitted by subagent |
| `dev/emit-lib` *(target_type: lib)* | **Subagent** per task | `brief.md` + dispatch manifest | Shared library code emitted by subagent |
| `qa/emit-tests` | **Subagent** per test set | `brief.md` + dispatch manifest | Test files emitted by subagent |
| `qa/emit-fixtures` | **Inline** | Fixture data files | — |

The `dev/emit-*` family is locked at 8 skills (2026-05-11): 7 by `target_type` + `scaffold-project`. `dev/decompose-tasks` produces `tasks.json` with each task carrying a `target_type` field driving which sibling emit-* skill the planner dispatches. The split is by *target* (what's being emitted) rather than by FE/BE — modern full-stack frameworks (Next.js, Remix, SvelteKit) blur the FE/BE line, but each target type stays distinct.

Optional `dev/` extensions (not in the locked 8; add per profile-fragment demand): `emit-auth`, `emit-migration`, `emit-api-client`, `emit-middleware`, `emit-i18n-config`, `emit-styles`, `emit-config`, `emit-cli`, `emit-mobile-screen`, `emit-iac`. See [`docs/design/bridge-skill-audit.md`](../design/bridge-skill-audit.md) for criteria.

For skills with downstream-derived output: the bridge skill's manifest lists which files are canonical (the brief) and which are downstream-derived (the emitted code), enabling auditors to trace the methodology→brief→code chain without conflating the layers.

Subagent invocations are governed by ADR-001's PLAN & APPROVE protocol: the user approves the parent skill's brief; the subagent executes within that brief's bounds. Subagent transcripts are captured into the run directory for auditability.

### Quality gates under the brief-as-canonical-artifact model

For skills that delegate to a subagent, governance-check validates **two** things instead of one:

1. **Brief completeness** — does the `brief.md` include every input the downstream agent needs to satisfy the upstream specs? (No missing standard, no missing interface contracts, no missing acceptance criteria.)
2. **Code consistency** — does the emitted source code conform to the brief? (Public function names match interface contracts; emitted tests cover the listed acceptance criteria; coding standard's rules are visible in the output.)

A brief that's incomplete is a framework defect (we failed to specify what to build). Code that diverges from a complete brief is a downstream-agent defect (the brief was clear; the agent didn't follow it). Separating the two failure modes makes diagnosis tractable.

### Methodology grounding (per scope)

| Bridge skill | Methodology source for conventions |
| --- | --- |
| `arch/render-diagrams` | iSAQB CPSA-F (view-types: context / functional / building-block / runtime / deployment); the C4 model where applicable |
| `ux/render-mockups` | UXQB CPUX-F (information architecture + interaction design conventions); WCAG 2.x AA constraints from `ux/accessibility-spec` |
| `ux/render-clickdummy` | UXQB + interaction-design spec |
| `dev/scaffold-project` | Tech profile (language, framework, build tool) + dev coding-standard |
| `dev/emit-code` | dev/coding-standard + dev/error-handling-policy + dev/dependency-policy + arch/component-design + arch/interface-contract |
| `qa/emit-tests` | ISTQB CTFL test design + qa/test-strategy + qa/test-cases + dev/test-strategy |

Bridge skills do not invent methodology — they execute the methodology already pinned in their input specs against the tech profile's conventions.

### Demo-fixture extension

Today the demo fixture's ground truth (`tests/fixtures/expected/`) contains JSON specs only. To validate bridge skills, ground truth must be extended with reference implementation artifacts:

- `tests/fixtures/expected/arch/demo-fixture/render-diagrams/` — reference `.mmd` files for each view-type
- `tests/fixtures/expected/ux/demo-fixture/render-mockups/` — reference HTML pages
- `tests/fixtures/expected/dev/demo-fixture/emit-code/` — reference source files per task (subset; full task coverage is not required for fixture validation)
- `tests/fixtures/expected/qa/demo-fixture/emit-tests/` — reference test files

This is non-trivial work; the demo-fixture extension is sequenced one scope at a time, gated on bridge-skill stabilization for that scope.

## Implementation notes

The bridge ships in waves to limit scope per phase:

**Wave A — Visual renders (low risk, high visibility)**
1. `arch/render-diagrams` — emits Mermaid `.mmd` files from `component-set.json` + `data-model.json` + `graph.json`. View-types: component, entity-relationship, dependency. C4-Structurizr emission deferred to a later wave.
2. `ux/render-mockups` — emits HTML+CSS pages from `wireframes.json`. One page per wireframe; semantic HTML5; minimal inline CSS keyed to the wireframe's layout grid.
3. `ux/render-clickdummy` — emits a tiny static site (one index + one page per wireframe in the clickdummy's nav graph) with hash-route navigation. Opens locally in a browser.

Wave A skills are pure-spec → text-output transforms. No subagent invocation. Estimated effort: ~3–5 days each as co-working tasks.

**Wave B — Code + test generators (higher risk, scope-significant)**
1. `dev/scaffold-project` — emits project skeleton (build config, source/test directories, lint config) per the tech profile. Inline LLM emission.
2. `dev/emit-code` — for each work unit in `dev/refine-prp/prp.json`, dispatches a subagent with the brief (task + coding standard + relevant component design + interface contracts) and captures the emitted source files. Iterates on compile errors within the subagent's bounds.
3. `qa/emit-tests` — for each test case in `qa/test-cases/test-cases.json`, dispatches a subagent that emits the test file in the tech profile's test framework, runs the test against the emitted code, fixes failures, captures the final test file.

Wave B introduces subagent delegation, iterative compile/test loops, and tech-profile-specific code generation. Estimated effort: ~2–4 weeks for the first language target.

**Wave C — Tech-profile coverage**
Once Wave B is stable on one tech profile, extend to additional profiles. Each new language target is roughly half the effort of the first.

### Cache strategy interaction

Bridge skills are SKILL.md units and participate in Tier 3 caching per ADR-005. Wave A skills are short-running and cache-friendly. Wave B skills delegating to subagents emit their *brief* as the Tier-3-stable surface; the subagent's per-iteration output is non-cacheable (per-run by definition).

### Quality gates for bridge artifacts

Each scope's `governance-check` skill is extended to validate bridge artifacts against their source specs:

- `arch/governance-check` — every component in `component-set.json` must appear in `render-diagrams/components.mmd`; every entity in `data-model.json` must appear in `render-diagrams/entities.mmd`.
- `ux/governance-check` — every wireframe ID in `wireframes.json` must have a corresponding `render-mockups/<id>.html`; every clickdummy nav edge must resolve to an existing target page.
- `dev/governance-check` — every work unit in `prp.json` flagged for code emission must have at least one source file under `emit-code/`; emitted code must compile (or pass the tech profile's syntax check); emitted code's public functions must match the interface contracts from `arch/interface-contract`.
- `qa/governance-check` — every test case ID in `test-cases.json` must have a corresponding test file; test files must execute (pass-or-fail; failure is allowed if it identifies a real code defect).

## Alternatives considered

### A. Stay pure spec framework (current state)

Keep the framework as it is; rely entirely on downstream tooling (Cursor, Copilot, Claude Code) to consume the specs and produce implementations.

**Rejected.** Does not match the author's stated intent. The framework's value proposition becomes "we produce more JSON" — which is not differentiated from a structured-output spec generator and does not deliver the "I can see / run / compile what came out" experience the author described.

### B. Full in-framework generators

Add complete in-framework generators for every scope — no subagent delegation, no Mermaid/HTML escape hatches; the framework itself emits compiled binaries, deployed services, rendered images.

**Rejected.** Massive scope expansion that partly duplicates Cursor/Copilot/Claude Code/IDE tooling. The framework would compete on terrain where dedicated tools have years of investment. Bridge skills with text-format outputs + subagent delegation is the lower-cost path with comparable user-visible value.

### C. Pure downstream-brief production (no rendering at all)

Bridge skills produce only *briefs* (markdown prompts) that the user pastes into a downstream tool. No artifacts emitted; the bridge is documentation.

**Rejected.** Doesn't fix the "I can't see anything" problem the author flagged. A brief is still abstract. The minimum viable bridge produces *something the user can open* — Mermaid is the lightest such target.

### D. Bridge as a separate framework

Ship the bridge layer as a distinct project (e.g. "OriginForge") that depends on the spec framework. Keep the spec framework's name and scope as-is.

**Rejected.** Splits the user experience without architectural justification. The bridge layer's value is *integrated execution from source documents to implementation artifacts* — separating it weakens that. Adding bridge skills under the existing scope directories is the natural shape.

## Consequences

### Positive

- **The framework finally delivers what the author described.** A user opens `spor/runs/<run-id>/` and sees diagrams (rendered), mockups (openable), code (compilable), tests (runnable). The "too abstracted" complaint is resolved.
- **The upstream → downstream handoff is explicit, auditable, reproducible.** Every bridge skill's brief and output is captured in the run directory; the path from source doc to final artifact is one navigable tree.
- **Tech-profile leverage compounds.** A single tech profile drives both spec conventions (existing) and implementation conventions (new). Switching profiles re-derives both layers consistently.
- **Subagent delegation is a clean seam.** Where the framework's structured approach doesn't help (e.g. iterative compile-fix loops), it delegates; where structure adds value (the brief, the manifest), it produces it. Hybrid model.
- **Quality gates extend naturally.** Each scope's `governance-check` already validates spec quality; adding bridge-artifact validation reuses the same pattern.

### Negative / risks

- **Scope roughly doubles.** Existing skills: ~50 across 7 scopes. Bridge skills: estimated +5–10 across 4 scopes. Demo fixture grows to include reference implementations. Documentation grows proportionally.
- **Subagent delegation introduces operational complexity.** Wave B skills depend on subagent transcripts being captured, retried correctly, and audited. Failure modes include partial completions, infinite compile-fix loops, runaway costs.
- **Tech-profile coupling deepens.** A bridge skill emits code in *a specific* language/framework. Adding a new tech profile becomes a larger task (the bridge layer must support it too).
- **Measurement gate must be redefined.** Phase 1's spec-cost comparison is no longer the framework's primary value gauge. A Phase 2 gate is needed — likely "does the bridge produce useful artifacts at acceptable cost" — and its design is non-trivial (quality is harder to measure than cost).
- **Demo-fixture maintenance burden grows.** Reference implementation artifacts must be kept in sync with spec changes, methodology updates, and tech-profile evolution. A spec change that ripples into a bridge artifact requires updating ground truth in multiple places.
- **The "specs are durable, code is volatile" assumption stretches.** When the bridge emits code, that code becomes part of the run output, and consumers may rely on it. If the framework regenerates it differently next time, the downstream impact is real.

## Adoption plan

1. **✓ Author this ADR.** (Today; Proposed status.)
2. **○ Resolve the naming question.** Author chooses among OriginForge / BuildOrigin / BlueprintForge / DeliveryOrigin / keep SpecOrigin. Decision recorded as an amendment to this ADR. If a rename is chosen, a separate PR handles the directory/config/branding sweep.
3. **○ Amend ADR-001 §Roles-and-contracts** to mention the bridge layer as a downstream sibling of the spec layer; no other change required.
4. **○ Wave A — `arch/render-diagrams`** (first proof). Author the SKILL.md, ship Mermaid emission for component view + entity view + dependency view. Update arch/MANIFEST.md slice. Validate against the demo-fixture's `component-set.json`.
5. **○ Wave A — `ux/render-mockups` + `ux/render-clickdummy`.** Author SKILL.md units, ship HTML+CSS emission, static-site assembly for clickdummies. Update ux/MANIFEST.md slice.
6. **○ Wave A — demo-fixture extension for arch + ux.** Add reference `.mmd` and `.html` ground truth under `tests/fixtures/expected/`. Extend the existing comparison harness with file-presence + content-pattern checks.
7. **○ Wave A — governance-check extensions** for arch + ux to validate bridge artifacts against their source specs.
8. **○ Pause + assess.** With Wave A shipped, evaluate user feedback: are the visual artifacts useful? Are the bridge-skill prompts stable? Do the conventions need adjustment?
9. **○ Wave B — pick first tech profile.** Likely `tech/typescript-node` (matches the framework's own tooling).
10. **○ Wave B — `dev/scaffold-project` + `dev/emit-code`** for that profile.
11. **○ Wave B — `qa/emit-tests`** for that profile.
12. **○ Wave B — demo-fixture extension for dev + qa.**
13. **○ Phase 2 measurement design.** Define a new gate covering end-to-end spec → implementation cost; methodology design parallels Phase 1's structure.
14. **○ Promote ADR-006 to Accepted** once Wave A ships and Wave B's first skill is operational on the demo fixture.

## References

- [ADR-001](ADR-001-specorigin-architecture.md) — base architecture; this ADR's bridge layer is a downstream extension of §Roles-and-contracts.
- [ADR-004](ADR-004-profiles.md) — profiles drive bridge output conventions (language, framework, diagram style).
- [ADR-005](ADR-005-prompt-cache-strategy.md) — bridge skills participate in Tier 3 caching; subagent dispatch is per-run.
- [Mermaid](https://mermaid.js.org/) — text-based diagram format chosen for arch/render-diagrams.
- [C4 model](https://c4model.com/) — view-type taxonomy referenced for arch/render-diagrams.
- [Claude Agent SDK](https://docs.claude.com/en/api/agent-sdk) — subagent dispatch mechanism for Wave B skills (Anthropic runtime).
- [`docs/design/MEASUREMENT.md`](../design/MEASUREMENT.md) — Phase 1 measurement protocol; Phase 2 design to be added alongside Wave B.

## Amendment history

- *2026-05-11* — ADR-006 created in Proposed status. Authored in response to author's clarification (2026-05-11 session) that the framework's intended scope includes triggering implementation, not only producing specs. The bridge-layer architecture, the wave plan, the subagent delegation policy, the methodology grounding, and the demo-fixture extension plan are part of this initial draft. Promotion to Accepted is gated on Wave A shipping (arch + ux renders visible in the demo-fixture run) and Wave B's first skill (`dev/emit-code` on at least one task) being operational.
- *2026-05-11* — Naming consideration section extended. Two new candidates added (SpecDev, SpecForge) plus SpecDevOrigin. Strategic-positioning framing introduced: methodology alignment (SDD movement) vs independent brand. SpecDev recommended for methodology alignment (subject to naming-conflict check); SpecForge recommended for independent brand. SpecDevOrigin explicitly not recommended.
- *2026-05-11* — Naming decision **deferred** by author. Project keeps "SpecOrigin" for now; naming question parked.
- *2026-05-11* — Subagent delegation policy locked: **brief-as-canonical-artifact model** adopted (Option B from `docs/concept.md`). Bridge skills that delegate to a subagent produce a `brief.md` as their canonical artifact; downstream-emitted source/test files are captured but flagged as downstream-derived. Two-part quality gate added: brief completeness + code consistency.
- *2026-05-11* — Three-layer model directory + planner architecture locked. Spec + bridge skills share `skills/<scope>/<skill>/` flat layout with `layer:` frontmatter metadata. Integration skills get top-level `skills/integration/<target>/<skill>/` (cross-cutting; organized by target system). Planner model: 7 scope-planners cover spec + bridge per scope; 1 new `integration.planner` covers integration cross-scope (8 planners total). Detailed integration-layer architecture deferred to ADR-007.
- *2026-05-11* — `dev/emit-code` split into 7 target-typed bridge skills (`emit-api`, `emit-view`, `emit-ui`, `emit-business-logic`, `emit-data-access`, `emit-worker`, `emit-state`) + `emit-lib` for cross-side shared code. Split rationale: tighter per-target subagent brief (smaller Tier-3 cache footprint per call); aligns with how developers think about code organization; handles full-stack frameworks cleanly (one task may spawn multiple emit-* actions); language-ecosystem-universal vocabulary (Java/Spring, TypeScript/Node, Python/Django, .NET all map cleanly). `dev/decompose-tasks` gains `target_type` field per task driving planner routing. Optional dev/ extensions catalog added (emit-auth, emit-migration, emit-api-client, emit-middleware, emit-i18n-config, emit-styles, emit-config, emit-cli, emit-mobile-screen, emit-iac).
