# ADR-010: Operation modes — the three-roots model

- **Status:** Draft
- **Date:** 2026-07-17
- **Deciders:** Project author
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Runtime-Neutrality (one canonical source, N emitted forms — the move this ADR repeats at deployment level); [ADR-002](ADR-002-mcp-migration-scope.md) (MCP adapter slots into the reserved scope); [ADR-007](ADR-007-integration-layer.md) (safety defaults governing all external writes, now including target repos); [ADR-009](ADR-009-skill-taxonomy.md) (`kind` axis selects standalone-capable skills); [operation-modes concept study](../studies/2026-07-17-operation-modes-concept.md) (analysis this ADR binds)

## Context

SpecOrigin has assumed exactly one deployment scenario: **embedded** — `spor:init` materializes the framework inside the target repository. Six coupling points encode that assumption (concept study §2): shared repo root, repo-root-relative data root, singleton `project.yaml`, same-repo governance instruments (bootstrap lock, run-lock, path-discipline, CI), direct code emission into the shared working tree, and skills that presume the planner envelope exists.

Two new scenarios are now required, and more are foreseeable:

- **Workbench** — SpecOrigin runs from its own repo; the target repo is completely separate. Motivations: the embedded upgrade problem (every consumer carries a stranded framework copy), target-repo pollution (~200 framework files), and a future multi-project story.
- **Skills-only plugin** — individual skills dispatched by a host agent (Claude Code, Copilot) with no SpecOrigin conductor, the distribution model of the dominant peers (Superpowers, OpenSpec — see the 2026-07-16 landscape study). Requires supporting two orchestration modes: self-orchestrated (meta drives) and host-orchestrated (à la carte).
- Foreseeable: headless CI gate in target repos, MCP server exposure, multi-target portfolio.

The risk to avoid is mode proliferation: three products, branching code paths, or a plugin fork that drifts from canonical sources.

## Decision

### D1 — Three roots, resolved by configuration

The framework distinguishes three roots wherever a path is resolved:

| Root | Holds | M2 resolution |
| --- | --- | --- |
| **framework root** | the `specorigin/` canonical tree, scripts, schemas | workbench repo — **read-only** |
| **workspace root(s)** | the code under analysis / construction | target repo |
| **data root** | project declaration, state, and artifacts | **inside the target**, split per the D2 placement map (`.specorigin/` + `docs/specorigin/`) |

**The framework repo holds zero project state** (its own `spor/` exists only for dogfooding, target = self). All project persistence — runs, locks, telemetry, ledgers, specs — lives with the project: evidence stays co-versioned with the code it attests, and multi-client work never mixes project data into a shared repo. From a security perspective the framework repo is a read-only, tag-pinnable tool.

**Embedded mode is the degenerate case where all three coincide.** There is no mode enum and no second code path: a *mode* is the resolved configuration vector (which roots, which role stack, which distribution channel). Scripts and skills never assume repo-root-relative paths; they resolve through a single resolver, extending the `parameters.output_dir` dispatch precedent (the executor derives paths centrally; writers never reconstruct them).

### D2 — Target anchor `.specorigin/`: discovery, bootstrap, placement

Consequence of D1: the framework repo keeps no committed per-target state — each target self-describes. The anchor is a well-known directory at the target root, playing the role `.git/` plays for git:

- **Discovery.** The orchestrator (and any standalone skill) probes for `.specorigin/project.yaml`, walking up parent directories from CWD. Everything project-specific resolves from that file. This is the fix for the bootstrapping flaw of config-at-data-root: `data_root` is declared *in* `project.yaml`, so `project.yaml` cannot live at a location the config itself defines.
- **Bootstrap on absence.** When no anchor is found, SpecOrigin **offers** to create it (`.specorigin/project.yaml` + default layout) — with explicit user confirmation, never as a silent side effect of pointing the orchestrator at a repo. Creating files in a target one was asked to *analyze* is a write, and writes get consent.
- **Placement map** (defaults; every path remappable via `project.yaml` `data_subdirs`):

  | Class | Default location | Nature |
  | --- | --- | --- |
  | declaration | `.specorigin/` root — `project.yaml`, framework pin, `profiles/` overlays | committed, hand-edited |
  | evidence | `.specorigin/audit/` — append-only WORM ledgers | committed, machine-appended; never wiped |
  | working state | `.specorigin/state/` — `runs/` (gitignored), `archive/` | machine-managed; safe-to-wipe semantics |
  | human-facing artifacts | `docs/specorigin/` — promoted specs, rendered diagrams; `docs/specorigin/sources/` | the target's own documentation |

  All variable content nests under one `state/` subdir so the anchor's root stays a one-glance surface (declaration + evidence only), cleanup is a single command, and the gitignore is one line. `audit/` deliberately sits **outside** `state/`: it is evidence, not state, and must never inherit safe-to-wipe semantics. Precedent for config + growing machine content in one anchor dir: `.git/`, DVC's `.dvc/` (committed `config` + gitignored `cache`).

  The split follows the ecosystem trend (`docs/<framework>/` as practiced by OpenSpec, Superpowers) for what it fits — promoted artifacts *are* the target's documentation — while keeping run state and ledgers out of the docs tree, which the peers can afford only because they carry no evidence machinery. A separated target's root gains exactly one hidden directory; everything visible lands inside `docs/`.
- **Naming.** The dot-prefix is deliberate and consistent with the framework-repo rename, not a reversal of it: visible = the product (in the framework repo, `specorigin/` *is* the product), dotted = tool-facing metadata (in a target repo, SpecOrigin config is tooling). One brand, two anchors: `.specorigin/` (machine-facing) and `docs/specorigin/` (human-facing). `spor` remains the command namespace only.
- **Degenerate case.** Today's embedded `configs/project.yaml` remains valid for the self-target; resolution order is `.specorigin/project.yaml` first. A local recent-targets list in the workbench is permitted as a gitignored convenience, never as committed state.

### D3 — Write boundary: data root direct, workspace via integration

Reads from a separated workspace need no ceremony beyond **declared read mounts**; the path-discipline audit's allowed-read-set extends with the declared workspace root, nothing else.

Writes split by a path rule the path-discipline audit enforces:

- **Under the D2 placement map (`.specorigin/…`, `docs/specorigin/…`)** — direct writes are permitted: this is the framework's own additive evidence-and-artifacts surface, the same writes embedded mode performs today.
- **Anywhere else in the target tree (the code)** — exclusively through a new **`integration/git` target** (branch → commit → PR) under the full ADR-007 safety envelope: PLAN & APPROVE, dry-run-first, per-write manifests, append-only ledger, `max_attempts: 1`, consultation-timeout → block. Bridge skills (`dev/emit-*`, `qa/emit-tests`) write briefs and generated code to the data root; *landing* that code in the workspace is an integration action.

### D4 — Run provenance binds the framework state

With the run-lock living in the target's data root, the target's own state is co-versioned with the evidence — what must be recorded explicitly is the inverse: **which framework ran**. `RunLock.schema.yaml` gains a `framework_ref` field — the framework repo's git SHA plus its `framework_root_hash` from `bootstrap.lock.json` at run start; the target's committed framework pin in `.specorigin/project.yaml` (D2) is its declaration-side counterpart, letting `spor:upgrade` and the M4 CI-gate action check compatibility without a run. A run that cannot state which framework version produced it is not attestable; embedded runs had this implicitly via co-versioning, separated runs record it explicitly. Phase A (see Adoption) must include this.

### D5 — Standalone-skill contract

Skill frontmatter gains `standalone: true | false` (default `false`). `standalone: true` asserts the skill degrades gracefully without the envelope: it derives parameters interactively when no plan supplies them, defaults its output root sensibly, and downgrades governance checks to advisory. Eligibility follows ADR-009: only `kind: capability` skills may declare `standalone: true`; `kind: pattern` skills and anything requiring planner consultation or pm-authored gate policy are envelope-bound. The contract is CI-pinned by a doctrine test that dispatches each `standalone: true` skill with zero context.

### D6 — Distribution channels are build targets, never forks

Per ADR-001 runtime-neutrality extended to deployment: `specorigin build` gains channel targets that emit generated, never-hand-edited artifacts —

- `--target plugin`: curated `standalone: true` skill pack in Claude Code plugin format (and Copilot equivalent), namespaced `spor:*`;
- CI-gate action: the deterministic (`exec: deterministic`) validation subset packaged as a pinned action for target repos;
- MCP adapter (ADR-002 scope): planners and standalone skills exposed as MCP tools over the same dispatch layer.

The build-sync CI gate and the edit-canonical-never-generated rule apply to every channel.

### D7 — Promotion mechanism: one capability, scope-parameterized

The D2 placement map needs the step that legitimately moves artifacts into `docs/specorigin/…`: **promotion** — the explicit JUDGE act that turns an accepted run artifact into current truth. Per ADR-009 it is `kind: capability, exec: deterministic`, therefore script-first and **not** a per-scope skill (a 7× per-scope copy would repeat the granularity defect the 2026-05 assessments flagged for `governance-check`/`clarification-handler`). Three pieces:

- **`spor:promote`** — one user-facing command; consent-gated, since promotion defines current truth. Selecting *what* to promote is the user's JUDGE decision (optionally gate-assisted), never a model's.
- **`scripts/promote-artifacts.ts`** — one deterministic script: copy the artifact to its mapped destination, move the superseded version to `archive/`, stamp provenance (run-id + run-lock `root_hash`) on the promoted artifact, append a promotion record to the audit ledger. **Zero content transformation** — promotion that edits content breaks the attestation chain (promoted bytes must equal attested bytes). Assembly into human-readable form is the `render-*` bridge skills' job, before JUDGE.
- **`promotes_to:` SKILL.md frontmatter** — the per-scope-ness expressed as declaration: the skill that produces an artifact declares where its accepted form lives in the docs tree; the existing frontmatter/DAG validation machinery covers it.

## Implementation notes

- The resolver is one module used by scripts and injected into dispatch parameters; no skill body parses roots itself.
- **Session CWD in M2 is the target, not the workbench.** Host agents anchor default write permissions to the current working directory; starting in the target makes the host's default write scope coincide exactly with where writes belong (the target's data root), while the framework repo is mounted read-only as an additional directory (Claude Code `--add-dir`; Copilot workspace config). The inverse (CWD = framework, write grants into the target) fights every host's permission model.
- Telemetry, ledgers, and locks always live in the data root — inside the target, co-versioned with the code they attest.

## Alternatives considered

### A. Separate repos / forks per mode

A workbench product and a plugin product forked from embedded. Rejected: guaranteed drift, triple maintenance, and it abandons the framework's own core move (canonical source → generated forms).

### B. Mode enum with branching code paths

`mode: embedded | workbench | plugin` switching behavior throughout. Rejected: the enum is a symptom — every branch it would guard reduces to a path-resolution difference the three-roots model expresses declaratively. (Same failure shape as the single `kind` enum rejected in ADR-009.)

### C. Workbench as a wrapper CLI around embedded

Keep embedded semantics; a wrapper copies the target in, runs, copies results out. Rejected: destroys provenance (the evidence would attest a copy, not the target), doubles disk state, and the copy-out step is an ungoverned external write — precisely what D3 exists to prevent.

### D. Plugin-first rewrite

Rebuild SpecOrigin as a skills library (the Superpowers shape) and drop the conductor. Rejected: the landscape study shows the governance envelope and planner consultation are the differentiators; skills-only is the funnel into them, not a replacement.

## Consequences

### Positive

- The embedded upgrade problem dissolves: one framework repo to update; targets carry at most a thin pointer.
- Target repos carry exactly one hidden anchor (`.specorigin/`) plus artifacts inside their own `docs/` tree; multi-project (portfolio) is just more self-describing targets, not a redesign.
- Project evidence (runs, telemetry, ledgers, locks) stays in the target, co-versioned with the code it attests; no project data ever accumulates in the framework repo — the confidentiality-safe posture for multi-client use.
- Writes to targets inherit the best-governed path in the framework (ADR-007) instead of creating a new risk surface.
- The plugin pack gives a low-friction adoption funnel without forking; users graduate into the envelope.

### Negative / risks

- Path-resolution refactor touches many scripts; mitigated by the single-resolver rule and the existing path-discipline / run-layout validators catching regressions.
- Cross-repo access depends on host-runtime capabilities; documented per runtime, degraded gracefully (read-only workbench works everywhere).
- Plugin-pack drift risk if the build-target discipline slips; mitigated by extending the build-sync CI gate to every channel (D6).
- Until Phase B, workbench mode cannot write to targets — read-only analysis only; this is an explicit, communicated limitation, not a gap.

## Adoption plan

Work-bound phases per [PROMOTION.md](PROMOTION.md); each independently shippable:

1. **Phase A — roots + target anchor + provenance + promotion.** Resolver module; `.specorigin/` discovery (walk-up probe) with consent-gated bootstrap; placement-map defaults; `framework_ref` in RunLock + framework pin in the anchor; `spor:promote` + `promote-artifacts.ts` + `promotes_to:` frontmatter (D7 — without it nothing legitimately reaches `docs/specorigin/`); read-only workbench end-to-end (brownfield analysis of an external repo, evidence written to the target's anchor, accepted artifacts promoted). Promotion gate for this ADR → Proposed.
2. **Phase B — `integration/git`.** Governed writes; full workbench. Gate → Accepted.
3. **Phase C — standalone contract + plugin build target.** `standalone:` frontmatter + doctrine test; curated pack emission.
4. **Phase D — CI-gate action, then MCP adapter.** Thin layers over A–C machinery.

## References

- [Operation-modes concept study, 2026-07-17](../studies/2026-07-17-operation-modes-concept.md) — analysis and trade-off matrix this ADR binds.
- [SDD framework landscape study, 2026-07-16](../studies/2026-07-16-sdd-framework-landscape.md) — peer distribution models (Superpowers, OpenSpec) grounding D5/D6.
- ADR-001, ADR-002, ADR-007, ADR-009 as listed under Related.

## Amendment history

- **2026-07-17** — Initial draft.
- **2026-07-17 (author review)** — M2 state placement inverted: data root lives **inside the target**, the framework repo holds zero project state and is read-only (multi-client confidentiality; evidence co-versioned with code; framework tag-pinnable). Registry replaced by target self-description; `target_ref` replaced by `framework_ref`; session-CWD guidance added.
- **2026-07-17 (author review 2)** — D2 rebuilt around the **`.specorigin/` target anchor**: walk-up discovery, consent-gated bootstrap on absence, and a placement map splitting machine-facing state (`.specorigin/`) from human-facing artifacts (`docs/specorigin/`, following the `docs/<framework>/` ecosystem trend). Framework pin added to the anchor as the declaration-side counterpart of `framework_ref`.
- **2026-07-19 (WP6 landed)** — M4 + M5 implemented as thin layers. CI gate: `target-gate.ts` (anchor presence, framework-pin compat — warn by default / fail `--strict`, per-run layout validation, **promotion integrity**: every provenance sidecar re-verified against its artifact's live sha256, promotion-log well-formedness) packaged as the composite action `actions/gate` for target repos (`uses: …/actions/gate@<tag>`). MCP adapter: dependency-free stdio server with the honest ADR-009 mapping — standalone + planning skills as MCP **prompts** (plans labeled advisory per ADR-011 D7), deterministic scripts as MCP **tools** (resolve_roots, validate_run_layout, target_gate).
- **2026-07-19 (WP5 landed)** — D6 plugin channel implemented: `build-plugin.ts` emits the curated `standalone: true` pack as a Claude Code plugin (`dist/plugin/spor/`, generated + gitignored; doctrine test regenerates and validates). Shared-namespace naming: flat dirs + `spor-` prefix (`spor-sec-secret-scan`), canonical identity in `metadata.canonical_name`; includes expanded; envelope-bound skills excluded by construction. In-repo runtime trees deliberately keep nesting + unprefixed kebab names (author decision — orchestrator consumes them by file read, not via a registry). Bundling decision for script-bearing skills: documented runtime prerequisite (no framework-script imports in current pack members); revisit when one ships.
- **2026-07-19 (WP3 landed)** — D5 implemented with the sharpened eligibility rule: `standalone:` frontmatter, schema-enforced (`kind: capability` required; `emits_external: true` forbidden), zero-context contract documented per skill (`## Standalone` section), governance-check and integration writes hard-excluded by doctrine test. Runtime emissions now fold all non-standard frontmatter under `metadata:` per the Agent Skills spec (canonical stays flat; the fold is a build transform like tool vocabulary, incl. `tools:` → runtime `allowed-tools`).
- **2026-07-19 (author review 4)** — D2 placement map refined: variable content nests under **`.specorigin/state/`** (`runs/`, `archive/`) so the anchor root holds only declaration + evidence; `audit/` stays outside `state/` (WORM evidence must not inherit wipe semantics). Addresses the config-vs-growing-content conflation concern; precedent `.git/` / `.dvc/`.
- **2026-07-17 (author review 3)** — D7 added: **promotion mechanism** operating the placement map — one deterministic, scope-parameterized capability (`spor:promote` + `promote-artifacts.ts` + `promotes_to:` frontmatter), explicitly not a per-scope skill; zero content transformation to preserve the attestation chain. Added to Phase A.
- **2026-07-25 (D2 resolution order actually implemented)** — Phase A had shipped anchor *discovery* (`resolve-roots.ts`) but `resolve-project-profiles.ts` still hardcoded `specorigin/configs/project.yaml`, so an anchored target's declaration never reached planning — D2's stated resolution order was documented, not built. Now implemented: explicit `--config` → anchor (walk-up from CWD) → embedded fallback, with the choice recorded as `config_source` in the resolution summary so a run's provenance states *where* its pinning was declared, not only what it was. The self-target's declaration migrated from the embedded config into `.specorigin/project.yaml`; the embedded file is retained and re-headed as the un-anchored fallback, since its `profiles.tech: web-spa-node-ts` describes the **demo fixture's** project (a web SPA), not SpecOrigin (promptware) — the framework-root/target-root conflation D1 exists to separate. A demo-fixture run pins its stack per-run via `parameters.tech_profile_path`. Two defects found and fixed in the same script: tier-1 cache boundaries hashed the hardcoded embedded config rather than the declaration actually read (making the prefix hash blind to what steered the run), and **tier-2 boundaries had been silently empty since the ADR-011 migration** — the loop still named the retired `specorigin/planners/<scope>.planner.md` behind an `existsSync` guard, so ADR-005's planner-stable cache tier was simply not computed. Both are now pinned by resolver test cases 13–15. Consequence to watch: composing the self-target from promptware fragments grew `tech-profile-effective.json` 8.2 KB → 13.9 KB, taking the tier-1 prefix from 86.6 % to 90.9 % of budget.
