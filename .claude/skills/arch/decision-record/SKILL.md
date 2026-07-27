---
name: arch-decision-record
description: Author or update an Architecture Decision Record (ADR) for a non-trivial architectural choice.
metadata:
  canonical_name: arch/decision-record
  promotes_to: decisions
  kind: capability
  exec: llm
  standalone: true
  cost_class: heavy
---
# `arch/decision-record`

## When to Use

Use this skill at the **moment a decision is taken**, not as a final batch. Whenever the architecture work surfaces a genuine choice between viable alternatives — algorithm selection, sync vs. async boundary, build vs. buy, persistence engine, integration pattern, deployment topology — author one ADR that captures the choice, the alternatives considered, and the consequences.

Do **not** use this skill for:
- Mechanical, single-option choices (e.g. "we use HTTP for the REST API" when the requirement says REST API).
- Documenting *outcomes* of skill execution (those are the skill's normal output, not architectural decisions).
- Re-recording a prior ADR — supersession is a separate operation: the new ADR references the old one and updates its status.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.title` — short imperative title (e.g. "Use a single-writer queue for shipment events").
- `parameters.context` — paragraph explaining what forces are at play.
- `parameters.decision_drivers[]` — the design principles or constraints that resolve the choice. **At least 2.** A decision driven by a single principle is usually mechanical; surface as a clarification instead.
- `parameters.alternatives[]` — at least 2 viable alternatives, including the chosen one. Each: `name + one-line description + key tradeoff`.
- `parameters.chosen_alternative` — id/name of the chosen option (must match one in `alternatives[]`).
- `parameters.run_artifacts[]` (optional) — paths to artifacts that informed the decision (component set, fitness specs, etc.).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary: iSAQB CPSA-F §3 (Specifying and communicating SWA — architecture decisions). Full catalog + supplementary references (Michael Nygard's ADR format — public domain de-facto standard): `docs/methodology/arch-scope.md`. Sections in order: Title · Status · Context · Decision · Consequences. Optional sections per Phase 2 default: Alternatives Considered · Decision Drivers · References.

Procedure:

1. **Allocate the next ADR id.** ADRs in `<artifacts-dir>/<scope>/decisions/` are numbered sequentially. `arch/` ADRs use the prefix `ADR-arch-<NNN>`. Read the existing directory; allocate the next integer.
2. **Render the ADR** in Nygard format with these sections:
   - **Title** — `# ADR-arch-<NNN>: <title>`.
   - **Status** — `Draft` (default for fresh ADRs from this skill). Status transitions to `Accepted` via `arch/governance-check` or by an explicit governance run.
   - **Context** — the input `context` paragraph plus a brief enumeration of relevant constraints/forces drawn from `decision_drivers[]`.
   - **Decision** — one paragraph stating what was chosen, in active voice.
   - **Consequences** — three subsections: *Positive*, *Negative*, *Neutral*. Each lists one-line items derived from the chosen alternative's tradeoff. **Be honest about negatives.** A consequences section with no negatives is a tell; reject the ADR with a clarification.
   - **Alternatives Considered** — a short list mirroring `alternatives[]`. For each non-chosen option, include the *specific reason* it was rejected — pointing at the decision driver(s) it failed.
   - **References** — links to upstream artifacts in `run_artifacts[]`, plus any external standards cited.
3. **Cross-link.** If this ADR supersedes or is superseded by another, both ADRs name each other in their Status sections. The skill is responsible for updating the prior ADR's Status when superseding.
4. **Single-decision discipline.** One ADR captures one decision. If the input `title` or `context` describes multiple choices, surface a `clarifications_needed[]` rather than bundling. Bundled ADRs become unsearchable history.

**Dispatch mode hint:** *light*. The skill is structured authoring against a small input. Inline dispatch correct.

## Outputs

| Output           | Path                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| ADR markdown     | `<artifacts-dir>/arch/decisions/ADR-arch-<NNN>-<slugified-title>.md`                            |
| ADR registry     | `<artifacts-dir>/arch/decisions/registry.json` (updated; lists every ADR with status + summary) |

The ADR is written directly to `<artifacts-dir>/arch/decisions/`, not to a per-run output dir, because ADRs are project-scope artifacts that outlive any single run.

## Error Handling

- **Single alternative provided** — fail with `{ error: "single_alternative", suggestion: "ADRs require ≥ 2 viable alternatives. If the choice is forced, this is not an architectural decision; document it as a constraint instead." }`.
- **Single decision driver** — fail with `{ error: "single_driver" }`. Trivial decisions don't earn an ADR.
- **Title collision with existing ADR** — fail with `{ error: "title_collision", existing_id }`. Either supersede the existing one or pick a more specific title.
- **Status update on superseded ADR fails** — write the new ADR but flag a `defects[]` entry; do not silently leave the registry in an inconsistent state.

## Definition of Done

1. The new ADR exists at the allocated path with all five required Nygard sections populated.
2. `registry.json` reflects the new ADR with its status, title, and a one-line summary.
3. Any superseded ADR has its status updated and references the new one.
4. The Consequences section lists at least one negative consequence.
5. The Alternatives Considered section names the *specific decision driver* that rejected each non-chosen option.

## Standalone

Invoked without a plan: elicit the decision context interactively (title, options, drivers), default the output root sensibly, and emit the ADR directly — cross-scope consistency checks downgrade to advisory outside the envelope.
