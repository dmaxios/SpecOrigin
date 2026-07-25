# SimpleStock demo-fixture — sources

A SpecOrigin-authored representative SDLC slice for Phase 1 measurement.

**Scenario.** A small B2B inventory tool ("SimpleStock") for an SMB that today manages inventory in a shared spreadsheet. Three sources of varying formality and one cross-cutting privacy note.

## Files

| File                         | Role in the fixture                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `stakeholder-brief.md`       | Informal write-up by the operations lead. Contains intentional ambiguity (`user-friendly`, `fast enough`) to exercise `re/validate-requirements` `R-CLARITY` and a compound requirement to exercise `R-ATOMIC`. |
| `interview-snippets.md`      | Quotes from operations and finance staff. Surfaces priorities, edge cases, and one self-correction note. |
| `privacy-note.md`            | IT Security note that names GDPR explicitly — fires the `re/planner → sec/planner` consultation trigger. |

## Why this fixture, this size

- **Small enough to run quickly.** ~2,000 source words; ≤ 15 expected requirements; ≤ 4 expected BUCs.
- **Large enough to exercise every `re/*` skill.** Extraction (3 sources of mixed formality), validation (deliberate clarity / atomicity defects), BUCs (multi-actor scenarios), quality scoring (mixed deterministic + judgment input), governance (clear pass with warnings), clarification (the brief contains genuinely ambiguous priorities the user will need to resolve).
- **Triggers cross-planner consultation once.** GDPR mention → `sec/planner` consultation; one trigger fires, one verdict integrates into the action list. Phase 1 has no `sec/*` skills authored yet, so the consultation produces a `warning` verdict; Phase 2 will graduate this to `proceed` with concrete `sec/*` action recommendations.
- **No proprietary references.** Authored fresh per ADR-001 §Clean-Room-Scope. The company name "Halberd Trading Co." and people names are invented for this fixture.

## Expected outputs

Ground-truth artifacts under [`tests/fixtures/expected/re/demo-fixture/`](../../../../../tests/fixtures/expected/re/demo-fixture/) — used as the reference for the Phase 1 dual-runtime equivalence check and the token-savings measurement against the baseline state-machine implementation. Ground truth lives outside the data container deliberately so an agent operating against these sources doesn't read the expected outputs as input — see the contamination note in [`docs/design/MEASUREMENT.md`](../../../../design/MEASUREMENT.md).
