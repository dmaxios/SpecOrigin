# `re/` scope manifest (slice)

This is the **scope slice** of the cross-scope manifest, emitted by `.specorigin/scripts/build-manifest.ts`. The `re/planner` reads this slice rather than the full cross-scope MANIFEST so its prompt-cache prefix stays compact and stable across consultations.

## Planner

| Planner      | Description                                                                                                                                                                       | Status |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `re/planner` | Stateless planner for the requirements-engineering scope. Emits ordered action lists composed of `re/*` skill invocations. Consults `sec/planner` on declared trigger conditions. | v1     |

## `re/` skills

| Skill                         | Description                                                                                                                                                                                                            | Status      |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `re/business-use-cases`       | Derive Business Use Cases from a validated RequirementsSet.                                                                                                                                                            | v1          |
| `re/change-request`           | Process a change request against an existing RequirementsSet; emit a proposed delta with traceability and a previewed post-CR set.                                                                                     | v1.1        |
| `re/clarification-handler`    | Resolve outstanding ambiguities flagged by validation; update the RequirementsSet.                                                                                                                                     | v1          |
| `re/extract-requirements`     | Extract structured requirements from source documents (PDFs, transcripts, brownfield baselines).                                                                                                                       | v1          |
| `re/governance-check`         | Final gate for the re/ scope. Completeness, traceability, and policy gates from configs/re/.                                                                                                                           | v1          |
| `re/intake-triage`            | Triage incoming source documents — classify by type, complexity, and extraction-readiness; emit routing recommendations.                                                                                               | v1.2        |
| `re/quality-scorer`           | Score a RequirementsSet against the SpecOrigin RE quality rubric.                                                                                                                                                      | v1          |
| `re/render-buc-catalog`       | Render Cockburn-style Business Use Case narrative catalog (markdown) from re/business-use-cases/buc-set.json. Inline. Companion to re/render-use-case-diagrams (diagrams) — this skill emits the prose narrative form. | v4 (bridge) |
| `re/render-defects-report`    | Render defect-list report (markdown) from re/validate-requirements/defects.json with summary counts, per-defect detail, and cross-references to the requirements they flag. Inline.                                    | v4 (bridge) |
| `re/render-requirements-doc`  | Render IREB / IEEE 29148-flavored requirements document (markdown) from re/extract-requirements/requirements.json. Inline.                                                                                             | v4 (bridge) |
| `re/render-use-case-diagrams` | Render UML Business Use Case diagrams (Mermaid flowchart per actor) from re/business-use-cases. Inline.                                                                                                                | v4 (bridge) |
| `re/reverse-engineering`      | Extract implicit requirements from an existing source-code base — observed behaviors, contracts, and constraints that documentation does not capture.                                                                  | v1.2        |
| `re/validate-requirements`    | Apply the SpecOrigin requirements-validation rule set to a RequirementsSet; emit a defect list.                                                                                                                        | v1          |

## Update protocol

Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.
