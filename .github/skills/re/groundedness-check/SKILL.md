---
name: re-groundedness-check
description: Verify every requirement is grounded in source evidence — the cited provenance must actually support the requirement's claim, not merely exist. Anti-hallucination check for extracted sets.
metadata:
  canonical_name: re/groundedness-check
  reads_workspace: true
  kind: capability
  exec: llm
  consumes:
  - re/extract-requirements/requirements.json
  - re/extract-requirements/provenance.json
  produces:
  - re/groundedness-check/groundedness-report.json
  standalone: true
---
# `re/groundedness-check`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Use this skill after `re/extract-requirements` (and typically after `re/validate-requirements`) to check that each requirement is **grounded**: its cited source location exists AND the cited passage semantically supports the requirement's claim. This is distinct from `re/validate-requirements` (well-formedness, consistency) and `re/quality-scorer` (quality rubric) — groundedness is the anti-hallucination axis: a well-formed, high-quality requirement that no source actually states is exactly what this skill exists to catch.

Recommended whenever sources are on disk; essential for brownfield and document-heavy runs where extraction volume makes silent invention plausible.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.requirements_path` — the `RequirementsSet` (`re/extract-requirements/requirements.json`).
- `parameters.provenance_path` — the per-source provenance map (`re/extract-requirements/provenance.json`).
- `parameters.sources[]` — the source documents the provenance map points into (under `<sources-dir>/re/`).

## Skill Execution

1. For each requirement, resolve its provenance entries to concrete source passages. A requirement with **no** provenance entry is `ungrounded: missing-citation`.
2. Judge entailment per citation: does the cited passage state or directly imply the requirement's claim? Classify `grounded`, `weak` (passage is related but does not support the specific claim — e.g. scope inflation, invented constraint values, modality upgrades like "should"→"must"), or `ungrounded: citation-mismatch`.
3. Aggregate per requirement (a requirement is grounded if ≥1 citation fully supports it) and per source (sources cited but never supporting anything are extraction-noise indicators).
4. Emit the report; requirements classified `weak` or `ungrounded` carry the cited passage excerpt and a one-line reason so JUDGE review is evidence-anchored.

## Outputs

| Artifact | Path |
|---|---|
| `GroundednessReport` (per-requirement verdicts, per-source aggregates, summary counts) | `<run-dir>/re/groundedness-check/groundedness-report.json` |
| Check summary (one paragraph) | `<run-dir>/re/groundedness-check/summary.md` |

## Error Handling

- Missing `provenance.json` → structured error naming `re/extract-requirements` as the prerequisite; do not improvise citations.
- Unresolvable source path in a provenance entry → record as `ungrounded: source-missing` for the affected requirements; continue.
- Never rewrite requirements — this skill reports; remediation is a replan (`re/clarification-handler` / re-extraction) decision.

## Definition of Done

`groundedness-report.json` covers every requirement in the input set with a verdict ∈ {grounded, weak, ungrounded:*}; summary counts reconcile with the per-requirement list; every non-grounded verdict carries its evidence excerpt and reason.

## Standalone

Invoked without a plan: ask for the requirements set and the sources; when no provenance map exists, derive citations interactively (locate each requirement's supporting passage in the supplied sources before judging entailment). Verdicts are advisory outside the envelope; remediation stays a human decision.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
