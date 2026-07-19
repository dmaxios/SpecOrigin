---
name: sec-compliance-check
description: Verify named regulatory frameworks (GDPR, HIPAA, PCI-DSS, SOC2, ISO27001) are addressed by the upstream artifacts; emit gap report.
metadata:
  canonical_name: sec/compliance-check
  produces:
  - sec/compliance-check/compliance.json
  - sec/compliance-check/gaps.json
  kind: capability
  exec: llm
---
# `sec/compliance-check`

## When to Use

Use this skill when the user goal or upstream artifacts reference one or more **regulatory frameworks** and the question is "are we addressing them?" Typical positions:

- In a standalone `sec/`-primary compliance review.
- Recommended via consultation when `re/plan` or `arch/plan` detects a regulatory framework name in source documents or requirements.

This skill checks **regulatory** compliance (externally mandated). Internal/organizational policy is `sec/policy-check`. The two are deliberately separate: regulatory texts are fixed; org policy is configurable.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.frameworks[]` — list of framework identifiers from a closed enum: `gdpr | hipaa | pci-dss | soc2 | iso27001`. At least one. Adding a framework requires extending the skill's framework registry under `configs/sec/compliance/<framework>.yaml` (Phase 2+; defaults bundled below).
- `parameters.target_artifact_paths[]` — paths to artifacts to check (typically: requirements, components, contracts, data model).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary references: framework-specific public-domain regulatory texts — GDPR articles; HIPAA Security Rule (45 CFR §164.302–§164.318); PCI-DSS v4.0; SOC2 Trust Services Criteria; ISO/IEC 27001:2022 Annex A. Full catalog: `docs/methodology/sec-scope.md` (sec/ uses an OWASP-centered aggregate-citation approach). The skill maps each framework's controls to *evidence types* it expects to find in upstream artifacts, then checks for evidence presence and adequacy.

Procedure:

1. **Load the framework's expected-evidence map.** Each framework defines what kinds of artifacts/fields satisfy each control. Phase 2 ships default maps for the five frameworks above (below); custom maps can extend via `configs/sec/compliance/<framework>.yaml`.
2. **For each control in each framework:**
   - Identify the evidence required (e.g. GDPR Art. 17 → "right-to-erasure capability" → expect a requirement or interface).
   - Search the target artifacts for matching evidence.
   - Classify result:
     - `addressed` — evidence found, semantically adequate.
     - `partial` — evidence found but incomplete (e.g. erasure exists but audit-log retention of erasure missing).
     - `gap` — no evidence found.
     - `not-applicable` — control doesn't apply (the system doesn't process data subject to the control); requires explicit justification.
3. **For each gap, recommend remediation:**
   - Specific upstream artifact change (add a requirement, add a contract, modify a data model entry).
   - Pointer to the relevant control text.
4. **Frameworks may overlap.** Surface overlapping evidence once per framework but note the cross-framework relevance (e.g. "encryption at rest" satisfies GDPR Art. 32 *and* HIPAA §164.312(a)(2)(iv)).

### Phase 2 default scope per framework

| Framework | Controls covered (v1)                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------- |
| GDPR      | Art. 5 (principles), Art. 6 (lawfulness), Art. 17 (erasure), Art. 32 (security), Art. 33 (notification). |
| HIPAA     | §164.308 (administrative), §164.310 (physical), §164.312 (technical) — coverage at attribute level.    |
| PCI-DSS   | Reqs 3 (cardholder data protection), 4 (transmission), 7 (access), 8 (auth), 10 (logging).             |
| SOC2      | Trust Services Criteria: Security (CC), Availability (A), Confidentiality (C). v1 skips Privacy + Processing Integrity. |
| ISO27001  | Annex A v2022 selected controls: A.5 (org), A.8 (asset mgmt), A.9 (access control), A.10 (crypto).      |

The defaults are intentionally **partial** — they cover the controls most commonly addressed by software-architecture artifacts, not the operational/HR controls that live outside SpecOrigin's scope. Surfacing this partial scope in `summary.md` is required (avoids false confidence).

**Dispatch mode hint:** *heavy* — multi-artifact + multi-framework + LLM-judgment for evidence adequacy.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Compliance report  | `<run-dir>/sec/compliance-check/compliance.json`         |
| Gap list           | `<run-dir>/sec/compliance-check/gaps.json`               |
| Summary            | `<run-dir>/sec/compliance-check/summary.md`              |

`compliance.json` shape:

```json
{
  "run_id": "...", "checked_at": "ISO-8601",
  "frameworks": ["gdpr"],
  "controls": [{
    "framework": "gdpr", "control_id": "art-17", "control_title": "Right to erasure",
    "result": "addressed", "evidence": [{ "artifact": "requirements.json", "ref": "RE-0015" }],
    "notes": "Audit-log retention of the erasure event also addressed by RE-0012."
  }],
  "tally": { "addressed": 0, "partial": 0, "gap": 0, "not_applicable": 0 }
}
```

`gaps.json` is the filtered subset of controls with result `gap` or `partial`, plus the recommended remediation per gap.

## Error Handling

- **Unknown framework** — fail with `{ error: "unknown_framework", id, valid: [...] }`.
- **Custom framework config invalid** — fail.
- **All controls `not_applicable`** — emit but flag in `summary.md` as suspicious; "everything is N/A" usually means scope was misjudged.

## Definition of Done

1. Every control in every active framework has been evaluated.
2. Every `gap` and `partial` has a recommended remediation.
3. `not_applicable` controls have explicit justification.
4. `compliance.json` and `gaps.json` validate against their (Phase 2+) schemas.
5. `summary.md` is ≤ 200 words and lists per-framework `addressed/partial/gap/N/A` tallies plus the top 5 gaps.
