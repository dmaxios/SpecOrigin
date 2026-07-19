---
name: pm-governance-check
description: Final gate for the pm/ scope. Charter completeness, RACI sanity, risk coverage, schedule viability, configured policy gates from configs/pm/.
metadata:
  canonical_name: pm/governance-check
  produces:
  - pm/governance-check/governance-report.json
  kind: capability
  exec: llm
---
# `pm/governance-check`

## When to Use

Use this skill as the **final action** of a `pm/` plan, before PM artifacts are promoted from `<run-dir>/pm/` to `<artifacts-dir>/pm/`. Produces pass/fail verdict and a project-management governance report.

This is a **gate**, not a fix-it pass. If governance fails, the planner re-invokes earlier `pm/*` skills or surfaces clarifications.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.charter_path` — from `pm/charter`.
- `parameters.stakeholder_map_path` — from `pm/stakeholder-map`.
- `parameters.risk_register_path` — from `pm/risk-register`.
- `parameters.schedule_path` — from `pm/schedule`.
- `parameters.decision_log_path` — from `pm/decision-log`.
- `parameters.status_report_template_path` — from `pm/status-report` (template mode).
- `parameters.gate_policy_path` (optional) — `pm/gate-policy/governance-envelope.json`. When present, the envelope-coherence policies (`GP-ENVELOPE-*`) are evaluated; when absent, they are skipped (no envelope authored ⇒ the meta's default-floor gates govern, per ADR-008).
- `parameters.policy_path` (optional) — `configs/pm/governance.yaml`. v3 default policies (below) used otherwise.
- `parameters.delivery_style` (optional) — `classical | agile | hybrid`. Default `hybrid`. Sourced from `specorigin/configs/project.yaml` via the orchestrator's resolution summary. Selects which gate variant applies (see Delivery-style sensitivity below).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: IPMA ICB 4.0 §5.5 (Governance, structures and processes). Full catalog: `docs/methodology/pm-scope.md`. Execution is **script-first**: every check is a deterministic predicate.

### v3 default policies

| Policy id              | Severity | Check                                                                                                |
| ---------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `GP-CHARTER-COMPLETE`  | block    | Charter has all 10 required sections populated; out-of-scope list non-empty.                         |
| `GP-RACI-SANITY`       | block    | Every charter deliverable has exactly one Accountable in the RACI matrix.                            |
| `GP-RISK-OWNERSHIP`    | block    | Every risk has an owner who is in the stakeholder map.                                               |
| `GP-RISK-CATEGORIES`   | block    | All risk categories have at least one risk identified or an explicit "no risks identified" rationale. |
| `GP-RISK-APPETITE`     | block    | No `critical`-priority risk has strategy `accept` when risk_appetite is `low`.                       |
| `GP-SCHEDULE-VIABLE`   | block    | Critical-path completion fits within charter target date + buffer; no milestone-dependency cycles.   |
| `GP-MILESTONE-OWNERS`  | block    | Every milestone has an owner from the stakeholder map.                                               |
| `GP-DECISION-AUTHORITY`| block    | Charter declares decision-authority structure.                                                       |
| `GP-STATUS-CADENCE`    | block    | Status-report template covers the audience set (every distinct stakeholder cadence preference).      |
| `GP-OBJECTIVES-MEASURABLE` | warn  | ≥ 80% of charter objectives are measurable (have explicit metric + threshold).                       |
| `GP-FOLLOWUP-AGE`      | warn     | No decision-log entry has follow-ups stale > 30 days unaddressed.                                   |

**Envelope-coherence policies** (evaluated only when `gate_policy_path` is present — verify the governance envelope `pm/gate-policy` authored is internally coherent; PM authors the policy, this gate checks it covers the flow):

| Policy id              | Severity | Check                                                                                                |
| ---------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `GP-ENVELOPE-AUTHORITY`| block    | Envelope `decision_authority.arbiter` is named and consistent with the charter's decision-authority structure. |
| `GP-ENVELOPE-COVERAGE` | block    | Every in-scope lifecycle phase + cross-cutting discipline is either covered by a pause/acceptance rule or explicitly noted as default-floor delegated in the envelope summary. |
| `GP-ENVELOPE-RISK-TRACE` | warn   | Every `risk_threshold_rules[]` entry traces to an open risk in the register (no orphan risk rules).  |
| `GP-RISK-GATE-COVERAGE` | warn    | Reverse of the above: every open `high`/`critical` risk that declares an `affected_surface` is reflected by a `risk_threshold_rules[]` entry; and any `high`/`critical` risk lacking an `affected_surface` is flagged (it cannot tighten a gate). Couples risk tracking to gate governance per ADR-008 §1b. |

### Delivery-style sensitivity

The methodology body underwriting this skill is **IPMA ICB 4.0 §5.5 (Governance, structures and processes) regardless of `delivery_style`** (see `docs/methodology/pm-scope.md`). `parameters.delivery_style` adjusts only which *gate-policy overlay* applies on top of the v3 defaults above (which apply to every style) — selecting from the per-style template references catalogued in `docs/methodology/pm-scope.md#delivery-style-overlay`.

**Classical** (PRINCE2 / PMBOK stage-gate template overlay):

| Policy id              | Severity | Check                                                                                                |
| ---------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `GP-C-BASELINE-LOCKED` | block    | Schedule baseline is locked at charter approval and any change since carries change-control evidence. |
| `GP-C-STAGE-GATES`     | block    | Schedule defines explicit stage-gate milestones (e.g. design review, build complete, UAT pass).       |
| `GP-C-EVM-READY`       | warn     | Status-report template includes EVM metrics (PV/EV/AC/CPI/SPI) when `delivery_style: classical`.      |

**Agile** (Scrum / SAFe / Disciplined Agile template overlay):

| Policy id              | Severity | Check                                                                                                |
| ---------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `GP-A-DOD-PRESENT`     | block    | Charter or schedule declares a Definition of Done applicable to every increment.                     |
| `GP-A-RELEASE-READINESS`| block   | Charter declares release-readiness criteria (or maps to upstream `qa/governance-check` exit).        |
| `GP-A-CADENCE-DECLARED`| block    | Schedule declares sprint cadence (length, ceremonies) and release cadence.                            |
| `GP-A-VELOCITY-PLAN`   | warn     | Status-report template includes velocity / burndown metrics when `delivery_style: agile`.            |

**Hybrid** (default — both phase gates and sprint criteria):

Apply the **classical phase-gate** policies (`GP-C-BASELINE-LOCKED`, `GP-C-STAGE-GATES`) at the phase boundary AND the **agile sprint-criteria** policies (`GP-A-DOD-PRESENT`, `GP-A-CADENCE-DECLARED`) within each phase. `GP-C-EVM-READY` and `GP-A-VELOCITY-PLAN` apply as warnings.

### Verdict

- **`pass`** — all `block`-severity policies pass (defaults + style-specific).
- **`fail`** — any `block`-severity policy fails. Promotion refused.

**Dispatch mode hint:** *light*. Structural checks.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Governance report  | `<run-dir>/pm/governance-check/governance-report.json`  |
| Summary            | `<run-dir>/pm/governance-check/summary.md`              |

## Error Handling

- **Required input missing** — fail with `{ error: "missing_input", policy }`.
- **Inputs from inconsistent run ids** — fail.
- **Policy file invalid** — fail.

## Definition of Done

1. Every active policy evaluated.
2. Verdict reflects union of `block`-severity results.
3. `governance-report.json` validates against the (v3+) `PmGovernanceReport` schema.
4. `summary.md` is ≤ 200 words; verdict on first line; failed policies enumerated.
