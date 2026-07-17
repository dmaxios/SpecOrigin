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

| Root | Holds |
| --- | --- |
| **framework root** | the `specorigin/` canonical tree, scripts, schemas |
| **workspace root(s)** | the code under analysis / construction |
| **data root** | `spor/` — runs, artifacts, evidence, telemetry |

**Embedded mode is the degenerate case where all three coincide.** There is no mode enum and no second code path: a *mode* is the resolved configuration vector (which roots, which role stack, which distribution channel). Scripts and skills never assume repo-root-relative paths; they resolve through a single resolver, extending the `parameters.output_dir` dispatch precedent (the executor derives paths centrally; writers never reconstruct them).

### D2 — Target registry

`configs/targets/<name>/project.yaml` holds one ProjectConfig per target (workspace path, profile pinning, integrations). The existing singleton `configs/project.yaml` remains valid as the sole implicit target (`self`) — embedded projects change nothing. Planners and the executor receive the active target as context; the data root resolves to `spor/<target>/…` when more than one target is registered.

### D3 — External workspaces are integration targets

Reads from a separated workspace go through **declared read mounts**; the path-discipline audit's allowed-read-set extends with the declared workspace root, nothing else.

Writes to a separated workspace go **exclusively through a new `integration/git` target** (branch → commit → PR) under the full ADR-007 safety envelope: PLAN & APPROVE, dry-run-first, per-write manifests, append-only ledger, `max_attempts: 1`, consultation-timeout → block. Direct file emission across the repo boundary is forbidden. Bridge skills (`dev/emit-*`, `qa/emit-tests`) still write briefs and generated code to the *data root*; landing that code in the target is an integration action.

### D4 — Run provenance binds the target state

`RunLock.schema.yaml` gains a required-when-separated field `target_ref` — the workspace's git SHA (per target) at run start. A workbench run that cannot state which state of the target it analysed is not attestable; embedded runs implicitly had this via co-versioning, separated runs must record it explicitly. Phase A (see Adoption) must include this — a workbench without it has a provenance hole embedded mode never had.

### D5 — Standalone-skill contract

Skill frontmatter gains `standalone: true | false` (default `false`). `standalone: true` asserts the skill degrades gracefully without the envelope: it derives parameters interactively when no plan supplies them, defaults its output root sensibly, and downgrades governance checks to advisory. Eligibility follows ADR-009: only `kind: capability` skills may declare `standalone: true`; `kind: pattern` skills and anything requiring planner consultation or pm-authored gate policy are envelope-bound. The contract is CI-pinned by a doctrine test that dispatches each `standalone: true` skill with zero context.

### D6 — Distribution channels are build targets, never forks

Per ADR-001 runtime-neutrality extended to deployment: `specorigin build` gains channel targets that emit generated, never-hand-edited artifacts —

- `--target plugin`: curated `standalone: true` skill pack in Claude Code plugin format (and Copilot equivalent), namespaced `spor:*`;
- CI-gate action: the deterministic (`exec: deterministic`) validation subset packaged as a pinned action for target repos;
- MCP adapter (ADR-002 scope): planners and standalone skills exposed as MCP tools over the same dispatch layer.

The build-sync CI gate and the edit-canonical-never-generated rule apply to every channel.

## Implementation notes

- The resolver is one module used by scripts and injected into dispatch parameters; no skill body parses roots itself.
- Cross-directory runtime access (Claude Code `--add-dir`, Copilot workspace config) is a host concern documented per runtime, not abstracted by the framework.
- Telemetry, ledgers, and locks always live in the data root — centralizing evidence in the workbench is a deliberate audit-posture choice, not an accident of layout.

## Alternatives considered

### A. Separate repos / forks per mode

A workbench product and a plugin product forked from embedded. Rejected: guaranteed drift, triple maintenance, and it abandons the framework's own core move (canonical source → generated forms).

### B. Mode enum with branching code paths

`mode: embedded | workbench | plugin` switching behavior throughout. Rejected: the enum is a symptom — every branch it would guard reduces to a path-resolution difference the three-roots model expresses declaratively. (Same failure shape as the single `kind` enum rejected in ADR-009.)

### C. Workbench as a wrapper CLI around embedded

Keep embedded semantics; a wrapper copies the target in, runs, copies results out. Rejected: destroys provenance (`target_ref` would attest a copy), doubles disk state, and the copy-out step is an ungoverned external write — precisely what D3 exists to prevent.

### D. Plugin-first rewrite

Rebuild SpecOrigin as a skills library (the Superpowers shape) and drop the conductor. Rejected: the landscape study shows the governance envelope and planner consultation are the differentiators; skills-only is the funnel into them, not a replacement.

## Consequences

### Positive

- The embedded upgrade problem dissolves: one framework repo to update; targets carry at most a thin pointer.
- Target repos stay clean; multi-project (portfolio) becomes a registry entry, not a redesign.
- Evidence store (runs, telemetry, ledgers, locks) centralizes in the workbench — strongest audit posture.
- Writes to targets inherit the best-governed path in the framework (ADR-007) instead of creating a new risk surface.
- The plugin pack gives a low-friction adoption funnel without forking; users graduate into the envelope.

### Negative / risks

- Path-resolution refactor touches many scripts; mitigated by the single-resolver rule and the existing path-discipline / run-layout validators catching regressions.
- Cross-repo access depends on host-runtime capabilities; documented per runtime, degraded gracefully (read-only workbench works everywhere).
- Plugin-pack drift risk if the build-target discipline slips; mitigated by extending the build-sync CI gate to every channel (D6).
- Until Phase B, workbench mode cannot write to targets — read-only analysis only; this is an explicit, communicated limitation, not a gap.

## Adoption plan

Work-bound phases per [PROMOTION.md](PROMOTION.md); each independently shippable:

1. **Phase A — roots + registry + provenance.** Resolver module; `configs/targets/`; `target_ref` in RunLock; read-only workbench end-to-end (brownfield analysis of an external repo). Promotion gate for this ADR → Proposed.
2. **Phase B — `integration/git`.** Governed writes; full workbench. Gate → Accepted.
3. **Phase C — standalone contract + plugin build target.** `standalone:` frontmatter + doctrine test; curated pack emission.
4. **Phase D — CI-gate action, then MCP adapter.** Thin layers over A–C machinery.

## References

- [Operation-modes concept study, 2026-07-17](../studies/2026-07-17-operation-modes-concept.md) — analysis and trade-off matrix this ADR binds.
- [SDD framework landscape study, 2026-07-16](../studies/2026-07-16-sdd-framework-landscape.md) — peer distribution models (Superpowers, OpenSpec) grounding D5/D6.
- ADR-001, ADR-002, ADR-007, ADR-009 as listed under Related.

## Amendment history

- **2026-07-17** — Initial draft.
