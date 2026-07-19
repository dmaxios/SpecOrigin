---
name: pm-decision-log
description: Record project-management decisions (process changes, scope adjustments, vendor selections, escalation outcomes) with rationale and outcome traceability.
metadata:
  canonical_name: pm/decision-log
  produces:
  - pm/decision-log/decisions-delta.json
  kind: capability
  exec: llm
---
# `pm/decision-log`

## When to Use

Use this skill at project bootstrap (initialize the log with foundational decisions) and whenever a non-trivial PM-level decision is taken. Decisions accumulate over the project lifetime; the log is append-mostly.

Do **not** use this skill for architectural decisions (those are `arch/decision-record`) or for routine task-level decisions (those don't earn an entry — operational follow-through, not strategic).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.charter_path` (optional) — `ProjectCharter` (decision-authority section informs who can decide what).
- `parameters.stakeholder_map_path` (optional) — for owner attribution.
- `parameters.decision_input` — for new entries: the decision being recorded:
  - `title` — short imperative.
  - `context` — paragraph explaining the situation.
  - `options_considered[]` — at least 2.
  - `chosen` — selected option.
  - `decided_by` — `STK-<NNNN>`.
  - `rationale` — paragraph.
- `parameters.scope` — `bootstrap | append | review`. `bootstrap` initializes from charter foundational decisions; `append` adds new entries; `review` audits existing log for stale / unfollowed-up decisions.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: IPMA ICB 4.0 §4.5 (Leadership) + §5.1 (Strategy). Full catalog + supplementary references (ADR-style structured records adapted for project decisions; "decision velocity" tracking from agile retrospectives): `docs/methodology/pm-scope.md`.

Procedure:

### Bootstrap mode

Initialize the log with foundational decisions implicitly made by accepting the charter:

- Project methodology (waterfall / agile / hybrid).
- Scope boundaries (the in/out lists).
- Decision authority structure.
- Communication cadence.

For each, create an entry with rationale tied to the charter section.

### Append mode

For the new decision in `decision_input`:

1. Allocate `id` — `PMD-<NNNN>` (sequential across the project, not per-run).
2. Validate prerequisites:
   - At least 2 `options_considered[]`.
   - `decided_by` is in `pm/stakeholder-map` and has decision authority over the decision domain.
   - `chosen` is one of `options_considered[]`.
3. Record the entry:
   - `id`, `title`, `decided_at` (timestamp), `decided_by`, `context`, `options_considered[]`, `chosen`, `rationale`.
   - `consequences[]` — positive, negative, neutral. Same discipline as `arch/decision-record`.
   - `follow_ups[]` — actions that need to happen as a result; each has owner + due-date placeholder.
   - `related_decisions[]` — other PMD entries this depends on or supersedes.
   - `status` — `active | superseded | reverted`.
4. Append to the project-level log file (`<artifacts-dir>/pm/decision-log.json`); the per-run output is the new entry plus a delta of any superseded entries.

### Review mode

Audit the existing log:

- Decisions with empty `follow_ups[]` longer than 30 days unaddressed → flag as stale.
- Decisions where `consequences[].negative` outcomes have materialized but no `superseded_by` exists → flag for re-examination.
- Decisions where `decided_by` no longer has authority → flag.

**Dispatch mode hint:** *light*. Structured authoring + appending.

## Outputs

| Output            | Path                                                              |
| ----------------- | ----------------------------------------------------------------- |
| Decision delta    | `<run-dir>/pm/decision-log/decisions-delta.json`         |
| Updated registry  | `<artifacts-dir>/pm/decision-log.json` (project-level; appended)   |
| Summary           | `<run-dir>/pm/decision-log/summary.md`                   |

`decisions-delta.json` shape: `{ run_id, generated_at, scope, new_entries: [...], superseded_entries: [...], review_findings?: [...] }`.

## Error Handling

- **Append mode without `decision_input`** — fail.
- **`chosen` not in `options_considered[]`** — fail.
- **`decided_by` not in stakeholder map** — fail.
- **`decided_by` lacks authority over the decision domain** — fail; surface escalation path.
- **Review mode with no existing log** — emit empty findings; not an error.

## Definition of Done

1. (Append mode) Every new entry has all required fields populated.
2. Every entry's `consequences[]` has at least one positive and one negative.
3. (Bootstrap mode) Foundational decisions cover all four charter areas listed.
4. (Review mode) Findings list every stale or invalidated entry.
5. `summary.md` is ≤ 200 words; entry counts by status + flagged findings.
