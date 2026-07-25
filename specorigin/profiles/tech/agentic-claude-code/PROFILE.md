# Profile: `agentic-claude-code` (tech)

**Kind:** tech (curated umbrella)
**Version:** 1.0.0

## Purpose

The vetted, named promptware combination: **Claude Code** as execution harness, **multi-agent** topology, **promptfoo** as eval runner. Pin it with `profiles.tech: agentic-claude-code` when a project matches this stack and you want a reviewed baseline rather than an assembled one.

## Composition

| Fragment | Concern |
| --- | --- |
| [`runtime-claude-code`](../_fragments/runtime-claude-code/) | Skill packaging, hooks, permissions, MCP attachment (transitively includes [`agentic-tool-use`](../_fragments/agentic-tool-use/)) |
| [`agentic-multi-agent`](../_fragments/agentic-multi-agent/) | Static composition, bounded delegation, isolation, monotonic authority |
| [`eval-harness-promptfoo`](../_fragments/eval-harness-promptfoo/) | Suite layout, assertion vocabulary, thresholds, adversarial slice |

## When to pin this vs. compose

Per [ADR-004](../../../../docs/decisions/ADR-004-profiles.md) §Authoring-guidance, curated umbrellas are reserved for vetted, named combinations. For any other agentic stack — single-agent, MCP-delivered, a different eval runner, retrieval-backed — use the project-description block instead:

```yaml
project_description:
  agent_runtime: mcp        # claude-code | mcp | generic | none
  agent_composition: single # single | multi | none
  retrieval: vector         # vector | hybrid | none
  eval_runner: promptfoo    # promptfoo | inspect | none
```

Do not author a second umbrella per stack variation — that is what the aspects exist for.

## What it adds beyond its fragments

Two principles that only make sense once the three concerns are combined:

- **Canonical source authority** — the prompt source is the artifact; emitted runtime forms are generated and never hand-edited. This is ADR-001's runtime-neutrality move applied to the *target* rather than to SpecOrigin.
- **Specify before authoring** — context budget, agent placement, and eval design precede the prompt. Prompt-first authoring produces artifacts nothing can verify.

## What it does NOT assert

- **Retrieval.** Deliberately absent; add `retrieval: vector|hybrid` to the project description if the target is retrieval-backed.
- **Model choice**, repository layout, or CI provider.
- **That evals gate the release.** Advisory until the statistical-gate ADR lands (ADR-012 D8).

## Maintenance

- This umbrella is a *combination*, not a place for new content — anything worth asserting belongs in one of the three fragments unless it is genuinely emergent from the combination (the two principles above are the test case).
- Re-check the fragment list when `agent_composition` or `eval_runner` gains a value that would make this combination ambiguous.
