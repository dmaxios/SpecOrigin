# SpecOrigin — Operation Modes Concept

- **Date:** 2026-07-17
- **Type:** concept study (deployment / operation scenarios)
- **Purpose:** analyse the current single-scenario assumption (framework embedded in the target project), evaluate the author's two new scenarios (separate workbench repo; skills-only plugin use), propose additional scenarios, and derive one unifying architecture concept.
- **Related:** [ADR-001](../decisions/ADR-001-specorigin-architecture.md) (runtime-neutrality, roles), [ADR-002](../decisions/ADR-002-mcp-migration-scope.md) (MCP), [ADR-007](../decisions/ADR-007-integration-layer.md) (integration safety defaults), [ADR-009](../decisions/ADR-009-skill-taxonomy.md) (kind × exec), [2026-07-16 landscape study](2026-07-16-sdd-framework-landscape.md)

---

## 1. Thesis

SpecOrigin already solved this class of problem once: **runtime-neutrality** keeps one canonical source and *builds* runtime-specific artifacts (`.claude/`, `.github/`). The same move solves operation modes:

> **What runtimes are to prompts, operation modes are to the framework: one canonical source, N emitted deployment forms.**

Embedded, workbench, and plugin are not three products. They are three build/configuration targets of the same canonical tree, differing only in (a) where three *roots* resolve to and (b) which subset of the role stack is active.

## 2. Status quo — what the current architecture assumes

Today exactly one scenario is supported: **embedded** — `spor:init` materializes `specorigin/`, `.claude/`, `.github/`, and `spor/` *inside* the target repository. The coupling points, verified in the tree:

| # | Coupling | Where |
| --- | --- | --- |
| C1 | Framework sources and target code share one repo root | `spor:init` layout; build emits into sibling `.claude/`/`.github/` |
| C2 | Data root `spor/` is repo-root-relative | `project.yaml data_root`; every SKILL.md Outputs path |
| C3 | One `project.yaml` = one project | profile pinning, fixture, integrations are singletons |
| C4 | Governance instruments assume same-repo git | bootstrap lock + pre-commit gate, run-lock, path-discipline audit, CI jobs |
| C5 | Emitted code lands directly in the working tree | dev/qa bridge skills write into the shared root; no boundary crossing |
| C6 | Skills presume the envelope exists | planner-provided `parameters`, gate policy from pm scope, run-id context |

Consequences of embedded-only: the **upgrade problem** (every consumer carries a full framework copy that strands on the next release), **repo pollution** (target repos carry ~200 framework files), and **no multi-project story**.

## 3. Scenario taxonomy

### M1 — Embedded (current)

Framework materialized in the target repo. Strength: zero-distance provenance — specs, evidence, and code version together; CI gates come for free. Weakness: C1–C5 above. **Keep it — but as the degenerate case of M2, not as a separate mode** (see §4).

### M2 — Workbench (author's primary intent)

SpecOrigin lives in its own repo; the orchestrator starts there; target repo(s) are completely separate.

The architectural key: **the target repo becomes an integration target.** SpecOrigin already has the exact machinery for governed writes to external systems (ADR-007: PLAN & APPROVE, dry-run-first, manifests, append-only ledger, `max_attempts: 1`, timeout→block). A separate target repo is just another external system — writes flow through a new `integration/git` target (branch → commit → PR), never through direct file emission. This turns the scariest part of separation (writing code into someone else's repo) into the *best-governed* path in the framework instead of a new risk surface.

Reads are simpler: brownfield analysis (`re/reverse-engineering`, arch scopes) needs only a declared read mount of the target; the path-discipline audit extends its allowed-read-set with the declared target root.

What changes:

- **Target anchor `.specorigin/`** — each target self-describes via `.specorigin/project.yaml` at its root (profile pinning, integrations, framework pin, profile overlays), discovered by a git-style walk-up probe; on absence SpecOrigin offers consent-gated bootstrap. No committed per-target state in the framework repo. Resolves C3.
- **Placement map inside the target** — machine-facing content under `.specorigin/` (declaration at root; `audit/` WORM evidence; variable state nested under `state/` — `runs/` gitignored, `archive/`); human-facing promoted artifacts under `docs/specorigin/` (following the `docs/<framework>/` trend of OpenSpec/Superpowers). Artifacts reach the docs tree only via **promotion** — one deterministic, scope-parameterized JUDGE-phase capability (`spor:promote`; ADR-010 D7), not a per-scope skill. Everything co-versioned with the code, nothing leaves the project (multi-client confidentiality); the framework repo holds zero project state and is read-only. Resolves C2.
- **Run-lock gains `framework_ref`** — the framework repo's git SHA + `framework_root_hash` at run start. The lock lives in the target (co-versioned with the target's state); what must be recorded explicitly is which framework produced it.
- **Writes via `integration/git`** — resolves C5 under existing ADR-007 safety defaults.

Wins: the upgrade problem disappears (one framework repo to update), the framework is a read-only, tag-pinnable tool, multi-project becomes natural, and project evidence stays inside each target — co-versioned and confidentiality-safe. Costs: the host runtime must grant cross-directory access (Claude Code `--add-dir`; Copilot workspace config), and CI gates on the *target* repo need a separate delivery (see M4).

### M3 — Skill-pack / plugin (author's second intent)

Skills used à la carte inside a host agent, as OpenSpec and Superpowers distribute — with the two operation modes the author names:

- **Mode 3a: self-orchestrated** — the meta-orchestrator + planners run; PLAN & APPROVE governs. This is M1/M2 with full envelope.
- **Mode 3b: host-orchestrated** — no SpecOrigin conductor; Claude Code / Copilot dispatches individual skills directly, the way Superpowers skills fire.

[ADR-009](../decisions/ADR-009-skill-taxonomy.md) already provides the selection criterion for what may ship in 3b: **`kind: capability` skills are candidates; `kind: pattern` skills and anything requiring planner consultation or gate policy is envelope-bound.** What's missing is making the dependency explicit — a frontmatter field:

```yaml
standalone: true | false   # true = degrades gracefully without planner-provided
                           # parameters, run-id context, or gate policy
```

A standalone-capable skill must: derive its parameters interactively when no plan supplies them, default its output root sensibly, and downgrade governance checks to advisory (there is no pm-authored gate policy to enforce). That contract is checkable in CI (a doctrine test dispatching each `standalone: true` skill with zero context).

Distribution is a **build target, not a fork**: `specorigin build --target plugin` emits a Claude Code plugin directory (marketplace manifest + curated skill subset, namespaced `spor:*`) and the Copilot equivalent. One canonical source; the plugin pack is generated, versioned, and never hand-maintained — exactly the `.claude/`/`.github/` discipline extended to a third channel.

Strategic value: the **adoption funnel**. The landscape study shows skills-first distribution is how the dominant peers (Superpowers ~225k stars, OpenSpec ~52k) acquired users. A curated "spor essentials" pack (e.g. `re/extract-requirements`, `arch/decision-record`, `sec/threat-model`, `qa/test-cases`) is the low-friction first contact; users who outgrow à-la-carte graduate to the workbench, where the differentiators (governance envelope, planner consultation, telemetry) live.

### M4 — CI gate (proposed addition)

Headless SpecOrigin as a pipeline step in the *target* repo: a pinned GitHub Action running `spor:validate`, governance checks, run-layout and artifact-schema validation against the specs the workbench produced. No orchestration, no LLM — the deterministic (`exec: deterministic`, ADR-009) subset only, so it is fast, cheap, and non-flaky. This is how workbench-mode governance reaches the target's merge queue, and it is an independently useful entry point ("adopt the gates before the framework").

### M5 — MCP server (proposed addition)

The workbench exposes planners and standalone skills as MCP tools; any MCP client (Claude Desktop, IDEs, other agents) becomes a host. ADR-002 already reserves the MCP migration scope — this slots in as its concrete use case rather than a new commitment. Best treated as a thin adapter over the same dispatch layer 3b uses; no new semantics.

### M6 — Portfolio (horizon)

Multi-target workbench: one workbench governs N repos (e.g. a microservice fleet), arch/integration scopes reason *across* targets, cross-repo consistency checks become first-class. Requires nothing conceptually new — it is M2 pointed at N self-describing targets with planners receiving a target parameter — but should wait until single-target workbench is proven.

## 4. The unifying concept: three roots

Every coupling in §2 reduces to one conflation: the framework currently assumes a single root. Introduce three, resolved by configuration:

| Root | Holds | Embedded (M1) | Workbench (M2) | Plugin (M3b) |
| --- | --- | --- | --- | --- |
| **framework root** | `specorigin/` canonical tree, scripts, schemas | target repo | workbench repo | host plugin dir (generated) |
| **workspace root(s)** | the code under analysis/construction | same repo | external repo(s), declared read mounts; writes via `integration/git` | host CWD |
| **data root** | project declaration, state, artifacts | same repo | **inside the target**: `.specorigin/` (state) + `docs/specorigin/` (artifacts) | host CWD; `.specorigin/` anchor honored if present |

**Embedded mode is the degenerate case where all three coincide.** That is the crucial design property: M1 requires no special-casing, no migration, and no second code path — it is M2 with three identical roots. The resolution layer is small: the target's `project.yaml` (discovered at its data root) declares the roots; scripts and skills resolve paths through them instead of assuming repo-root-relative. The recent `parameters.output_dir` dispatch change is already the right shape — the executor derives absolute paths centrally; skills never reconstruct them.

Mode is then not a proliferation of products but a configuration vector: *which roots, which role stack (full envelope vs. skills-only), which distribution channel (repo, plugin pack, action, MCP)*.

## 5. Trade-off summary

| | M1 embedded | M2 workbench | M3b plugin | M4 CI gate | M5 MCP |
| --- | --- | --- | --- | --- | --- |
| Governance strength | full | **full; evidence co-versioned in target** | advisory only | gates only | depends on host |
| Setup friction | high (repo pollution) | medium | **lowest** | low | medium |
| Upgrade path | worst (stranded copies) | **best** (one repo) | good (plugin update) | good (pinned action) | good |
| Multi-project | none | **native** | n/a | per-repo | native |
| Adoption funnel role | committed users | power users | **first contact** | team entry | ecosystem reach |
| New risk surface | — | cross-repo access; needs `framework_ref` in run-lock | skills without envelope | — | auth/transport |

## 6. Recommendation and phasing

**Make workbench (M2) the primary documented mode; keep embedded as its degenerate case; ship plugin (M3b) as a generated distribution channel, never a fork.** The differentiators the landscape study identifies — governance envelope, planner consultation, methodology grounding — all live in the envelope; the plugin pack is the funnel into it, not a competitor to it.

Phasing, each step independently shippable:

1. **Phase A — three-roots resolution + `.specorigin/` target anchor.** Path indirection layer; walk-up anchor discovery with consent-gated bootstrap; placement-map defaults; `framework_ref` in `RunLock.schema.yaml` + framework pin in the anchor; read-only workbench works (brownfield analysis of an external repo end-to-end, evidence written to the target's anchor). No workspace write path yet — lowest risk, immediately demoable.
2. **Phase B — `integration/git` target.** Branch/commit/PR writes under ADR-007 safety defaults; full workbench. This is the largest single piece and the one that must be right; the existing integration-ledger and dry-run machinery carry most of the load.
3. **Phase C — standalone-skill contract + plugin build target.** `standalone:` frontmatter + doctrine test; `build --target plugin` emitting the curated pack for Claude Code (marketplace format) and Copilot.
4. **Phase D — CI gate action (M4), then MCP adapter (M5).** Both are thin layers over machinery Phases A–C produce.

Suggested decision instrument: an **ADR-010 "Operation modes — three-roots model"** capturing §4 as binding architecture, with M4–M6 listed as non-binding horizon scenarios.

---

*Provenance note: this study derives from SpecOrigin's own design documents and the public-source landscape study of 2026-07-16. Peer-framework distribution facts (Superpowers, OpenSpec) are from the public sources cited there. No proprietary material was consulted.*

---

## Amendments

- **2026-07-17 (author review):** M2 state placement inverted from the initial draft — the data root lives **inside the target**, not the workbench; the framework repo holds zero project state and is read-only from a security perspective. Registry replaced by target self-description; `target_ref` → `framework_ref`. Bound in [ADR-010](../decisions/ADR-010-operation-modes.md).
- **2026-07-17 (author review 2):** target self-description rebuilt around a **`.specorigin/` anchor** at the target root (fixes the config-at-data-root bootstrapping flaw), with consent-gated creation on absence and a placement map: `.specorigin/` for machine-facing state, `docs/specorigin/` for human-facing artifacts per the `docs/<framework>/` ecosystem trend. Bound in [ADR-010](../decisions/ADR-010-operation-modes.md) D2.
- **2026-07-17 (author review 3):** promotion mechanism added as the operator of the placement map — single deterministic `spor:promote` capability with `promotes_to:` frontmatter, explicitly not per-scope skills. Bound in [ADR-010](../decisions/ADR-010-operation-modes.md) D7.
- **2026-07-19 (author review 4):** variable content nested under `.specorigin/state/`; `audit/` kept outside it (evidence, not wipe-safe state). Bound in [ADR-010](../decisions/ADR-010-operation-modes.md) D2.
