---
name: sec-clarification-handler
description: Resolve outstanding security clarifications; update affected artifacts (threat model, access-control model, findings sets, privacy analysis). Risk acceptance is recorded with an accountable owner, never applied silently.
metadata:
  canonical_name: sec/clarification-handler
  produces:
  - sec/clarification-handler/changelog.json
  kind: capability
  exec: llm
---
# `sec/clarification-handler`

## When to Use

Use this skill when:

- An earlier `sec/*` skill emitted `clarifications_needed[]` or findings requiring an operator decision — a `confirm-not-secret` on a scanner hit, a CVE accept/waive, a SAST false-positive triage, a disputed threat severity, an unstated lawful basis.
- The user has provided answers via the orchestrator's PLAN & APPROVE flow, or at a verify checkpoint.
- The plan requires downstream `sec/*` skills to re-run against the updated artifacts.

This skill applies the operator's answers; it does **not** re-run `sec/policy-check`, re-scan, or re-derive the threat model. Those are separate actions in the planner's revised plan.

## Prerequisites

- `parameters.clarifications` — array of `{ source_skill, clarification_id, action, payload }` entries:
  - `source_skill` — which skill emitted it (e.g. `sec/secret-scan`, `sec/threat-model`).
  - `clarification_id` — the id from the source skill's clarification or finding list.
  - `action` — one of `accept_proposal | manual_value | defer | dismiss`.
  - `payload` — for `manual_value`, the value to set; for `dismiss`, a **required** `{ rationale, accepted_by }` pair (see *Risk acceptance* below); for others, optional rationale.
- `parameters.run_id` — active run id.
- `parameters.affected_artifacts` — paths to artifacts that will be updated. The skill refuses to operate on artifacts outside this list.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: NIST SP 800-30 §3 (risk response and residual-risk documentation) and ISO/IEC 27005 §8.6 (risk treatment and acceptance). Full catalog: `docs/methodology/sec-scope.md`. Execution is **script-first** for applying edits; LLM judgment is reserved for `manual_value` payloads that must be reconciled with the artifact's structure — and it never infers a severity, a lawful basis, or an acceptance decision the operator did not state.

Procedure:

1. **Load** all artifacts referenced in `affected_artifacts`. Validate each against its schema.
2. **Index** clarifications by `clarification_id`; reject duplicates and unknown ids.
3. **For each clarification, in operator-provided order:**
   - Locate the source artifact and the field implicated by the clarification.
   - Apply the chosen action:
     - `accept_proposal` → apply the source skill's proposed value verbatim (a proposed mitigation, a normalized severity, a suggested control mapping).
     - `manual_value` → apply the operator's value to the implicated field. Validate type, units, and enum membership before writing; reject silently-invalid values.
     - `defer` → no mutation; record in changelog with rationale. The finding **remains open** and downstream skills must continue treating it as unresolved.
     - `dismiss` → record an explicit risk acceptance (see below). The finding is **not deleted**.
4. **Cascade implications.** When a resolution changes a value other artifacts reference (a threat's residual severity cited by `access-control.json`, a waived CVE referenced in a policy report), update those references too. Cascading mutations are recorded with their parent clarification id.
5. **Reject incompatible payloads:**
   - Severity given as an adjective, not a rated value → reject.
   - `manual_value` setting a severity *below* the source scanner's rating without an accompanying `dismiss` risk acceptance → reject. Downgrading is an acceptance decision, not an edit.
   - Lawful basis outside the enum declared by the effective industry profile → reject.
   - A mitigation naming a control that no artifact in `affected_artifacts` defines → reject.
6. **Emit the updated artifact set** + changelog. The skill does **not** re-run policy checks, scanners, or governance — those are explicit actions in the planner's revised plan.

**Dispatch mode hint:** *light* in the typical case (a handful of triage decisions). *heavy* when a batch cascades across threat model, access-control model, and findings sets together. Inline dispatch is the default.

### Risk acceptance — the security-specific invariant

`dismiss` in this scope means **accepting a risk**, not closing a ticket. Three rules make that non-silent, and they are the reason this handler is scope-local rather than delegated to a peer scope's:

1. **A dismissed finding is retained, not removed.** Its status becomes `accepted_risk` with `accepted_by`, `accepted_at`, and `rationale`. A reader of the artifact still sees the finding.
2. **`accepted_by` is required and must be a named accountable party.** A `dismiss` without it fails — this handler never records an anonymous acceptance.
3. **Dismissing a `block`-severity finding does not clear the gate.** The severity is preserved; `sec/policy-check` on its next run still counts it. Clearing a block is a governance-envelope decision (ADR-008 `acceptance_gates[]`), not a clarification.

Rule 3 is the load-bearing one. Without it this skill would be exactly the governance-bypass surface the 2026-05-13 security assessment §4 warned about: a path to turn a blocking finding into a passing run by answering a question.

## Outputs

| Output            | Path                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------- |
| Updated artifacts | `<run-dir>/sec/clarification-handler/<artifact-name>.json` (one per affected artifact)      |
| Changelog         | `<run-dir>/sec/clarification-handler/changelog.json`                                        |
| Summary           | `<run-dir>/sec/clarification-handler/summary.md`                                            |

`changelog.json` shape:

```json
{
  "run_id": "...", "applied_at": "ISO-8601",
  "entries": [
    { "clarification_id": "C-sec-0001", "source_skill": "sec/secret-scan",
      "action": "dismiss", "field": "findings[SEC-0004].status",
      "before": "open", "after": "accepted_risk",
      "severity_retained": "warn",
      "acceptance": { "accepted_by": "...", "accepted_at": "ISO-8601", "rationale": "..." },
      "cascades": [{ "artifact": "policy-report.json", "field": "findings[SEC-0004].status" }] }
  ]
}
```

## Error Handling

- **Unknown clarification id** — fail with `{ error: "unknown_clarification_id", id }`. Do not silently skip.
- **`dismiss` without `accepted_by`** — fail with `{ error: "acceptance_owner_required", clarification_id }`.
- **Severity downgrade without acceptance** — fail with `{ error: "downgrade_requires_acceptance", clarification_id, from, to }`.
- **Manual value fails type / unit / enum validation** — fail with `{ error: "value_invalid", clarification_id, reason }`.
- **Cascade target artifact not in `affected_artifacts`** — fail with `{ error: "cascade_target_not_authorized", path }`. Authorize all touched artifacts up front.
- **No clarifications provided** — succeed as a no-op: emit unchanged artifacts, empty changelog, summary noting the no-op.

## Definition of Done

1. Every clarification has been applied or recorded with an explicit action.
2. Every `dismiss` carries a named `accepted_by`, a timestamp, and a rationale; the finding is retained with its original severity.
3. No `block`-severity finding's severity was altered by this skill.
4. Every cascading mutation has a changelog entry naming its parent clarification id.
5. Every updated artifact validates against its schema.
6. `summary.md` is ≤ 200 words and lists clarification counts by action, the artifacts touched, and every accepted risk with its owner.
