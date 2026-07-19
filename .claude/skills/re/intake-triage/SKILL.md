---
name: re-intake-triage
description: Triage incoming source documents — classify by type, complexity, and extraction-readiness; emit routing recommendations.
metadata:
  canonical_name: re/intake-triage
  produces:
  - re/intake-triage/classifications.json
  - re/intake-triage/set-summary.json
  kind: capability
  exec: llm
---
# `re/intake-triage`

## When to Use

Use this skill when the user supplies a **mixed or non-trivial set of source documents** and the readiness of those documents for `re/extract-requirements` is uncertain. Typical positions:

- First action in a `re/` plan when the source set has ≥ 5 documents OR mixed types (RFPs, transcripts, prior specs, vendor responses, wireframes, emails).
- After a stakeholder hand-off where the user is unsure which documents are extraction-ready and which need clarification.
- As a re-run when new sources arrive mid-project and need classification before adding to the live set.

Skip this skill when the source set is small and uniform (≤ 3 well-structured documents of the same type — e.g. three signed-off functional specs). Going straight to `re/extract-requirements` is correct in that case.

This skill is the **triage** step; it does **not** extract requirements. Routing recommendations feed the planner's next-action choice (`extract-requirements`, `clarification-handler`, or "halt and request stakeholder input").

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.sources[]` — list of source paths (under `<sources-dir>/re/` or another mounted source root). At least one required.
- `parameters.readiness_thresholds` (optional) — override the default readiness bands. Phase 1 default: defined in §Methodology below.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary: IREB CPRE-FL §4 (Requirements Elicitation; document analysis as an elicitation technique). Full catalog + supplementary references: `docs/methodology/re-scope.md`. The skill is **mostly LLM judgment** — classification of natural-language documents is not deterministic — but with a deterministic post-pass that enforces the controlled vocabulary below.

### Per-document analysis

For each document in `sources[]`:

1. **Document type** — pick exactly one from the controlled vocabulary:
   - `rfp` — request for proposal, vendor-facing scoping document.
   - `functional-spec` — explicit functional requirements with shall/must/should statements.
   - `non-functional-spec` — quality attributes, NFRs, performance targets, compliance expectations.
   - `interview-transcript` — captured stakeholder dialogue, often unstructured.
   - `meeting-notes` — internal team discussion records, action items, decisions.
   - `email-thread` — informal correspondence about scope or clarifications.
   - `wireframe-or-mockup` — visual artifact (UI design, screen flow); requires companion interpretive notes.
   - `prior-version-spec` — superseded requirements or specifications from earlier iterations (brownfield baseline).
   - `business-context` — vision/strategy/objectives without implementable requirements.
   - `technical-context` — system inventory, integration map, architectural baseline (treated as scope context, not requirements source).
   - `other` — fallback when the document does not match any category above; surface in `notes`.

2. **Complexity score** — rate each of the four dimensions in `low | medium | high`:
   - `business_complexity` — number of distinct stakeholder roles, cross-domain concerns, regulatory scope.
   - `technical_complexity` — integration surface, performance/availability constraints, security posture.
   - `scope_complexity` — apparent project size, timeline pressure, feature count.
   - `structural_complexity` — document organization quality, length, cross-references, internal consistency.

3. **Extraction-readiness band** — single label per document:
   - `ready` — clear actor-action-outcome patterns; modal verbs are present; acceptance criteria or measurable outcomes are stated.
   - `needs-refinement` — general requirements present but lack precision; some defaults must be applied; modal verbs intermittent.
   - `needs-clarification` — high-level goals only; missing actors, missing acceptance criteria; significant ambiguity.
   - `not-a-requirements-source` — document is context, background, or a different artifact class entirely (e.g. business-context, technical-context, wireframe-without-notes).

4. **Gap-and-risk inventory** — short list of concrete gaps. Examples:
   - "Missing stakeholder names for the three approval workflows."
   - "Three distinct services referenced (`Auth`, `Catalog`, `Order`) without integration mode declared."
   - "Conflict: §3.2 says 'no offline support' while §5.4 says 'works on flaky connections'."
   - "Wireframes reference 'admin role' not present in the role table."

### Cross-document analysis (after per-document)

5. **Cross-references** — flag relationships between documents: continuations, conflicts, supersession, redundancy.
6. **Set-level coverage check** — given the document types present, identify high-value document types that are **missing**:
   - Functional content is present but no NFRs anywhere → flag.
   - Functional content is present but no stakeholder/role definition anywhere → flag.
   - Brownfield prior-version-spec present but no statement of which parts remain in scope → flag.

### Routing recommendation

For each document, emit one routing recommendation from the controlled vocabulary:

- `route-to-extract` — feed to `re/extract-requirements`.
- `route-to-clarification` — pass to `re/clarification-handler` first; document is referenced but content needs stakeholder input.
- `route-to-context` — keep as project context; do not feed to extraction.
- `route-to-stakeholder` — block until human input resolves the gap.
- `route-to-superseded` — mark as historical; out of scope for this run.

Plus a **set-level recommendation** for the planner:
- `proceed-to-extract` — at least one document is `ready` and gaps are recoverable downstream.
- `clarify-first` — every ready document is blocked on a cross-document conflict that extract cannot resolve.
- `halt-and-request-stakeholder-input` — set is too thin or ambiguous to extract from.

**Dispatch mode hint:** *heavy* on document-rich runs (≥ 10 docs); LLM judgment per document. Subagent dispatch with parallel replicas pays off when N independent documents partition cleanly.

## Outputs

| Output                          | Path                                                                  |
| ------------------------------- | --------------------------------------------------------------------- |
| Per-document classification     | `<run-dir>/re/intake-triage/classifications.json`            |
| Set-level metrics + routing     | `<run-dir>/re/intake-triage/set-summary.json`                |
| Human-readable summary          | `<run-dir>/re/intake-triage/summary.md`                      |

`classifications.json` shape:

```json
{
  "run_id": "...",
  "classified_at": "ISO-8601",
  "documents": [
    {
      "id": "DOC-0001",
      "path": "<sources-dir>/re/rfp-v2.pdf",
      "type": "rfp",
      "complexity": {
        "business_complexity": "medium",
        "technical_complexity": "high",
        "scope_complexity": "medium",
        "structural_complexity": "low"
      },
      "readiness": "needs-refinement",
      "gaps": ["..."],
      "routing": "route-to-extract",
      "evidence": "Section 4 contains 12 shall-statements; integration list incomplete in §6.",
      "confidence": "high" | "medium" | "low"
    }
  ],
  "cross_document_findings": [
    { "kind": "conflict" | "continuation" | "supersedes" | "redundancy",
      "between": ["DOC-0001", "DOC-0003"], "description": "..." }
  ]
}
```

`set-summary.json` shape:

```json
{
  "run_id": "...",
  "document_count": 7,
  "type_distribution": { "rfp": 1, "functional-spec": 2, "...": 0 },
  "readiness_distribution": { "ready": 3, "needs-refinement": 2, "needs-clarification": 1, "not-a-requirements-source": 1 },
  "missing_document_types_flagged": ["non-functional-spec", "stakeholder-role-definitions"],
  "set_level_recommendation": "proceed-to-extract" | "clarify-first" | "halt-and-request-stakeholder-input",
  "set_level_rationale": "..."
}
```

## Error Handling

- **Source missing** — fail with `{ error: "source_not_found", path }`. Do not partially-process other sources.
- **Empty source** — record document with `type: "other"`, `readiness: "not-a-requirements-source"`, `routing: "route-to-context"`, `notes: "empty source"`. Do not fail.
- **Encoding errors** — fall back to permissive UTF-8 read; record any replaced bytes in the document's `notes`.
- **Input cap exceeded** — fail with `{ error: "input_cap_exceeded" }` and recommend partition. Do not silently truncate.
- **Single-document run** — proceed normally, but note in `summary.md` that triage on a single source has limited cross-document signal.

The orchestrator's uniform retry policy (max 2 attempts) applies.

## Definition of Done

1. Every document in `sources[]` has been read end-to-end (no partial reads outside the input-cap path).
2. Every emitted classification has type, complexity (4 dimensions), readiness, gaps, routing, and confidence populated.
3. Every cross-document finding is supported by evidence from at least two named documents.
4. `set_level_recommendation` is consistent with the per-document distribution (at least one `ready` for `proceed-to-extract`).
5. `summary.md` is ≤ 200 words and lists: type distribution, readiness distribution, top three gaps, set-level recommendation.
6. The artifacts validate against the (Phase 1+) `IntakeClassificationSet` schema (authored when this skill ships).
