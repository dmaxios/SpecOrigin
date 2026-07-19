---
name: ux-journey-map
description: Map end-to-end user journeys derived from BUCs + personas, including pain points, opportunities, and emotional arc.
metadata:
  canonical_name: ux/journey-map
  produces:
  - ux/journey-map/journey-maps.json
  - ux/journey-map/opportunities.json
  kind: capability
  exec: llm
---
# `ux/journey-map`

## When to Use

Use this skill to produce `JourneyMaps`: end-to-end views of how each persona accomplishes their goals across the system, including pain points, opportunities for improvement, and emotional touchpoints. Typical position: after `ux/personas`, before `ux/information-architecture`.

Do **not** use this skill to author UI flows or wireframes — journey maps are *experience-level* views (often spanning multiple sessions / channels), not screen-level.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.personas_path` — `PersonaSet`.
- `parameters.bucs_path` — `BUCSet`.
- `parameters.research_findings_path` (optional) — research findings; pain points and emotional touchpoints anchor on observed evidence.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §3 (Specifying the user requirements; experience mapping). Full catalog + supplementary references (Kalbach *Mapping Experiences* taxonomy; Adaptive Path experience-mapping standard; current-state vs. future-state distinction): `docs/methodology/ux-scope.md`.

Procedure:

1. **For each persona × goal combination**, build a journey:
   - `id` — `JM-<NNNN>`.
   - `persona_id` + `goal_ref` (one of the persona's goals).
   - `state` — `current | future`. Current-state maps document today's reality (pre-system); future-state maps document the world with the proposed system.
   - `phases[]` — high-level lifecycle stages (e.g. *Awareness → Setup → Daily Use → Issue → Resolution*).
   - For each phase, `steps[]`:
     - `name` — short imperative.
     - `actor_action` — what the persona does.
     - `system_action` — what the system does (or doesn't do, in current-state maps).
     - `artifact_touched` — which BUC / interface / data entity (when known).
     - `pain_points[]` — observed frictions; cite evidence from research.
     - `opportunities[]` — improvement candidates; cite which BUC or fitness function addresses each.
     - `emotion` — `delighted | satisfied | neutral | frustrated | abandoned` (5-level scale).
2. **Cross-reference BUCs.** Every step that maps to a BUC flow names the BUC + flow-name. Steps not mapping to any BUC may indicate scope gaps — surface as `clarifications_needed[]`.
3. **Connect pain to opportunity.** Every pain_point should pair with at least one opportunity (or a flagged "no current solution" entry — which itself surfaces as a candidate requirement for `re/clarification-handler`).

**Dispatch mode hint:** *heavy* — multi-persona, multi-step.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Journey maps     | `<run-dir>/ux/journey-map/journey-maps.json`             |
| Opportunity list | `<run-dir>/ux/journey-map/opportunities.json`            |
| Summary          | `<run-dir>/ux/journey-map/summary.md`                    |

`journey-maps.json` shape: `{ run_id, generated_at, journey_maps: [JourneyMap...] }`.
`opportunities.json` shape: `{ opportunities: [{ id, journey_id, phase, step_name, addressing_buc_or_ff?, severity }] }` — separate file because opportunities feed back into other scopes (re/, arch/) for traceability.

## Error Handling

- **Personas missing or empty** — fail.
- **Persona with no goal** — emit but flag (persona without goals can't have journeys).
- **Pain point with no evidence ref** — emit but flag; pain without evidence is speculation.
- **Step not mapping to any BUC in future-state map** — emit but flag for re/ scope review.

## Definition of Done

1. Every persona × goal has at least one journey (in the requested state — current, future, or both).
2. Every step has `actor_action` + `emotion` populated.
3. Every pain_point has at least one opportunity OR a "no-solution" flag.
4. `summary.md` is ≤ 200 words; journey count + opportunity count + steps with negative emotion.
