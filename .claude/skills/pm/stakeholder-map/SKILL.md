---
name: pm-stakeholder-map
description: Detailed stakeholder analysis — RACI assignments, power-interest grid, communication preferences.
metadata:
  canonical_name: pm/stakeholder-map
  produces:
  - pm/stakeholder-map/raci.json
  - pm/stakeholder-map/stakeholder-map.json
  promotes_to: stakeholders
  kind: capability
  exec: llm
---
# `pm/stakeholder-map`

## When to Use

Use this skill after `pm/charter` (which lists the initial stakeholder roster) to produce the detailed `StakeholderMap`: who exactly is involved, what their interests are, how much influence they wield, and what RACI role they play per project deliverable.

Do **not** use this skill to manage individual relationships (operational PM activity) or to update for routine personnel changes (light update is enough).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.charter_path` — `ProjectCharter` from `pm/charter`.
- `parameters.deliverables[]` (optional) — list of major deliverables to RACI-assign. Default: the deliverables enumerated in the charter.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: IPMA ICB 4.0 §4.6 (Power and interest) + People-domain elements. Full catalog + supplementary references (Mitchell-Agle-Wood salience model; Mendelow power-interest grid; RACI / RASCI / DACI matrices): `docs/methodology/pm-scope.md`.

Procedure:

1. **Stakeholder inventory.** Extend the charter's roster with role-level entries (not necessarily named individuals at this stage):
   - `id` — `STK-<NNNN>`.
   - `role` — `Project Sponsor | Product Owner | Tech Lead | Operations Manager | Compliance Officer | …`.
   - `representing` — what perspective they bring (an internal department, an external customer segment, a regulator, etc.).
   - `affiliation` — `internal | partner | external | regulatory`.
2. **Power-interest assessment per stakeholder:**
   - `power` — `low | medium | high` (formal authority over project decisions or resources).
   - `interest` — `low | medium | high` (direct stake in the project's success).
   - **Grid placement** — derived combination:
     - High-Power High-Interest → manage closely.
     - High-Power Low-Interest → keep satisfied (broad updates).
     - Low-Power High-Interest → keep informed (regular detail).
     - Low-Power Low-Interest → minimal effort (broadcast only).
3. **RACI assignment per deliverable:**
   - For each deliverable in scope, assign per stakeholder one of:
     - `R` Responsible — does the work.
     - `A` Accountable — owns the outcome (exactly one per deliverable).
     - `C` Consulted — provides input; two-way dialogue.
     - `I` Informed — kept aware; one-way.
     - `-` not involved.
   - Validate: every deliverable has exactly one A.
4. **Communication preferences per stakeholder:**
   - `cadence` — `weekly | biweekly | monthly | milestone-only`.
   - `channel` — `synchronous-meeting | async-update | dashboard | report`.
   - `level_of_detail` — `executive-summary | standard | full-detail`.
5. **Escalation paths.** When a decision blocks at this stakeholder, who's the escalation? Trace upward through the org chart.

**Dispatch mode hint:** *light*. Structured assignment against the charter.

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Stakeholder map       | `<run-dir>/pm/stakeholder-map/stakeholder-map.json`      |
| RACI matrix           | `<run-dir>/pm/stakeholder-map/raci.json`                 |
| Summary               | `<run-dir>/pm/stakeholder-map/summary.md`                |

`stakeholder-map.json` shape: `{ run_id, generated_at, stakeholders: [Stakeholder...] }`.
`raci.json` shape: `{ matrix: [{ deliverable, stakeholder_id, role: "R|A|C|I|-" }] }`.

The JSON forms are canonical. The power-interest grid + RACI matrix visual renders are produced by the bridge skill [`pm/render-stakeholder-map`](../../../../specorigin/skills/pm/render-stakeholder-map/SKILL.md) downstream — this spec skill emits only the structured artifacts.

## Error Handling

- **Charter missing** — fail.
- **Deliverable without an Accountable** — fail (every deliverable must have exactly one A).
- **Deliverable with multiple Accountables** — fail.
- **No high-interest stakeholders** — emit but flag in summary; suggests scoping issue or roster incomplete.

## Definition of Done

1. Every charter-listed stakeholder has a power + interest assessment.
2. Every deliverable has exactly one A in the RACI matrix.
3. Every stakeholder has communication preferences populated.
4. Escalation paths are traceable for high-power stakeholders.
5. `summary.md` is ≤ 200 words; stakeholder count + grid distribution + RACI sanity stats.
