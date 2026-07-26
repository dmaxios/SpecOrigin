---
name: sec-privacy-analysis
description: PII data-flow mapping and DPIA input — which personal data enters, flows where, persists how long, under which lawful basis; risk-rated processing activities. Grounds the GDPR-class obligations the industry profiles reference.
metadata:
  canonical_name: sec/privacy-analysis
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - re/extract-requirements/requirements.json
  produces:
  - sec/privacy-analysis/privacy-analysis.json
  promotes_to: privacy
---
# `sec/privacy-analysis`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

When requirements or the industry profile signal personal-data processing: map PII categories through the system (entry, flow, storage, retention, egress), classify processing activities with risk ratings, and emit DPIA-ready input. Data structures come from `arch/data-architecture` (greenfield) or `arch/data-model-recovery` (brownfield) via parameter. Threat modeling of the same flows stays `sec/threat-model`; this is the data-protection lens.

## Prerequisites

- `parameters.output_dir`; requirements per declared consume.
- Optional: `parameters.data_model_path` (forward or recovered), `parameters.industry_profile_path` (obligation set).

## Skill Execution

1. Identify PII categories from requirements + data model; per category: entry points, flows, stores, retention, egress/third parties.
2. Processing-activity register: purpose, lawful-basis candidate (flagged for legal confirmation — never asserted as counsel), risk rating with rationale.
3. DPIA trigger assessment per the profile's obligation set; open items for everything requiring human/legal decision.

## Outputs

| Artifact | Path |
|---|---|
| `PrivacyAnalysis` (PII map, activity register, DPIA input, open items) | `<run-dir>/sec/privacy-analysis/privacy-analysis.json` |

## Error Handling

No PII signals found → an explicit negative finding with the search evidence (valuable in itself). Legal conclusions are never asserted — flagged for counsel.

## Definition of Done

Every PII category mapped end-to-end or listed open; every activity risk-rated with rationale; legal-confirmation flags present where required.

## Standalone

Invoked without a plan: elicit the data landscape interactively; emit advisory analysis with the same legal-confirmation discipline.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
