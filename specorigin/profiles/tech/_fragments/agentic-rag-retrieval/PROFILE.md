# Fragment: `agentic-rag-retrieval` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Conventions for promptware that assembles part of its context from a **retrieval index** — vector, hybrid, or otherwise. Single-concern: retrieval discipline, grounding obligations, and the security posture that follows from an index being a write surface.

## When included

- **Project-description-driven composition**: the resolver maps `retrieval: vector` and `retrieval: hybrid` to this fragment. Both values compose the same discipline; the difference between them is an implementation choice recorded by `arch/data-architecture`, not a different set of obligations.
- **Explicit `includes`** from a curated umbrella whose vetted combination is retrieval-backed.

`retrieval: none` resolves to no fragment.

## What it asserts

- **Citation**: every claim from retrieved content links to its supporting unit; uncited means ungrounded.
- **Untrusted retrieval**: retrieved content is delimited on entry and never interpreted as instruction.
- **Recorded design choices**: chunking, embedding model, similarity metric — with rationale, not tutorial defaults.
- **Freshness**: declared staleness target and invalidation trigger.
- **Split evaluation**: retrieval recall and answer quality measured separately.
- **Budgeted retrieval**: retrieved context obeys the context budget; corpus-driven growth is a defect.

## What it does NOT assert

- **Which vector store or embedding model.** Compose the `database` aspect and record the choice in `arch/data-architecture`.
- **Chunk size or `k`.** Project-specific tuning parameters, deliberately not profile constants.
- **That retrieval is needed at all.** Many agentic systems are better served by a well-designed static context; that judgment belongs to `arch/context-architecture`.
- **Re-ranking or query-rewriting strategy.** Implementation-level; the fragment governs the obligations, not the pipeline shape.

## Maintenance

- `qa.eval-design.retrieval_metrics` is a floor, not a catalog — extend only when a project demonstrates a metric the three do not cover.
- Review `sec.agentic-threat-model.additional_frames` against the OWASP LLM list on each revision; embedding-layer attacks are the fastest-moving part of that catalog.
