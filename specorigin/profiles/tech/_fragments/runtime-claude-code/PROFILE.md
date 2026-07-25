# Fragment: `runtime-claude-code` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Conventions for promptware whose execution harness is **Claude Code**: skill packaging, subagent definitions, hook wiring, permission scoping, and MCP attachment. Layers runtime-specific form on top of the runtime-neutral agentic baseline.

## When included

- **Project-description-driven composition**: the resolver maps `agent_runtime: claude-code` to this fragment.
- **Explicit `includes`** from the curated umbrella [`tech/agentic-claude-code`](../../agentic-claude-code/).

Includes [`agentic-tool-use`](../agentic-tool-use/) transitively — do not compose both explicitly.

## What it asserts

- **Skill packaging**: `SKILL.md` + YAML frontmatter; `description` is a routing surface and is written as one.
- **Body discipline**: terse, imperative, one-line admonitions where wording repeats across the catalog.
- **Tool declaration**: explicit per skill / per agent; omission is a broad grant, not a neutral default.
- **Determinism placement**: behavior that must always fire is a hook in `settings.json`, never a prompt instruction.
- **Subagent rationale**: dispatch for isolation or parallelism, not to avoid owning sequencing.
- **Credentials**: external capability via MCP with declared scopes; no secrets in skill bodies.

## What it does NOT assert

- **Model choice.** A project decision; the fragment is model-agnostic within the runtime.
- **Repository layout beyond `.claude/`.** Where the target's own source lives is unrelated.
- **Multi-agent topology, retrieval, or eval runner.** Orthogonal aspects with their own fragments.
- **That SpecOrigin's own conventions apply to the target.** The framework is a *fixture* for promptware work, never an assumption about the target (ADR-012 §Design-constraint 6).

## Maintenance

- The Agent Skills frontmatter contract and the `.claude/` surface list evolve with the harness — review on each Claude Code minor release; `dev.emit-harness-config.surfaces` is the field most likely to drift.
- If a second Anthropic-runtime flavor appears (headless CI, remote agents) with materially different packaging, split rather than widen this fragment.
