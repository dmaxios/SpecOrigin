---
name: re-extract-requirements
description: Extract structured requirements from source documents (PDFs, transcripts, brownfield baselines).
metadata:
  canonical_name: re/extract-requirements
  reads_workspace: true
  produces:
  - re/extract-requirements/provenance.json
  - re/extract-requirements/requirements.json
  kind: capability
  exec: llm
  standalone: true
  promotes_to: requirements
---
# `re/extract-requirements`

## When to Use

Use this skill when the user provides one or more source documents and the goal is to produce a structured `RequirementsSet` artifact. Source forms supported in v1:

- Plain-text or Markdown source documents under `<sources-dir>/re/`.
- Excerpted transcripts (e.g. interview notes) under `<sources-dir>/re/transcripts/`.
- Existing requirements artifacts from a brownfield baseline (the skill normalizes them into the SpecOrigin shape).

Do **not** use this skill to refine an already-extracted set — that is `re/clarification-handler` plus `re/validate-requirements`.

## Prerequisites

- `parameters.sources[]` — list of source paths under `<sources-dir>/re/`. At least one required.
- `parameters.run_id` — the active run id (provided by the orchestrator at dispatch time).
- The source paths exist and are readable. The skill fails fast if any path is missing.

This skill does **not** depend on any prior `re/*` artifact. It is the typical first action in a greenfield `re/` plan.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: IREB CPRE-FL §4 (Requirements Elicitation) + §3 (Requirements Documentation). Full catalog + supplementary references: `docs/methodology/re-scope.md`. Apply the following process:

1. **Read each source** in turn. Treat headings, numbered lists, and bullet points as candidate requirement boundaries; treat narrative prose as context that may surround multiple requirements.
2. **Identify candidate requirements** by these signals:
   - Modal verbs: *shall*, *must*, *should*, *will*, *needs to*, *is required to*.
   - Capability statements: "the system <verb> …".
   - Constraint statements: "must not exceed", "within X seconds", "at most N".
   - Goal/outcome statements that imply a system behavior.
3. **For each candidate, extract the SpecOrigin attribute set**:
   - `id` — stable identifier; format `RE-<NNNN>` allocated sequentially across the run.
   - `text` — single sentence, atomic (no compound `and`/`or` that hide multiple requirements).
   - `kind` — `functional` | `non-functional` | `constraint` | `interface`.
   - `priority` — `must` | `should` | `could` | `wont` (MoSCoW). Default `should` if unspecified; surface the default in `notes`.
   - `source_ref` — `{ path, locator }` where locator is line range, page+section, or transcript timestamp.
   - `rationale` — when present in the source; otherwise empty string.
   - `notes` — open caveats: detected ambiguity, defaults applied, possible duplicates.
4. **Atomicity check** — split compound sentences only when each clause names an *independent* system behavior with its own (actor, verb, acceptance criterion). When clauses share a policy, timing window, role, joint constraint, or audit/retention pair, keep them bundled — they are **facets** of one requirement, not separate requirements. Record the multiple facets in the requirement's `notes` field rather than promoting them to siblings.

   **Examples — bundle (do NOT split):**
   - "Operations users shall be able to add, edit, and deactivate suppliers; the system shall prevent deactivation while items are assigned" → ONE requirement (the deactivation guard is a constraint on the deactivate action, bound to the supplier-management policy).
   - "Audit-log entries shall record every mutation with actor and timestamp, and shall be retained for at least 7 years" → ONE requirement (logging and retention are facets of the same audit obligation).
   - "Reports shall include current stock, items received, and items shipped" → ONE requirement (one report artifact with three sections, not three reports).
   - "The system shall complete any single screen load in 2 seconds under typical load (≤ 5 concurrent users, ≤ 200 SKUs, ≤ 500 weekly events)" → ONE requirement (one performance NFR with multiple thresholds; thresholds are facets, not separate NFRs).

   **Examples — split:**
   - "Ship events and write-off events shall both decrement inventory" → TWO requirements (ship and write-off are independent business behaviors with different downstream finance handling, even when the inventory side-effect is shared).
   - "Users authenticate via Microsoft 365 SSO; credentials shall not be stored client-side" → TWO requirements (authentication mechanism vs. credential-handling constraint — different controls, verified by different methods).

   **Default to bundling.** Over-splitting fragments traceability, inflates the set without adding information, and skews MoSCoW distribution. When in doubt, keep clauses together with multiple facets in `notes`. A reader who needs to know about a facet can find it; a fragmented requirement set is harder to repair.
5. **Cross-reference detection** — when a requirement references another by id or by paraphrase, populate `related_ids[]` (best-effort; surface uncertainty in `notes`).
6. **Emit** the `RequirementsSet` to `<run-dir>/re/extract-requirements/requirements.json`. The shape is defined in `schemas/RequirementsSet.schema.yaml` — `source_ref.path` is required, not advisory: the citation is what makes this artifact extraction rather than generation, and `re/groundedness-check` can only verify a citation that exists.

**Dispatch mode hint:** *heavy*. The orchestrator should run this as a single-shot subagent, or as N parallel replicas when `sources[]` has N independent units.

## Outputs

| Output                                | Path                                                                |
| ------------------------------------- | ------------------------------------------------------------------- |
| `RequirementsSet`                     | `<run-dir>/re/extract-requirements/requirements.json`     |
| Extraction summary (one-paragraph)    | `<run-dir>/re/extract-requirements/summary.md`            |
| Per-source provenance map              | `<run-dir>/re/extract-requirements/provenance.json`       |

The summary is what the orchestrator surfaces back into its working context (artifact path + summary, not the body). The full set is read by downstream `re/*` skills directly.

## Error Handling

- **Source missing or unreadable** — fail with a structured error: `{ error: "source_not_found", path, suggestion }`. Do not partially-process other sources; require all listed sources to be present.
- **Empty or zero-requirement source** — emit an empty `requirements: []` with a `notes: "no candidate requirements detected"` entry in `summary.md`. Do not fail; the validator will surface this as a `re/validate-requirements` defect.
- **Encoding errors** — fall back to permissive UTF-8 read; record any replaced bytes in `notes`.
- **Excessive token consumption** — if the source set exceeds the configured per-skill input cap (declared in `configs/re/extract-requirements.yaml` once authored; default 200K tokens), fail with `{ error: "input_cap_exceeded" }` and recommend partition. Do not silently truncate.

The orchestrator's uniform retry policy (max 2 attempts) applies. A second failure escalates as a structured error; the meta surfaces it for replan.

## Definition of Done

The skill is done when **all** of the following hold:

1. Every listed source has been read end-to-end (no partial reads outside the input-cap path).
2. Every emitted requirement has the full attribute set populated (with documented defaults where source data is silent).
3. `requirements.json` validates against the (Phase 1+) `RequirementsSet` schema.
4. `summary.md` exists and is ≤ 200 words.
5. `provenance.json` maps every requirement back to its source location.

If any condition is unmet, the skill has not finished; fail per *Error Handling*, do not declare partial success.

## Standalone

Invoked without a plan: ask for the source documents (paths or pasted content) and the output root (default: the current project's docs tree), extract interactively, and emit the requirements set + provenance map directly. Validation and governance are advisory outside the envelope — recommend running groundedness and validation next.
