# Validation Summary

**Run:** 20260508-101949-demo-re-pipeline
**Validated:** 2026-05-08T10:24:00Z
**Input:** 33 requirements (RE-0001–RE-0033)
**Rule set version:** 1.0.0

## Counts

| Severity | Count |
|---|---|
| error | 0 |
| warning | 2 |
| info | 3 |
| **Total defects** | **5** |

## Top violations

1. **R-PRIORITY** (warning, D-0003) — 91% of requirements are `must`; no `could` or `wont` present. Prioritization signal is weak.
2. **R-ATOMIC** (warning, D-0001) — RE-0009 has two independent clauses; split recommended.
3. **R-TESTABLE** (info, D-0002, D-0005) — RE-0006 underspecifies the visual treatment for below-threshold display; RE-0025 ambiguous on browser storage scope.

## Result

**No errors.** All block-severity rules pass. Two warnings and three info items require attention in review or clarification pass.
See [defects.json](defects.json) for full detail.
