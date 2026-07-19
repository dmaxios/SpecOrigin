---
name: re-business-use-cases
description: Derive Business Use Cases from a validated RequirementsSet.
metadata:
  canonical_name: re/business-use-cases
  produces:
  - re/business-use-cases/buc-set.json
  - re/business-use-cases/coverage.json
  kind: capability
  exec: llm
---
# `re/business-use-cases`

## When to Use

Use this skill to convert a validated `RequirementsSet` into a `BUCSet` — a list of Business Use Cases linking actors, goals, and primary/alternative flows back to source requirements. Typical position: after `re/validate-requirements` has cleared blocking errors and the user has signaled BUC scope is in.

Do **not** use this skill on a requirements set with unresolved `R-ATOMIC`, `R-CLARITY`, or `R-TESTABLE` errors — BUCs derived from defective requirements compound the defect. The planner surfaces this as a clarification ("validate first, BUCs second").

## Prerequisites

- `parameters.requirements_path` — path to the `RequirementsSet`.
- `parameters.defects_path` (optional) — defects file from `re/validate-requirements`. If present, the skill refuses to derive BUCs when `counts.error > 0`.
- `parameters.run_id` — active run id.
- `parameters.scope` (optional) — actor allowlist; if set, only BUCs with primary actors in this list are emitted. Default: all actors derived from the set.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: IREB CPRE-FL §3 (Requirements Documentation; use-case templates and goal modeling). Full catalog + supplementary references: `docs/methodology/re-scope.md`. A Business Use Case captures *what* the system does for an actor in pursuit of a goal, independent of *how*. BUCs are derived from functional requirements; non-functional requirements (`kind: non-functional` / `constraint`) attach as preconditions or quality criteria, not as their own BUCs.

Procedure:

1. **Identify actors.** Scan every requirement's `text`; extract candidate actors (subjects of the modal verb, or implied "the user" when the system is the agent). Group near-synonyms ("admin", "administrator"). Surface ambiguity as a clarification rather than guessing.
2. **Cluster by goal.** For each actor, group requirements by inferred goal. A goal is a coherent outcome the actor is trying to achieve (e.g. "register a new account", "generate a report"). One actor can have many goals.
3. **For each (actor, goal) pair, build a BUC:**
   - `id` — `BUC-<NNNN>` allocated sequentially.
   - `name` — short imperative phrase ("Register account").
   - `primary_actor` — actor name.
   - `goal` — one-sentence outcome.
   - `preconditions[]` — derived from non-functional / constraint requirements that gate this goal.
   - `primary_flow[]` — ordered steps the actor takes; each step links to ≥1 source `requirement_id`.
   - `alternative_flows[]` — exception / variation paths.
   - `postconditions[]` — observable system state after success.
   - `source_requirement_ids[]` — every requirement that contributed.
4. **Coverage map.** Track which input requirements were used by ≥1 BUC and which were orphaned. Orphans are not necessarily a defect (NFRs typically don't surface as their own BUC); flag them with `reason` ∈ { `non-functional-attached`, `truly-orphan`, `out-of-scope` }.

**Dispatch mode hint:** *heavy* on input volumes > ~50 requirements (bounded by actor/goal clustering judgment). Single-shot subagent is the typical mode; parallel replicas don't pay off because actor/goal clustering is global.

## Outputs

| Output         | Path                                                                        |
| -------------- | --------------------------------------------------------------------------- |
| BUC set        | `<run-dir>/re/business-use-cases/buc-set.json`                    |
| Coverage map   | `<run-dir>/re/business-use-cases/coverage.json`                   |
| Summary        | `<run-dir>/re/business-use-cases/summary.md`                      |

`buc-set.json` shape:

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "requirements_path": "...",
  "bucs": [{ "id": "BUC-0001", "name": "...", "primary_actor": "...", "goal": "...",
             "preconditions": [], "primary_flow": [], "alternative_flows": [],
             "postconditions": [], "source_requirement_ids": [] }]
}
```

`coverage.json` lists every input requirement id and either the BUC ids that consumed it, or an orphan reason.

## Error Handling

- **Defects with errors present** — fail with `{ error: "blocking_defects", count, defects_path }`. The planner re-invokes `re/clarification-handler` first.
- **Insufficient functional content** — if `< 1` requirement has `kind: functional`, emit `bucs: []` with a `summary.md` note. Do not fail.
- **Actor disambiguation needed** — emit a partial BUC set with the unambiguous actors, plus a `clarifications[]` block in `summary.md` for the ambiguous ones. The skill returns a structured non-fatal status `partial_with_clarifications`; the meta surfaces these as new `clarifications_needed[]` for a replan.

## Definition of Done

1. Every functional requirement is either consumed by ≥1 BUC or recorded in `coverage.json` with an explicit orphan reason.
2. Every BUC has at least one `primary_flow[]` step with `source_requirement_ids[]` non-empty.
3. `buc-set.json` and `coverage.json` validate against their schemas (Phase 1+).
4. `summary.md` is ≤ 200 words and lists BUC count, actor count, orphan count.
