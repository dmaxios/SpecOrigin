# Fragment: `runtime-mcp` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Conventions for promptware delivered as a **Model Context Protocol server** — the capability is consumed by whichever host agent connects, so the contract is the server's tool / prompt / resource surface rather than a skill catalog.

## When included

- **Project-description-driven composition**: the resolver maps `agent_runtime: mcp` to this fragment.
- **Explicit `includes`** from a curated umbrella pinning an MCP-delivered stack.

Includes [`agentic-tool-use`](../agentic-tool-use/) transitively.

## What it asserts

- **Schema-first tools**: complete JSON Schema per tool; permissive schemas are not contracts.
- **The three-way split**: deterministic operations → tools; model-interpreted guidance → prompts; addressable content → resources. Same deterministic-vs-semantic line ADR-009 draws with `exec`.
- **Authorization at the boundary**: the calling agent is untrusted; mutating tools validate authority themselves.
- **Descriptions are attack surface**: authored, reviewed, version-controlled; never assembled from untrusted input.
- **Graceful capability degradation**: a missing client capability costs a feature, never correctness.
- **Result provenance**: what was queried, from where, when — the precondition for groundedness evaluation.

## What it does NOT assert

- **Transport choice** (stdio vs HTTP) — a deployment decision; both are in scope.
- **Implementation language** — orthogonal; compose a language fragment via `backend_language` + `backend_framework`.
- **Which host agent consumes the server.** By design unknown at authoring time.
- **Auth provider.** Compose the `iam` aspect for that.

## Maintenance

- The MCP specification is young and revises frequently; re-read the spec's capability list on each minor revision and check `P-RTMCP-005` still describes the negotiation model.
- If server-side sampling or elicitation become load-bearing for target projects, they warrant principles here rather than in `agentic-tool-use` — they are protocol-specific, not universal.
