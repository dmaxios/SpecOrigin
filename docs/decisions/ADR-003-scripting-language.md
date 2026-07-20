# ADR-003: Scripting Language for SpecOrigin Tooling

- **Status:** Proposed
- **Date:** 2026-05-08
- **Deciders:** Project author (SpecOrigin)
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [ADR-001](ADR-001-specorigin-architecture.md) §Design-Principles-Reference (principle 7: pattern-driven; principle 8: script-first); [ADR-002](ADR-002-mcp-migration-scope.md)

## Context

SpecOrigin's design principles commit to **script-first for deterministic tasks** (ADR-001 §Design-Principles-Reference, principle 8): build-step transforms, schema validation, manifest aggregation, file moves, format conversion, and most v1 cross-cutting tooling are scripts, not LLM round-trips. As scripts accumulate, the choice of scripting language compounds.

Phase 0's first build pipeline was authored in Python (PyYAML + jsonschema). This was a defensible Phase 0 default (stdlib power, ubiquity, low setup cost), but it does **not** survive a forward-looking review against where SpecOrigin is heading:

- **VSCode extension** is a likely Phase 6+ distribution surface — VSCode extensions are TypeScript.
- **GitHub Action** is a likely distribution surface — Actions are TypeScript-first (composite/Docker actions exist but are second-class).
- **Web playground** for the framework is a plausible Phase 6+ artifact — TypeScript.
- **MCP server ecosystem** (per ADR-002): the reference SDK is TypeScript; both Python and TypeScript SDKs exist, but the larger MCP ecosystem leans TS.
- **One of SpecOrigin's two target runtimes is Claude Code** running inside VSCode — the host environment is TypeScript.

Continuing to author scripts in Python forecloses 80%+ code reuse across these future surfaces. Each Phase 1+ skill that wants a deterministic helper would compound that fork. Migrating later is materially costlier than migrating now.

This ADR records the decision to standardize on **TypeScript** as SpecOrigin's scripting language, and the runtime/toolchain choice that operationalizes it.

## Decision

**TypeScript is SpecOrigin's canonical scripting language.** All deterministic-task scripts under `specorigin/scripts/` (framework-level) and per-skill `scripts/` directories are authored in TypeScript.

**Runtime: Node.js + tsx for direct execution.**

- Scripts run via `npx tsx <script>.ts` — no compile step required for development or CI.
- For distribution (Phase 4+ CLI binary, Phase 6+ extension/Action), TypeScript is compiled to JavaScript via `tsc` into `dist/`.
- Targets: Node 20+ LTS for CI and dev; ES2022 language features; ESM modules (`"type": "module"`).

**Project structure.**

- `package.json` at the repo root declares dependencies, dev dependencies, and convenience npm scripts.
- `tsconfig.json` at the repo root configures the compiler for the whole project.
- TypeScript source lives co-located with what it serves (`specorigin/scripts/*.ts`, per-skill `scripts/*.ts`, `tests/*.ts`).
- Compiled JS output (`dist/`) and `node_modules/` are gitignored. Generated runtime artifacts under `.github/` and `.claude/` are committed (per ADR-001).

**Library choices (v1, can be revisited per package via ADR amendment):**

- **YAML:** [`js-yaml`](https://github.com/nodeca/js-yaml) — mature, widely used.
- **JSON Schema validation:** [`ajv`](https://ajv.js.org) (Draft 2020-12 build) + `ajv-formats`.
- **File globbing:** [`glob`](https://github.com/isaacs/node-glob) — universal compatibility.
- **CLI argument parsing:** Node's built-in `node:util.parseArgs` (Node 20+) — no external dep needed for v1's small CLI surfaces.
- **Filesystem & process:** `node:fs/promises`, `node:path`, `node:child_process` — all stdlib.

**Polyglot exception (allowed):** if a deterministic task has a uniquely strong fit with a non-TypeScript ecosystem (e.g., a Python data-science notebook for Phase 5 measurement post-processing, a shell one-liner inline in a CI step), it may be authored in that language and called from a TypeScript wrapper. The TypeScript wrapper is the canonical entry point so the rest of the framework sees a uniform invocation surface. Polyglot exceptions are documented in the calling skill's `Skill Execution` section.

## Consequences

### Positive

- **Code reuse across future surfaces.** A TypeScript build pipeline, schema validator, and manifest aggregator drop directly into a VSCode extension, a GitHub Action, an MCP server, or a Node CLI without rewriting.
- **MCP-server alignment with ADR-002.** Schema validation, manifest aggregation, run-id allocator, and artifact catalog (the MCP-v1 bucket) all run in the same language as their consumers.
- **Type safety across role boundaries.** TypeScript types generated from JSON Schemas (`specorigin/schemas/*.schema.yaml`) give compile-time validation of every PlannerOutput, consultation request/response, and WorkflowDescriptor shape. Python achieves this only with extra tooling.
- **Eats our own dog food.** VSCode is one of SpecOrigin's two target runtimes; matching the dev environment improves edit-loop ergonomics.
- **Single-toolchain story.** One language, one package manager, one test runner across framework scripts, MCP servers, and any future editor/CI tooling. Onboarding new contributors is simpler than juggling Python + Node.

### Negative

- **TypeScript is not stdlib-pure.** Three Phase 0 dependencies (`js-yaml`, `ajv`, `glob`) where Python's stdlib could *almost* (modulo PyYAML) suffice. Acceptable: each is mature, BSD/MIT licensed, and replaceable.
- **Node + tsx adds toolchain setup vs. Python.** First-time contributors run `npm install` instead of `pip install`. CI gets a `setup-node` step instead of `setup-python`. Not material.
- **TypeScript has a compile step for distribution.** Direct execution via `tsx` is fine for dev and CI; compiled JS is needed for CLI binaries and editor extensions. `tsc` is mature and the compile is fast; minor toolchain work.
- **Phase 0 work redone.** ~600 lines of Python (build script, watcher, schema validator, smoke test) port to TS. Cost is paid once, in this Phase 0 → Phase 1 transition.

### Neutral

- **TypeScript over JavaScript.** Type safety alone justifies it for a contract-driven framework. JS without TS is rejected — the runtime cost of misaligned schemas is too easy to hit, and TypeScript types from JSON Schema close the loop.
- **Skills with deterministic helpers.** Per ADR-001 principle 8, skills can have their own `scripts/` directories. Those are TypeScript by default. Each such skill ships with a minimal `package.json` *only if* it needs a dep beyond the framework root's; otherwise it shares the root deps.
- **Polyglot exception is rarely invoked.** v1 has no clear case. The exception exists so we don't have to amend this ADR for legitimate one-offs.

## Alternatives considered

### Alternative A — Continue with Python

Stay on Python + PyYAML + jsonschema. Rejected because:

1. Forecloses 80%+ code reuse for VSCode extension, GitHub Action, and web-playground surfaces — all TypeScript-first.
2. Misalignment with the larger MCP-server ecosystem (per ADR-002), where TypeScript SDKs are the reference path.
3. Migration cost compounds with every Phase 1+ skill that adds a Python helper. Migrating now (3 scripts) is materially cheaper than migrating later (dozens of skill-level scripts).
4. Loses the type-safety bridge from JSON Schema to compile-time checks.

### Alternative B — JavaScript without TypeScript

Use Node, drop the type-checker. Rejected because:

1. SpecOrigin is contract-driven (per ADR-001 principle 4): every role boundary is a schema. Type-checking those boundaries at compile time is a direct extension of the schema discipline, not an optional luxury.
2. The cost of TypeScript over plain JS is one config file and `tsx` instead of `node` at the invocation site. Trivial.

### Alternative C — Bun

Use [Bun](https://bun.sh) as the runtime: native TypeScript, single binary, faster cold start, integrated package manager and test runner. Rejected for v1 because:

1. Bun is newer; rare edge cases with npm packages still surface (improving rapidly, but not yet a non-issue).
2. GitHub Actions runners need an extra `setup-bun` action; Node is preinstalled.
3. The performance delta is irrelevant at SpecOrigin's v1 script sizes.
4. Defensible upgrade path post-Phase 5 if the dev-experience benefit becomes load-bearing — a future ADR can revisit.

### Alternative D — Deno

Use [Deno](https://deno.com): native TypeScript, secure-by-default permissions model, URL-based imports. Rejected because:

1. URL-based module system fragments the dependency story vs. the larger npm ecosystem (npm compatibility exists but isn't seamless).
2. Smaller community ⇒ rarer Stack Overflow / agent-training-data answers.
3. Permissions model is genuinely valuable for untrusted code execution but adds friction for a developer-tools project where the user already trusts their own scripts.

### Alternative E — Polyglot by default (Python for some, TS for others, choose per task)

Author each script in whatever language best fits the task at hand. Rejected because:

1. The uniform-toolchain benefit (one onboarding, one CI setup, one dependency story) is real. Polyglot defaults defeat it.
2. The polyglot **exception** (preserved in this ADR) covers the legitimate cases without making heterogeneity the norm.

## Migration plan (Phase 0 → Phase 1 transition)

This ADR's adoption triggers a one-time migration of the Phase 0 Python scripts. The migration is part of this ADR's adoption work, not a separate Phase 0 deliverable.

1. Set up Node project root (`package.json`, `tsconfig.json`).
2. Install dependencies: `js-yaml`, `ajv`, `ajv-formats`, `glob`; dev: `typescript`, `tsx`, `@types/node`, `@types/js-yaml`.
3. Port `specorigin/scripts/build.py` → `build.ts`.
4. Port `specorigin/scripts/watch.py` → `watch.ts`.
5. Port `specorigin/scripts/validate_schemas.py` → `validate-schemas.ts`.
6. Port `tests/build_smoke.py` → `tests/build-smoke.ts`.
7. Update CI workflow: `setup-python` → `setup-node`; `pip install` → `npm install`; `python` invocations → `npx tsx`.
8. Update `CONTRIBUTING.md` and the `/spor:build`, `/spor:watch` slash command specs.
9. Delete `requirements.txt` and the four Python scripts.
10. Verify the dual-runtime smoke test still passes; verify `build --check` still returns clean.

## References

- [ADR-001 §Design-Principles-Reference](ADR-001-specorigin-architecture.md#design-principles-reference) — principle 7 (pattern-driven) and principle 8 (script-first); this ADR refines principle 8's language choice.
- [ADR-002](ADR-002-mcp-migration-scope.md) — MCP server bucket whose v1 entries (schema validation, manifest aggregation, run-id allocator, artifact catalog, telemetry) all benefit from TypeScript alignment with the reference MCP SDK.
- [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/intro.html) — public-domain reference for the language.
- [tsx](https://tsx.is) — TypeScript execution runner used by SpecOrigin's dev/CI flow.
- [Node.js LTS](https://nodejs.org) — runtime target.

## Amendment history

- **2026-07-19** — Status → Proposed: the TypeScript/tsx toolchain is consumed pervasively (20+ framework scripts, 24 doctrine suites, full CI) without friction. The stated gate ("Phase 0 → Phase 1 migration completes green") remains the promotion event; the work has outgrown the phase nomenclature but the gate is honored as written.

- *2026-05-08* — ADR-003 created in Draft status. Promotion to Accepted is gated on the Phase 0 → Phase 1 migration completing cleanly (build + check + smoke all green on TypeScript) and on Phase 1 skill-level scripts adopting the same toolchain without friction.
