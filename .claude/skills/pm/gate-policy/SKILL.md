---
name: pm-gate-policy
description: Author the governance envelope — the PM-owned gate policy (HITL pause points, acceptance gates, risk-threshold rules, decision authority) the orchestrator enforces.
metadata:
  canonical_name: pm/gate-policy
  produces:
  - pm/gate-policy/governance-envelope.json
  promotes_to: gate-policy
  consumes:
  - pm/charter/charter.json
  - pm/risk-register/register.json
  - pm/stakeholder-map/stakeholder-map.json
  consumes_extra:
  - <framework-root>/specorigin/configs/project.yaml
  - .specorigin/state/runs/<run-id>/_context/*.json
  kind: capability
  exec: llm
---
# `pm/gate-policy`

## When to Use

Use this skill once the charter and (where available) the risk register exist, to author the **governance envelope**: the machine-readable gate *policy* that PM owns and the orchestrator *enforces* (per ADR-008). It is the artifact that makes PM the governance envelope of the vision — not a discipline applied *to* the artifacts, but the band that governs the flow's gates.

Typical position: early in a `pm/` plan, after `pm/charter` (and `pm/risk-register` when present), before the lifecycle phases run — the envelope must exist before it can govern. Re-run when the charter's decision-authority changes or the risk register surfaces a new `critical`/`high` risk that should tighten a gate.

Do **not** use this skill to *enforce* gates — enforcement is the meta's job (the policy is data, not control flow). Do **not** use it to validate PM's own artifacts — that is `pm/governance-check`.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.charter_path` — `pm/charter/charter.json`. Source of the decision-authority structure and scope boundaries.
- `parameters.risk_register_path` (optional) — `pm/risk-register/register.json`. Source of risk-threshold rules; absent ⇒ emit an empty `risk_threshold_rules` list.
- `parameters.stakeholder_map_path` (optional) — `pm/stakeholder-map/stakeholder-map.json`. Source of approver roles.
- `parameters.delivery_style` (optional) — `classical | agile | hybrid`. Default `hybrid`. Shapes default pause cadence (see Delivery-style sensitivity).
- `parameters.tech_profile_effective_path` (optional) — when the profile declares `agent_runtime`, `pm.gate-policy.eval_thresholds` is **advisory**: eval results inform gate decisions but do not block dispatch. Enforcing a sampled score as a gate needs a contract the framework does not yet have (ADR-012 D8) — do not encode one here.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: IPMA ICB 4.0 §5.5 (Governance, structures and processes) — the same governance body underwriting `pm/governance-check`, applied here to author the policy rather than check artifacts. Full catalog: `docs/methodology/pm-scope.md`. Execution is **script-first where deterministic**: pause points and risk rules are derived from declared inputs, not invented.

Procedure:

1. **HITL pause points.** Decide where the flow must stop for a human, and record each as a `hitl_pause_points[]` entry. The default floor — PLAN & APPROVE at plan time and JUDGE post-run — is always present in the meta and need not be restated; this list adds project-specific pauses (e.g. an irreversible deployment gate `always`; an architecture baseline `on-acceptance-fail`). Phase the cadence by `delivery_style` (below).
2. **Acceptance gates.** For each artifact class that carries a PM-level acceptance bar beyond schema + security validation, emit an `acceptance_gates[]` entry with concrete `criteria`, an `artifact_kind` glob, and a `severity`. These overlay — never replace — the meta's schema-validation and per-artifact security gates.
3. **Risk-threshold rules.** Derive `risk_threshold_rules[]` deterministically from the register (ADR-008 §1b — the coupling that turns the register from an inert document into a flow-governance input). For each **open `high`/`critical` risk that declares an `affected_surface`**, emit one rule: `when_risk_priority` = the risk's `priority`; `applies_to` = the risk's `affected_surface`; `effect` = the risk's `gate_effect` when set, else the priority default (`critical` → `require-approval`, `high` → `raise-hitl`); `rationale` cites the risk id + description. A `high`/`critical` risk **without** an `affected_surface` cannot be coupled — do not invent a surface; note it in `summary.md` (governance-check re-surfaces it as `GP-RISK-GATE-COVERAGE`). No register, or no qualifying risks ⇒ empty list.
4. **Decision authority.** Lift the charter's decision-authority structure into `decision_authority`: name the `arbiter` (target of `escalate-arbiter`) and, when the stakeholder map distinguishes them, the `approvers` authorized at HITL pause points. Absent approvers ⇒ the default operator approves.
5. **Coverage self-check.** Confirm every lifecycle phase and cross-cutting discipline in scope is either covered by a pause/acceptance rule or deliberately left to the default floor. Gaps are not errors here — `pm/governance-check` verifies envelope coherence — but note any deliberate default-floor delegation in `summary.md`.

### Delivery-style sensitivity

The methodology body is **IPMA ICB 4.0 §5.5 regardless of `delivery_style`**. The style adjusts only the **default pause cadence**:

| `delivery_style` | Default pause cadence encoded in `hitl_pause_points` |
| ---------------- | ----------------------------------------------------- |
| `classical` | Stage-gate pauses (design review, build complete, UAT pass); baseline-lock pause at charter approval. |
| `agile` | Sprint/release-boundary pauses; lighter intra-sprint gating. |
| `hybrid` (default) | Phase-gate pauses + sprint-review pauses. |

When `delivery_style` conflicts with a requested cadence, surface the conflict in `summary.md` rather than guessing — gate policy is consequential.

**Dispatch mode hint:** *light*. Structured policy authoring against charter + register.

## Outputs

| Output | Path |
| ------ | ---- |
| Governance envelope | `<run-dir>/pm/gate-policy/governance-envelope.json` |
| Summary | `<run-dir>/pm/gate-policy/summary.md` |

`governance-envelope.json` validates against [`GovernanceEnvelope.schema.yaml`](../../../../specorigin/schemas/GovernanceEnvelope.schema.yaml). The JSON is canonical and is consumed by the orchestrator as a policy overlay over its default inline gates (default-floor + overlay model, ADR-008 §Decision). There is no bridge/render form — this artifact is policy for the runtime, not a human deliverable, though `summary.md` narrates it for review.

## Error Handling

- **No charter** — fail; the envelope's decision authority is undefined without it.
- **Decision authority absent from charter** — emit with a default `arbiter` of "project sponsor" and flag in `summary.md`.
- **Risk register present but empty** — emit an empty `risk_threshold_rules` list; not an error.
- **A pause point references an unknown phase name** — fail; phase names are constrained to `re | arch | dev | qa | deployment`.

## Definition of Done

1. `governance-envelope.json` validates against its schema.
2. `decision_authority.arbiter` is named.
3. Every `risk_threshold_rules[]` entry traces to an open risk in the register (when a register is present).
4. Any deliberate default-floor delegation is noted in `summary.md`.
5. `summary.md` is ≤ 200 words; a reviewer can see at a glance where the flow will pause and why.
