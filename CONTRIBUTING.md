# Contributing to SpecOrigin

SpecOrigin is in **Phase 0 — Project bootstrap**. The architecture and provenance rules are binding under [ADR-001](docs/decisions/ADR-001-specorigin-architecture.md); the MCP migration scope is captured in [ADR-002](docs/decisions/ADR-002-mcp-migration-scope.md).

## Provenance rules (binding)

SpecOrigin is **independent original work** in the AI-assisted SDLC field. Read [ADR-001 §Provenance](docs/decisions/ADR-001-specorigin-architecture.md#provenance) before contributing. Summary:

- **Idea-level reuse only.** General architectural patterns and industry-standard methodologies (BABOK, IREB CPRE, iSAQB CPSA, ISTQB CTFL, UXQB CPUX, IPMA ICB, NIST SSDF, DDD, OWASP, STRIDE, ADR-Nygard, JSON Schema, MCP, semver, …) are fair game.
- **No artifact-level copying.** Every file in this repo is authored fresh. No instruction files, prompts, agents, schemas, templates, or fixtures from any proprietary source.
- **No proprietary terminology.** Use functional scope names only: `re/`, `arch/`, `sec/`, `dev/`, `qa/`, `ux/`, `pm/`.
- **Fresh ADR sequence.** Cite SpecOrigin ADRs (ADR-001 onward) and public-domain references; never proprietary ADR numbers as authority.

If a proposed change requires importing or paraphrasing a proprietary artifact, the answer is to author it fresh from public-domain ideas instead.

## Local setup

SpecOrigin's tooling is **TypeScript on Node 20+** (per [ADR-003](docs/decisions/ADR-003-scripting-language.md)). Scripts run via `tsx` — no compile step required for development or CI.

```bash
npm install
```

`npm install` also runs a `prepare` script that points Git at the repo's `.githooks/` directory. The pre-commit hook there runs `npm run bootstrap-check` whenever a `.specorigin/` source path is staged, catching a stale `bootstrap.lock.json` before the commit lands (saves a CI round-trip on the most common contributor mistake — edit a SKILL.md frontmatter, forget to recompute the lock). If you cloned without running `npm install`, enable the hook manually:

```bash
git config core.hooksPath .githooks
```

The hook is convenience, not security — CI's `bootstrap-integrity` job is the real enforcement. The hook just shortens the feedback loop.

## Editing canonical sources

The hand-edited source of truth lives under [.specorigin/](.specorigin/). Runtime-specific artifacts under `.github/agents/`, `.github/prompts/`, `.github/instructions/`, `.claude/agents/`, `.claude/commands/`, and `.claude/settings.json` are **generated** by the build step — never edit them directly.

After editing anything under `.specorigin/`:

```bash
npm run build
```

For an interactive workflow, run the watcher in a side terminal:

```bash
npm run watch
```

Before pushing, run the full CI gate locally:

```bash
npm run ci          # typecheck + schemas + build:check + smoke
```

CI fails if generated artifacts drift from canonical sources, if any schema fails to validate, or if the dual-runtime smoke test fails.

## Conventions

- **Schemas first.** A new boundary between roles starts with a JSON Schema 2020-12 file under `.specorigin/schemas/`. Free-form data exchange between roles is rejected (per ADR-001 §Design-Principles-Reference, contract-driven).
- **Script first for deterministic tasks.** Parsing, validation, templating, file moves, and format conversion are scripts under `.specorigin/scripts/`. LLM round-trips are reserved for genuine domain reasoning.
- **No hardcoded values.** Anything that could plausibly differ across projects goes in `.specorigin/configs/`.
- **Caps are CI-enforced.** `meta-orchestrator.md` ≤ 250 lines target / ≤ 400 hard cap; `<scope>.planner.md` ≤ 200 lines target. Splitting a planner into sub-specialists is preferred over raising the cap.

## Commit and PR

- Branch from `main`. Open a PR; merges via squash.
- Commit messages: short imperative subject, body if context warrants. No specific footer required.
- A reviewer (currently `@dmaxios` per [.github/CODEOWNERS](.github/CODEOWNERS)) approves before merge.

## Reporting issues

Phase 0 issues go in the repo's GitHub issue tracker. Tag with `phase-0` and the relevant deliverable (`adr`, `schemas`, `build-step`, `commands`, `ci`, `mcp`, `smoke-test`).
