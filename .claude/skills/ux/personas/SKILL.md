---
name: ux-personas
description: Synthesize personas from research findings + requirements; ground each persona in evidence, not stereotypes.
metadata:
  canonical_name: ux/personas
  produces:
  - ux/personas/evidence-map.json
  - ux/personas/persona-set.json
  kind: capability
  exec: llm
---
# `ux/personas`

## When to Use

Use this skill to produce the project's `PersonaSet`: a small set of evidence-grounded user archetypes derived from research findings + requirements + BUC actors. Typical position: after `ux/research-plan` (and after research has been conducted and findings documented), before `ux/journey-map`.

Do **not** use this skill to invent demographic profiles ("Sarah, age 34, mother of two") that aren't supported by research findings — empty personas are worse than no personas because they feel authoritative while encoding stereotypes.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.research_findings_path` — research findings (interview synthesis, observation notes, survey results) from research conducted per `ux/research-plan`.
- `parameters.bucs_path` — `BUCSet`. BUC primary actors are the persona scaffolding.
- `parameters.requirements_path` (optional) — `RequirementsSet`. Cross-referenced for actor-specific constraints.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: UXQB CPUX-F §2 (Understanding the context of use; user/context characterization). Full catalog + supplementary references (Cooper's goal-directed personas; Pruitt & Adlin *The Persona Lifecycle*; evidence-based persona principles): `docs/methodology/ux-scope.md`.

Procedure:

1. **Cluster research findings by behavioral pattern.** Group across participants where the *behaviors and goals* converge — not where age, location, or job title align. Two participants with identical behaviors are the same archetype regardless of demographic differences.
2. **Map BUC actors to clusters.** Every BUC primary actor maps to ≥ 1 persona; some actors split into multiple personas if research reveals divergent sub-archetypes (e.g. Operations user split into Junior vs. Senior Ops based on confidence with bulk operations).
3. **For each persona:**
   - `id` — `PRS-<NNNN>`.
   - `name` — short archetype label, not a personal name (`Bulk-Receive Operator`, `Audit-Driven Finance Lead`).
   - `linked_buc_actor` — primary actor from BUCs.
   - `goals[]` — what they're trying to achieve, ranked.
   - `behaviors[]` — observed patterns from research.
   - `pain_points[]` — friction observed in research.
   - `mental_model` — how they understand the system / domain (one paragraph).
   - `tools_today` — what they use today (informs what the new system competes against / replaces).
   - `evidence_refs[]` — pointers to specific research findings (interview ids, observation ids, survey results) that support each goal / behavior / pain point.
4. **Anti-padding guard.** Three to seven personas covers most projects. If clusters produce > 7, the population is over-segmented; consolidate. If only 1, either the population is genuinely uniform (rare) or research is too thin — surface as a clarification.

**Dispatch mode hint:** *heavy* — clustering + evidence-binding is judgment-heavy.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Persona set      | `<run-dir>/ux/personas/persona-set.json`                 |
| Evidence map     | `<run-dir>/ux/personas/evidence-map.json`                |
| Summary          | `<run-dir>/ux/personas/summary.md`                       |

`persona-set.json` shape: `{ run_id, generated_at, personas: [Persona...] }`.
`evidence-map.json` shape: `{ persona_id: [research_finding_refs...] }`.

## Error Handling

- **Research findings empty or missing** — fail. Personas without research aren't personas.
- **Persona with `evidence_refs` empty** — fail. Every claim must cite evidence.
- **Persona count > 7** — emit but flag for consolidation; status `partial_with_clarifications`.
- **BUC actor not mapped to any persona** — fail (coverage gap).

## Definition of Done

1. Every persona has `goals`, `behaviors`, `pain_points`, `mental_model`, `evidence_refs` populated.
2. Every BUC primary actor maps to ≥ 1 persona.
3. Persona count is in `[3, 7]` (warn if 1–2 or > 7).
4. `summary.md` is ≤ 200 words; persona names + linked BUC actors + evidence-cite count.
