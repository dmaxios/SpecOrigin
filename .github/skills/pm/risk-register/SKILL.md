---
name: pm-risk-register
description: Identify project risks (technical, schedule, security, compliance, organizational); assign mitigation strategies.
metadata:
  canonical_name: pm/risk-register
  produces:
  - pm/risk-register/register.json
  promotes_to: risks
  kind: capability
  exec: llm
---
# `pm/risk-register`

## When to Use

Use this skill at project bootstrap and at major checkpoints to author/refresh the `RiskRegister`. Risks change as the project evolves; the register is a living artifact.

Do **not** use this skill for issue tracking (issues are realized risks; track them operationally) or for individual mitigation execution (operational PM activity).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.charter_path` — `ProjectCharter` (assumptions and constraints become risks if invalidated).
- `parameters.threat_model_path` (optional) — `sec/threat-model`. Security threats with `risk: high | medium` become PM-visible risks.
- `parameters.fitness_specs_path` (optional) — `FitnessSpecs`. Aggressive fitness functions are risk drivers.
- `parameters.compliance_path` (optional) — `sec/compliance`. Regulatory gaps are risks.
- `parameters.integrations_path` (optional) — `IntegrationDesigns`. Vendor lock-in and external-dependency outages are risks.
- `parameters.risk_appetite` (optional) — `low | medium | high`. Default `medium`. Influences mitigation strategy selection.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: IPMA ICB 4.0 §4.11 (Risk and opportunity). Full catalog + supplementary references (PMBOK risk-management chapter; ISO 31000; the four mitigation strategies — avoid/transfer/mitigate/accept): `docs/methodology/pm-scope.md`.

Procedure:

1. **Risk identification across categories:**
   - **Technical** — architecture-driven (untested patterns, performance unknowns, integration fragility).
   - **Schedule** — critical-path dependencies, vendor delivery, scope creep.
   - **Security** — pulled from `sec/threat-model` high/medium risks.
   - **Compliance** — pulled from `sec/compliance` partial / gap controls.
   - **Organizational** — staffing, key-person dependency, stakeholder change.
   - **External** — market shifts, regulatory change, vendor business risk.
2. **For each risk:**
   - `id` — `RISK-<NNNN>`.
   - `category` — one of the above.
   - `description` — one paragraph; what could go wrong + why.
   - `likelihood` — `very-low | low | medium | high | very-high` (5-level).
   - `impact` — `very-low | low | medium | high | very-high`.
   - `priority` — derived: `likelihood × impact` mapped to `low | medium | high | critical`.
   - `mitigation_strategy` — one of:
     - `avoid` — change scope or approach to eliminate the risk.
     - `transfer` — shift to another party (insurance, vendor SLA, contract clauses).
     - `mitigate` — reduce likelihood or impact via specific actions.
     - `accept` — acknowledge and proceed; record acceptance rationale.
   - `mitigation_actions[]` — concrete actions per mitigation strategy.
   - `owner` — `STK-<NNNN>` from `pm/stakeholder-map`. Every risk must have one owner.
   - `trigger_signals[]` — observable indicators that the risk is materializing (informs `pm/status-report`).
   - `affected_surface[]` — artifact-path globs and/or lifecycle phase names (`re | arch | dev | qa | deployment`) this risk threatens. **Required for `high`/`critical` risks.** This is the field that turns the register from an inert document into a flow-governance input (ADR-008 §1b): `pm/gate-policy` maps it to a `risk_threshold_rules[].applies_to` so an open risk tightens the gate on exactly the artifacts/phases it endangers. A `high`/`critical` risk with no affected surface cannot govern a gate — flag it (see Error Handling).
   - `gate_effect` (optional) — recommended gate-tightening while the risk is open: `raise-hitl | require-approval | escalate-arbiter`. When unset, `pm/gate-policy` derives a default from `priority` (`critical` → `require-approval`, `high` → `raise-hitl`).
3. **Risk-appetite check.** Ensure mitigation strategies are consistent with declared risk appetite:
   - `low` appetite → no `accept` on `high` / `critical` risks; flagged for review.
   - `medium` appetite → `accept` allowed on `medium` risks with rationale.
   - `high` appetite → broader latitude on acceptance.

**Dispatch mode hint:** *heavy* on multi-source risk identification (threat-model + compliance + integrations + organizational synthesis).

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Risk register    | `<run-dir>/pm/risk-register/register.json`               |
| Summary          | `<run-dir>/pm/risk-register/summary.md`                  |

`register.json` shape: `{ run_id, generated_at, risk_appetite, risks: [Risk...] }`. Each `Risk` carries `{ id, category, description, likelihood, impact, priority, mitigation_strategy, mitigation_actions, owner, trigger_signals, affected_surface, gate_effect? }` — `affected_surface` + `gate_effect` are the gate-coupling fields consumed by `pm/gate-policy`.

The JSON is canonical. The 5×5 heatmap visualization is produced by the bridge skill [`pm/render-risk-heatmap`](../../../../specorigin/skills/pm/render-risk-heatmap/SKILL.md) downstream — this spec skill emits only the structured artifact.

## Error Handling

- **Charter missing** — fail.
- **Risk without owner** — fail.
- **Critical-priority risk with strategy `accept` on low appetite** — fail with the risk + rationale required for amendment.
- **`high`/`critical` risk without `affected_surface`** — emit but flag in `summary.md`: the risk cannot tighten any gate until it declares the surface it threatens. `pm/governance-check` re-surfaces this as `GP-RISK-GATE-COVERAGE` (warn).
- **Multiple risks with identical descriptions** — emit but flag for consolidation.

## Definition of Done

1. Every category has at least one risk identified (or an explicit "no risks identified" rationale).
2. Every risk has likelihood + impact + priority + strategy + actions + owner.
3. Every `high`/`critical` risk declares an `affected_surface` (or is flagged in `summary.md` as gate-uncoupled).
4. Risk-appetite consistency check has run.
5. `summary.md` is ≤ 200 words; top 5 risks + appetite + category counts.
