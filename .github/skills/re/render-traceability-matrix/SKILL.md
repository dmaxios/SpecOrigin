---
name: re-render-traceability-matrix
description: Render the requirements traceability matrix (markdown) — requirement → BUC → test-case chains with orphan and gap flags, from the artifacts governance-check verifies. Presentation of existing links; it creates none. Inline.
metadata:
  canonical_name: re/render-traceability-matrix
  layer: bridge
  consumes:
  - re/extract-requirements/requirements.json
  - re/business-use-cases/buc-set.json
  - qa/test-cases/test-cases.json
  produces:
  - re/render-traceability-matrix/brief.md
  - re/render-traceability-matrix/traceability-matrix.md
  - re/render-traceability-matrix/manifest.json
  promotes_to: traceability
  kind: capability
  exec: llm
---
# `re/render-traceability-matrix`

## When to Use

Use this skill to render the **traceability matrix** — a human-readable view of the requirement → BUC → test-case linkage that already exists in the run's artifacts, with orphans (requirement with no BUC, BUC with no test) and reverse orphans (test tracing to no requirement) flagged. Presentation only: the links are read from the artifacts, never inferred or invented — link *verification* is `re/governance-check` territory. Inline (no subagent).

Position: late in a multi-scope run, once requirements, BUCs, and test cases all exist. Consumed artifacts from other scopes may be absent in an re-only run — render the matrix over whatever subset is present and mark the missing dimension explicitly.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Brief sections

1. **Source requirements** — `re/extract-requirements/requirements.json`: id, title, type, priority
2. **Source BUCs** — `re/business-use-cases/buc-set.json`: BUC ↔ requirement associations
3. **Source test cases** — `qa/test-cases/test-cases.json`: test ↔ requirement/BUC references
4. **Matrix convention** — one row per requirement; columns: BUCs, test cases, coverage verdict (`covered` / `partial` / `orphan`); orphan appendices for both directions
5. **Audience guardrail** — analysts + auditors; summary counts above the fold, full matrix below

## Emission procedure

1. **Header** — `# Traceability Matrix — <project-name>` + provenance.
2. **Summary** — counts: requirements total, covered / partial / orphan; tests tracing to no requirement.
3. **§Matrix** — the per-requirement table with resolved human-readable titles and links to the rendered requirements doc where present.
4. **§Orphans** — requirements without downstream links (grouped by priority), then reverse orphans (tests with no requirement trace).
5. **Footer** — provenance + recommended next action (orphans above priority threshold → `re/clarification-handler` or planner replan).

## Outputs

| Output | Path |
|---|---|
| Canonical brief | `<run-dir>/re/render-traceability-matrix/brief.md` |
| Bridge manifest | `<run-dir>/re/render-traceability-matrix/manifest.json` |
| Traceability matrix | `<run-dir>/re/render-traceability-matrix/traceability-matrix.md` |

Manifest follows inline Wave A contract.

## Quality gates

- **brief_completeness_check** — 5 brief sections; `requirements.json` resolvable (the one mandatory source)
- **emission_consistency_check** — every requirement appears exactly once in the matrix; summary counts match section totals; no link rendered that is absent from the source artifacts (zero invention)
- **partial_source_handling** — missing BUC or test source → that column rendered as `not in run` for every row, dimension named in the summary; never silently narrowed

## Definition of Done

1. `brief.md` populated
2. `traceability-matrix.md` emitted with summary + matrix + orphan appendices
3. Coverage verdicts consistent with counts; zero invented links
4. Missing-source dimensions explicitly marked
5. Quality gates ran
