# Quality Score Summary

**Run:** 20260508-101949-demo-re-pipeline
**Scored:** 2026-05-08T10:25:30Z
**Rubric:** v1.0.0 | **Overall score: 0.883** | Confidence: 0.92

## Dimension breakdown

| Dimension | Score | Weight | Method |
|---|---|---|---|
| coverage | 0.85 | 0.20 | llm |
| clarity | 1.00 | 0.20 | deterministic |
| atomicity | 0.94 | 0.15 | deterministic |
| traceability | 1.00 | 0.15 | deterministic |
| testability | 0.86 | 0.20 | llm |
| priority | 0.50 | 0.10 | deterministic |

## Weakest dimensions

1. **priority (0.50)** — 91% of requirements are `must`; no `could` or `wont` present.
2. **coverage (0.85)** — customer ship-to addresses in reports not captured as a discrete requirement.
3. **testability (0.86)** — RE-0006 visual treatment unspecified; RE-0025 browser storage scope ambiguous.

Overall score 0.883 is within ±0.05 of the ground-truth reference (0.873). Governance floor (≥ 0.70) satisfied.
