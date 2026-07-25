# SimpleStock demo-fixture — ux/ expected outputs (ground truth)

Hand-authored reference for the v3 ux/ pipeline. Inputs: the demo-fixture sources + upstream [re/](../../re/demo-fixture/) + [arch/](../../arch/demo-fixture/) ground truth.

## Layout

Files are organized in per-skill subdirectories matching SKILL.md output paths and the meta runtime's run output (e.g. `.specorigin/state/runs/<run-id>/ux/<skill>/<file>.json`).

## Files

| File                                                | Produced by                      | Role                                                                  |
| --------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------- |
| `research-plan/research-plan.json`                  | `ux/research-plan`               | 5 research questions; 4 methods (contextual-inquiry, interview, card-sort, diary). |
| `personas/persona-set.json`                         | `ux/personas`                    | 3 personas (Sara/Marcus/Pam) anchored on demo-fixture actor language. |
| `personas/evidence-map.json`                        | `ux/personas`                    | persona → research-finding refs (F-001..F-007).                       |
| `journey-map/journey-maps.json`                     | `ux/journey-map`                 | 4 journeys (one per BUC); 7 pain points → 7 opportunities.            |
| `journey-map/opportunities.json`                    | `ux/journey-map`                 | 7 opportunities, each linked to BUC or fitness function.              |
| `information-architecture/ia.json`                  | `ux/information-architecture`    | 4 primary nav entries; secondary + utility nav; sentence-case labels. |
| `information-architecture/content-model.json`       | `ux/information-architecture`    | 6 content types referencing arch/data-model entities.                 |
| `interaction-design/interactions.json`              | `ux/interaction-design`          | 7 interactions; states declared; keyboard support per pattern.        |
| `wireframe-spec/wireframes.json`                    | `ux/wireframe-spec`              | 9 wireframes covering all primary-nav entry points + utility.         |
| `clickdummy-spec/clickdummies.json`                 | `ux/clickdummy-spec`             | 3 clickdummy specs, one per critical-path journey + branches.         |
| `accessibility-spec/spec.json`                      | `ux/accessibility-spec`          | WCAG 2.1 AA; 12 requirements across all four principles.              |
| `usability-test-plan/test-plan.json`                | `ux/usability-test-plan`         | 7 participants, 5 tasks, success metrics + rejection criteria.        |
| `usability-test-plan/tasks.json`                    | `ux/usability-test-plan`         | 5 task scenarios anchored on critical-path BUCs.                      |
| `governance-check/governance-report.json`           | `ux/governance-check`            | verdict `pass`; 9 policies pass; 0 block-failures.                    |

## Tolerance

- **`persona-set.json`** — count within [2, 5]; every persona has ≥ 1 evidence reference.
- **`journey-maps.json`** — every BUC has ≥ 1 journey; every journey has ≥ 1 pain point linked to an opportunity.
- **`ia.json`** — every primary-nav entry traces to a BUC or named requirement.
- **`interactions.json`** — every interactive component declares ≥ 3 states (or empty/loading/result triplet).
- **`wireframes.json`** — count within [6, 12]; every IA primary-nav entry has ≥ 1 wireframe.
- **`clickdummies.json`** — count within [2, 5]; every critical-path journey covered by ≥ 1 clickdummy with ≥ 1 branch.
- **`accessibility-spec.json`** — target conformance must be WCAG 2.1 AA at minimum; ≥ 1 requirement per WCAG principle.
- **`usability-test-plan.json`** — total participants within [5, 12]; success metrics + rejection criteria both populated.
- **`governance-report.json`** — verdict `pass`; zero `block_failures`.

Drift > tolerance signals a regression in ux/* skills or in the ux/planner's chaining of upstream re/+arch/+qa/ artifacts.
