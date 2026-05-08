# Requirements Extraction Summary

**Run:** 20260508-101949-demo-re-pipeline
**Generated:** 2026-05-08T10:19:49Z
**Sources:** stakeholder-brief.md · interview-snippets.md · privacy-note.md

## Counts

| Kind | Count |
|---|---|
| Functional | 17 |
| Non-functional | 5 |
| Constraint | 11 |
| **Total** | **33** |

| Priority | Count |
|---|---|
| must | 30 |
| should | 3 |
| could | 0 |
| wont | 0 |

## Coverage

All required areas covered: inventory receipts (RE-0001–RE-0002), ship events (RE-0003), write-offs (RE-0004), stock display (RE-0005), below-threshold dashboard (RE-0006), receive correction rules (RE-0007–RE-0009), supplier add/deactivate (RE-0010–RE-0013), supplier assignment cardinality and history (RE-0014–RE-0015), weekly finance report (RE-0016–RE-0020), on-demand CSV export (RE-0021), SSO/auth (RE-0022, RE-0025), RBAC (RE-0023–RE-0024), audit log (RE-0026–RE-0027), GDPR right-to-erasure (RE-0028–RE-0029), data residency (RE-0030), performance and concurrency (RE-0031–RE-0033).

## Atomicity Splits Applied

- Ship (RE-0003) and write-off (RE-0004) separated from a single source sentence.
- 24-hour correction rule split: self-service window (RE-0007) and finance-approval gate (RE-0008).
- Supplier assignment: cardinality constraint (RE-0014) and history retention (RE-0015).
- GDPR right-to-erasure: deletion capability (RE-0028) and audit-log retention of the event (RE-0029).

## Defaults and Open Items

- **RE-0006**: reorder-threshold configuration mechanism not yet specified; flagged in notes.
- **RE-0019**: bookkeeper CSV template column definition is an external dependency (to be provided separately).
- **RE-0021**: specific role(s) authorised to trigger on-demand exports should be confirmed in requirements review.

> **Note:** The source material warrants 33 atomic requirements, exceeding the indicative ~15 ±2 target. Complete coverage of all specified areas takes precedence over the target count.
