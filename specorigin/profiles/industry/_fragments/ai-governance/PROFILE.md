# Fragment: `ai-governance` (industry-fragment)

**Kind:** industry-fragment
**Version:** 1.0.0

## Purpose

The regulatory and management-system obligations that attach to software placing an **AI system** on the market or into service: EU AI Act, NIST AI RMF (incl. the Generative AI Profile), ISO/IEC 42001, ISO/IEC 23894.

Deliberately **not promptware-specific**. An AI feature inside an otherwise conventional application incurs these obligations too, which is why this lives on the industry axis rather than with the agentic tech fragments. Per [ADR-012](../../../../../docs/decisions/ADR-012-promptware-as-tech-profile-domain.md) D5.

## When included

Composed into an industry profile via `includes` — it is orthogonal to sector, so it stacks:

```yaml
# an EU medical AI system needs both
includes:
  - industry/medical-device-iec62304
  - industry/_fragments/ai-governance
```

Fragments are not directly pinnable; pin the industry profile that includes this one.

## What it asserts

- **Risk tier first**: the EU AI Act tier is determined and recorded before design proceeds; an unavailable determination is an open risk, never an assumption.
- **Intended purpose + limitations** documented as requirements artifacts (art-11 / annex-IV; NIST MAP).
- **Designed human oversight** (art-14): which decisions, with what information, with what authority to stop.
- **Declared accuracy and robustness metrics** (art-15) — metrics, not adjectives.
- **Automatic logging** sufficient to reconstruct a decision (art-12), designed in rather than retrofitted.
- **Data provenance and bias assessment** for training / validation / evaluation data (art-10).
- **Transparency to users** where interaction could be mistaken for human, and marking of AI-generated content (art-50).

## What it does NOT assert

- **The risk tier itself.** That is a project-level legal determination; the fragment requires it be *made and recorded*, never makes it.
- **Conformity-assessment route or notified-body selection.** Out of scope for a software framework.
- **Sector obligations.** Compose the sector's own industry profile alongside — this fragment adds to it, never replaces it.
- **That the system is high-risk.** Most AI systems are not; the obligations that survive at every tier (art-50 transparency, documented purpose) are the ones asserted unconditionally.
- **Model-training practice.** These are obligations on the *system*, not a methodology for building models.

## Maintenance

- EU AI Act obligations phase in on a staged timeline; the clause list under `regulatory_context` is the review surface — re-check on each applicability milestone.
- NIST AI RMF profiles are published incrementally; the Generative AI Profile (AI 600-1) is cited today, further profiles compose as additional references rather than new fragments.
- If a project needs GPAI-model-provider obligations (distinct from system-provider obligations), author a separate fragment — the duty-holder differs and conflating them misstates who owes what.
