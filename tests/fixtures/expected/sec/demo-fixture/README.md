# SimpleStock demo-fixture — sec/ ground truth

Hand-authored ground truth for the security stage of the SimpleStock demo-fixture. Consumes the [arch/ ground truth](../../arch/demo-fixture/) and represents what a `sec/` review (whether standalone or consultation-driven) should produce.

## Layout

Files are organized in per-skill subdirectories matching SKILL.md output paths and the meta runtime's run output (e.g. `.specorigin/state/runs/<run-id>/sec/<skill>/<file>.json`). Note that `sec/policy-check` produces `violations.json` (not `policy-violations.json` — that was a legacy mismatch, now corrected).

## Files

| File                                          | Produced by               | Role                                                                |
| --------------------------------------------- | ------------------------- | ------------------------------------------------------------------- |
| `threat-model/threat-model.json`              | `sec/threat-model`        | STRIDE over 5 components + 4 trust boundaries; 8 threats; 2 high-risk on supplier contacts |
| `compliance-check/compliance.json`            | `sec/compliance-check`    | GDPR-only; 6 controls evaluated; 2 addressed, 2 partial, 2 N/A        |
| `policy-check/violations.json`                | `sec/policy-check`        | 0 block, 2 warn (least-privilege on audit log; secret-scan config absent) |

## Tolerance for SpecOrigin runs

- **`threat-model.json`** — every STRIDE category (S, T, R, I, D, E) appears in at least one threat (block on missing). Threat count 6–12 (under: incomplete; over: defensive enumeration).
- **`compliance.json`** — `tally.gap == 0` (block on > 0). `partial` results allowed but the gap should be remediable from the artifacts under review.
- **`policy-violations.json`** — `tally.block == 0` (block on > 0). Warnings are allowed and expected.

The threat model's specific *contents* (which threats fire on which subjects) varies with the architecture. Ground truth lists the threats *expected from the SimpleStock design*; a run against a different fixture or a refactored architecture would produce a different list.

## What's deliberately *not* in this fixture

- **`secret-scan` / `sast-wrapper` / `sca-wrapper` outputs.** Those skills wrap external tooling (gitleaks, Semgrep, Trivy) against a source tree. The demo-fixture has no source code — only requirements + architecture artifacts. A run that *had* a SimpleStock implementation in a sibling directory could chain those tool wrappers; the ground truth doesn't pre-empt that.

## Cross-scope expectations

The `sec/planner` consultation pattern (per ADR-001 §Cross-Planner-Consultation) means in a normal pipeline run, `re/planner` and `arch/planner` consult `sec/planner` on declared triggers (GDPR mention, auth scope, external integrations). The expected consultation events for SimpleStock:

- `re/planner` → `sec/planner` — fired by GDPR mention in `privacy-note.md`. Expected verdict: `warning` (in Phase 1; may upgrade to `proceed` with concrete `sec/*` action recommendations once the consulted planner sees the arch artifacts in Phase 3 cross-scope runs).
- `arch/planner` → `sec/planner` — fired by external integration (M365), data-residency constraint, RBAC design. Expected verdict: `proceed` with recommended actions: `sec/threat-model`, `sec/policy-check` on the M365 integration, `sec/compliance-check` against GDPR.

A Phase 3 E2E run records both consultations in `metadata.consulted_planners`. A run that doesn't fire the consultations is missing a trigger evaluation.
