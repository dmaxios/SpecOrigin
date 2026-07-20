# ADR-002: MCP Migration Scope (v1)

- **Status:** Proposed
- **Date:** 2026-05-08
- **Deciders:** Project author (SpecOrigin)
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Runtime-Neutrality

## Context

ADR-001 §Runtime-Neutrality commits SpecOrigin to dual-runtime parity (Copilot Agent Mode + Claude Code) enforced by the build step and CI. Every tool-call boundary that the build step has to bridge is a place where Copilot's and Claude Code's surfaces can drift. The Model Context Protocol (MCP) is inherently runtime-neutral: an MCP server speaks the same wire protocol to any compliant client, so MCP-served tools do **not** require a runtime-specific build emission.

Phase 0 of SpecOrigin requires a binding decision on:

1. Which categories of tool surface migrate to MCP servers in v1.
2. Which stay runtime-specific (handled by the build step's vocabulary table).
3. Which defer to v2 or later.

This ADR records that decision. It is **declarative** — actual MCP server implementation happens incrementally in Phase 1+ alongside skill conversion. Phase 0 only fixes the scope.

## Decision

### Categorization framework

Every tool that SpecOrigin will use (or already uses via the runtime's built-in tool surface) is classified into exactly one bucket:

| Bucket               | Behaviour                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| **MCP-v1**           | Migrate to an MCP server during v1. The build step does not emit runtime-specific calls for these tools. |
| **MCP-v2**           | Recognised candidate, but deferred — implementation cost or stability concerns push it past v1.          |
| **Runtime-specific** | Stays as a per-runtime tool. The build step's `tool_vocabulary` table (in `specorigin/configs/build.yaml`) maps the canonical verb to the per-runtime tool name. |
| **Out-of-scope**     | Not used by SpecOrigin in any v1 scope. May be reconsidered if a v2/v3 scope demands it.                 |

A tool is classified **MCP-v1** when:
- It is invoked by ≥ 2 SpecOrigin scopes, **or**
- Its semantics are identical across runtimes and the runtime-specific bridge is non-trivial, **or**
- It is a custom SpecOrigin capability with no built-in equivalent in either runtime.

A tool is classified **runtime-specific** when:
- The runtime's built-in implementation is the load-bearing capability (file IO, terminal, agent dispatch, etc.), **and**
- The vocabulary translation is straightforward (1-to-1 name mapping).

### v1 classification

| Capability                                        | Bucket               | Rationale                                                                                                                                                       |
| ------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| File read / write / edit                          | Runtime-specific     | Built-in to both runtimes (`Read/Write/Edit` in Claude; `read_file/create_file/replace_string_in_file` in Copilot). Trivial vocabulary mapping.                  |
| Terminal / Bash execution                         | Runtime-specific     | Built-in (`Bash` / `run_in_terminal`). Trivial mapping.                                                                                                         |
| Glob / Grep / file search                         | Runtime-specific     | Built-in. Vocabulary mapping suffices.                                                                                                                          |
| Subagent dispatch                                 | Runtime-specific     | Each runtime exposes its own subagent primitive (`Agent` in Claude; `run_subagent` in Copilot). Semantically equivalent for v1; bridged via vocabulary table.   |
| **Schema validation** (JSON Schema 2020-12)       | **MCP-v1**           | Used by `validate-requirements`, `arch/*`, `sec/*` skills, the build step, and CI. Cross-scope and runtime-neutral.                                              |
| **Manifest aggregation** (`specorigin/skills/MANIFEST.md` reader)        | **MCP-v1**           | The meta-orchestrator and every planner consume the manifest. Implementing it once as an MCP server avoids duplicating discovery logic into each runtime emission.|
| **Run-id allocator** (run id generation, run-state stamping)              | **MCP-v1**           | Cross-scope; deterministic; identical semantics in any runtime.                                                                                                  |
| **Artifact-on-disk catalog** (path + summary lookup for prior artifacts)  | **MCP-v1**           | Cross-scope. Skills and the meta-orchestrator both query it. Encodes the artifact-on-disk discipline from ADR-001 §Roles-and-contracts.                          |
| Threat-model rule pack (STRIDE templates)         | MCP-v2               | Used by `sec/*` skills only in v1; cross-scope reuse is speculative until `dev/`+`qa/` arrive.                                                                  |
| BABOK reference content                           | MCP-v2               | Same — `re/*`-only in v1; reconsider when `pm/`/`ux/` land.                                                                                                     |
| MCP filesystem server (over a sandbox root)       | Runtime-specific     | Each runtime already provides a sandboxed file root. Adding an MCP layer on top is a v2/v3 isolation concern, not a v1 portability concern.                     |
| Web fetch / web search                            | Runtime-specific     | Both runtimes ship a built-in. Use the built-in via the vocabulary table.                                                                                       |
| Telemetry sinks (Phase 5 measurement)             | MCP-v1               | Cross-runtime measurement requires a single sink so Copilot and Claude runs land in the same store. MCP is the natural transport.                              |
| Notebook editing                                  | Out-of-scope         | Not used by any v1 scope.                                                                                                                                       |

### Implementation sequencing

- **Phase 1:** Implement the **schema validation** MCP server first (smallest surface; needed by Phase 1 skills and the existing `validate-schemas.ts`). The TypeScript script under `specorigin/scripts/validate-schemas.ts` is the v1 implementation (per [ADR-003](ADR-003-scripting-language.md)); wrapping it as an MCP server using the TypeScript reference SDK is a straightforward Phase 1 follow-up.
- **Phase 1:** Implement the **manifest aggregation** server alongside `re/planner` so the planner queries the manifest via MCP rather than ad-hoc file reads.
- **Phase 2:** Implement **run-id allocator** and **artifact catalog** as `arch/`+`sec/` come online and cross-scope artifact reuse becomes load-bearing.
- **Phase 5:** Implement **telemetry sinks** alongside the multi-fixture measurement work.

### Build-step vocabulary table

`specorigin/configs/build.yaml` already declares the runtime-specific vocabulary mapping for the **runtime-specific** bucket. MCP-served tools do **not** appear in the vocabulary table — they are referenced by their MCP tool name directly in canonical sources, and the build step emits MCP server config under each runtime's MCP entry point (`.mcp.json` for Copilot; `.claude/settings.json` for Claude Code).

## Consequences

### Positive

- **Smaller bridge surface.** Every MCP-v1 tool is one less divergence the build step has to bridge. Less surface ⇒ less drift risk.
- **Cross-scope reuse is structural, not duplicative.** Schema validation, manifest aggregation, and the artifact catalog are written once.
- **MCP servers are unit-testable** independent of either runtime.
- **No upfront over-engineering.** Built-in capabilities (file IO, bash, glob, subagent dispatch) stay runtime-specific; vocabulary mapping is a 30-line config table, not an MCP infrastructure investment.

### Negative

- **MCP server implementation cost.** Each MCP-v1 entry adds a small server to author + test. Sequencing puts these in Phase 1+ (alongside skill conversion) rather than concentrating them in Phase 0.
- **MCP client config diverges per runtime.** The build step emits MCP entry points into each runtime's settings file (`.mcp.json` / `.claude/settings.json`). Two emission paths, one canonical source. Acceptable.
- **Telemetry sink in Phase 5 is a critical-path dependency.** If MCP transport for telemetry isn't ready by Phase 5, measurement falls back to per-runtime stdout aggregation — uglier but not blocking.

### Neutral

- **MCP-v2 deferrals are revisited at the v1 → v2 boundary.** If a v2 scope (`dev/`, `qa/`) starts demanding cross-scope reuse of a deferred capability, it is promoted to MCP-v2 via an ADR amendment, not via individual decision drift.

## Alternatives considered

### Alternative A — Migrate everything to MCP in v1

Make every tool an MCP server, including file IO and bash. Rejected because:

1. The runtimes already ship robust built-in implementations of file IO, bash, glob, subagent dispatch. Re-implementing these as MCP servers adds infrastructure cost without reducing the bridge surface materially (the vocabulary mapping is trivial).
2. Phase 0 effort would balloon. Independent authoring is already deliberately slower than vendoring; piling on additional infrastructure work pushes Phase 1 measurement out.
3. v1 is a validation phase, not a productization phase. MCP for built-ins is a Phase 4+ optimization at best.

### Alternative B — Defer all MCP migration to v2

Stay runtime-specific for everything in v1; do MCP migration only after the architecture validates. Rejected because:

1. Some tools (schema validation, manifest aggregation) are needed by ≥ 2 scopes from Phase 1 onward. Doing them runtime-specific in v1 means rewriting them when v1 → v2 transitions — a deliberate piece of throwaway work that the cost-of-change discipline already counsels against.
2. The build step's bridge surface is the dual-runtime parity risk. The earliest MCP migrations remove that risk where it is highest (cross-scope tools).
3. Phase 5 telemetry requires cross-runtime sink unification; deferring it forces a Phase 5 emergency.

### Alternative C — MCP for all custom tooling, runtime-specific for everything else (this ADR)

The chosen approach. MCP earns its keep where it removes cross-scope duplication or runtime divergence; runtime-specific stays for built-ins where the vocabulary table is sufficient.

## References

- [ADR-001 §Runtime-Neutrality](ADR-001-specorigin-architecture.md#runtime-neutrality) — the binding requirement that motivates this ADR.
- [Model Context Protocol specification](https://modelcontextprotocol.io) — public, runtime-neutral.
- [`specorigin/configs/build.yaml`](../../specorigin/configs/build.yaml) — vocabulary table consumed by the runtime-specific bucket.

## Amendment history

- **2026-07-19** — Status → Proposed: the MCP adapter shipped (WP6, `scripts/mcp-server.ts` — skills as prompts, deterministic scripts as tools) and is protocol-exercised in CI. The adoption-confirmation gate (first real client consuming the server in production work) remains the promotion event.

- *2026-05-08* — ADR-002 created in Draft status. Promotion to Accepted is not gated on a measurement phase (this is a scoping decision, not an architectural validation); promotion happens when Phase 1 begins consuming the first MCP-v1 server (schema validation) and the bucket assignments are confirmed in practice.
