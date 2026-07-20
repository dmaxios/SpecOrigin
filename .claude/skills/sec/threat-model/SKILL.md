---
name: sec-threat-model
description: STRIDE-based threat model over the component graph and data flows.
metadata:
  canonical_name: sec/threat-model
  produces:
  - sec/threat-model/threat-model.json
  kind: capability
  exec: llm
  standalone: true
---
# `sec/threat-model`

## When to Use

Use this skill to enumerate threats against a designed system. Typical positions:

- As part of a standalone `sec/`-primary review: `sec/plan` invokes it after components and contracts exist.
- Recommended via consultation from `arch/plan` when trust boundaries, auth/authz, or sensitive data flows are in scope.

Do **not** use this skill on a requirements set without an architecture — there is nothing to threat-model. For requirements-stage privacy/regulatory analysis, use `sec/compliance-check`.

## Prerequisites

- `parameters.component_set_path` — `ComponentSet`.
- `parameters.interfaces_path` — `InterfaceContracts`.
- `parameters.data_model_path` — `DataModel` (entities + flow + sensitivity tags when present).
- `parameters.run_id` — active run id.
- `parameters.scope[]` (optional) — component or interface ids to scope the threat model. Default: full system.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary baselines: STRIDE methodology (Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege) + **OWASP Top 10** (current edition; vulnerability-class anchor). STRIDE drives systematic per-element threat enumeration; OWASP Top 10 cross-checks coverage against the canonical web-application vulnerability classes. Threat entries cite OWASP Top 10 item IDs (e.g. `A03:2021 — Injection`) where applicable to make the audit trail machine-checkable against the canonical catalog. Full catalog + supplementary references (PASTA, LINDDUN for privacy threats, DREAD scoring, MITRE ATT&CK, NIST SP 800-30): `docs/methodology/sec-scope.md`.

Procedure:

1. **Identify trust boundaries.** Boundaries are crossed when:
   - An interface is `boundary: external` (component ↔ third party).
   - Auth changes between caller and callee (anonymous → authenticated, role A → role B).
   - Data crosses from trusted-store to logged/transmitted form.
2. **For each component**, enumerate STRIDE category-by-category:
   - **Spoofing** — can an attacker impersonate this component? (Inter-service auth, mTLS, signed messages.)
   - **Tampering** — can data in flight or at rest be modified? (TLS, integrity checks, write-protected stores.)
   - **Repudiation** — can an actor deny having performed an operation? (Audit log coverage, signed commits, non-repudiable receipts.)
   - **Information disclosure** — what data does this component handle, and what disclosure risks exist? (Encryption, log redaction, access control.)
   - **Denial of service** — what failure modes could degrade availability? (Rate limiting, quota, failover.)
   - **Elevation of privilege** — can a low-privilege actor escalate? (Authz boundaries, input validation, admin-API hardening.)
3. **For each cross-trust-boundary flow**, repeat STRIDE on the *data in transit*. Flows are first-class threat surfaces; many threats live on the wire, not in components.
4. **For each threat:**
   - `id` — `THR-<NNNN>`.
   - `category` — STRIDE letter.
   - `subject` — what's threatened: `component:<id>` or `flow:<edge-id>` or `entity:<id>`.
   - `description` — what the threat is in concrete terms (not generic STRIDE prose).
   - `likelihood` — `low | medium | high`. Calibrate against attack-surface evidence (public-facing? authenticated? sensitive?).
   - `impact` — `low | medium | high`. Calibrate against data classification, downstream effects.
   - `risk` — derived: `low/low → low`, `high/high → critical`, etc.
   - `existing_mitigations[]` — controls already in the architecture (auth on contract, idempotency, encryption fitness function).
   - `recommended_mitigations[]` — gaps and how to close them (often → fitness function or interface change).
   - `references[]` — STRIDE category mnemonic, OWASP Top 10 / ASVS section, CVE patterns when concrete.
5. **Risk aggregation.** Tally threats by category and risk level; surface the top-N risks for governance review.
6. **Discipline:** the skill emits *threats*, not solutions. Mitigations are recommendations the architecture/dev teams own; the threat list is the audit trail.

**Dispatch mode hint:** *heavy* — STRIDE per element compounds quickly. Single-shot subagent for typical 5–15-component systems; parallel replicas (one per component) when systems exceed ~10 components.

## Outputs

| Output            | Path                                                                |
| ----------------- | ------------------------------------------------------------------- |
| Threat model      | `<run-dir>/sec/threat-model/threat-model.json`             |
| Risk summary      | `<run-dir>/sec/threat-model/summary.md`                    |

`threat-model.json` shape:

```json
{
  "run_id": "...", "generated_at": "ISO-8601",
  "scope": "...",
  "threats": [{
    "id": "THR-0001", "category": "T", "subject": "flow:IFC-0042",
    "description": "...", "likelihood": "medium", "impact": "high", "risk": "high",
    "existing_mitigations": [], "recommended_mitigations": [], "references": ["STRIDE-T", "OWASP-A02"]
  }],
  "tally": { "by_category": {}, "by_risk": {} }
}
```

## Error Handling

- **Inputs missing** — fail; threat models without architecture are speculative.
- **Scope references unknown component or interface** — fail with `{ error: "unknown_scope_target" }`.
- **Empty trust boundaries** — emit threat model with category-by-category coverage at the component level only; surface a `notes: "no trust boundaries detected — system may be a single trust zone or trust modeling is incomplete"` rather than fail. Single-trust-zone systems are valid (rare).

## Definition of Done

1. Every component in scope has been evaluated against every STRIDE category (no silent skips).
2. Every cross-trust-boundary flow has been evaluated against every STRIDE category.
3. Every threat has likelihood + impact + risk populated.
4. `threat-model.json` validates against the (Phase 2+) `ThreatModel` schema.
5. `summary.md` is ≤ 200 words and lists the top 5 risks plus tally tables.

## Standalone

Invoked without a plan: elicit the system description interactively (components, trust boundaries, data flows — a pasted architecture sketch suffices), default the output root sensibly, and emit the threat model directly. Gate policy does not apply outside the envelope; findings are advisory.
