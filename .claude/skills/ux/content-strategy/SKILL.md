---
name: ux-content-strategy
description: Specify the project's content strategy — voice, tone, terminology, microcopy patterns, error-message style, empty-state language — derived from personas + IA + accessibility constraints.
metadata:
  canonical_name: ux/content-strategy
  produces:
  - ux/content-strategy/content-strategy.json
  - ux/content-strategy/microcopy.json
  - ux/content-strategy/terminology.json
  promotes_to: content-strategy
  kind: capability
  exec: llm
---
# `ux/content-strategy`

## When to Use

Use this skill to author the project's `ContentStrategy` — the canonical voice / tone / microcopy / terminology guide consumed by every UI surface. Targets: error messages, empty states, button labels, form field hints, onboarding copy, confirmation prompts, success notifications, loading messages, accessibility labels.

Position: after `ux/personas` + `ux/information-architecture` + `ux/accessibility-spec` + `arch/error-catalog`. Consumed by `dev/emit-view`, `dev/emit-ui` (Wave B; copy-replaces placeholders in emitted UI code), `ux/render-mockups` (refines rendered wireframes from low-fi placeholders to copy-realistic), and `qa/test-cases` (UI assertions on copy).

Why it exists: today copy is invented per page — error messages, empty states, button verbs all vary across the surface. For users this looks unprofessional; for AI-assisted UI generation it means each emit-view subagent invents its own microcopy from prompt context. A central strategy gives every emit-view skill a copy reference.

Skip this skill (or emit a minimal strategy) for data-heavy / B2B-internal projects where consistent copy is lower-priority than feature completeness.

## Prerequisites

- `parameters.run_id`
- `parameters.personas_path` — `PersonaSet` (voice tone calibrated to primary persona's literacy + domain familiarity)
- `parameters.ia_path` — `InformationArchitecture` (labeling system informs terminology consistency)
- `parameters.accessibility_path` — `AccessibilitySpec` (WCAG 2.1 plain-language requirements)
- `parameters.error_catalog_path` (optional) — `ErrorCatalog` (provides default error messages that content strategy may refine for UX)

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary references: UXQB CPUX-F microcopy patterns; *Nicely Said* (Boomgaarden, Kissane); Mailchimp Content Style Guide patterns (publicly published); plain-language principles per the Plain Writing Act / WCAG 2.1 Success Criterion 3.1.5; *Conversational Design* (Hoober). Full catalog: `docs/methodology/ux-scope.md`.

Procedure:

1. **Define voice and tone:**
   - `voice` — the *consistent* personality (formal vs casual; reserved vs playful; direct vs verbose). Voice is stable across the product.
   - `tone` — the *situational* register that flexes with context (celebratory in success, empathetic in error, instructive in onboarding, urgent in security warnings). Tone shifts; voice doesn't.
   - Reading-grade-level target — set per persona's literacy level; typical SaaS target is 8th–10th grade (US Flesch-Kincaid).
2. **Terminology dictionary.** For each domain concept, pick one canonical term + acceptable synonyms + forbidden alternatives:
   - Example: `{ canonical: "Cart", synonyms: ["Shopping cart"], forbidden: ["Basket", "Bag", "Items list"] }`
   - Derive from `ux/information-architecture`'s `labeling_system` + entity names from `data-model.json`
   - Sensitivity: surface entries where the canonical term differs from the persona's natural language (e.g. lawyers say "matter"; the IA may say "case" — pick one with rationale)
3. **Microcopy patterns** — templated copy per UI scenario:
   - **Buttons** — verb-first imperatives (`Place order`, not `Order placement`)
   - **Form-field hints** — describe the expected input format
   - **Error messages** — say what's wrong + what to do; never blame the user; cite `error-catalog` codes when present
   - **Empty states** — explain *why* it's empty + offer next action
   - **Confirmation prompts** — clearly identify destructive vs reversible actions
   - **Loading messages** — set expectation; use only when latency > 1 second
   - **Success notifications** — past-tense confirmations
4. **Accessibility-aligned copy:**
   - Plain language (WCAG 3.1.5)
   - No idioms or culture-specific references for international audiences
   - Spelled-out abbreviations on first use
   - Alt text patterns for images
   - Aria-label patterns for icon-only buttons
5. **Internationalization readiness:**
   - Declare locale strategy (`en-US default + EU locales by year-end`, etc.)
   - Flag copy that's hard to translate (idioms, puns, culture-specific)
6. **Forbidden patterns** — copy anti-patterns the project explicitly rejects:
   - Marketing-speak in user-facing copy (`Synergize your workflow!`)
   - Apologetic error messages without action (`Oops, something went wrong!`)
   - Gendered defaults (`He/she` instead of `they`)

**Dispatch mode hint:** *light*. Pure synthesis from existing inputs.

## Outputs

| Output            | Path                                                                |
| ----------------- | ------------------------------------------------------------------- |
| Content strategy  | `<run-dir>/ux/content-strategy/content-strategy.json`     |
| Microcopy library | `<run-dir>/ux/content-strategy/microcopy.json`            |
| Terminology       | `<run-dir>/ux/content-strategy/terminology.json`          |
| Summary           | `<run-dir>/ux/content-strategy/summary.md`                |

`content-strategy.json` shape:

```json
{
  "run_id": "...",
  "voice": {
    "personality_traits": ["clear", "direct", "respectful"],
    "stylistic_axes": { "formality": "neutral", "verbosity": "concise", "humor": "subtle-only-in-success" }
  },
  "tone_register_per_context": {
    "success": "celebratory-light",
    "error": "empathetic-with-action",
    "warning-security": "direct-urgent",
    "onboarding": "instructive-encouraging",
    "destructive-confirm": "neutral-explicit"
  },
  "reading_grade_target": "Flesch-Kincaid 8-10",
  "forbidden_patterns": [
    "marketing-speak in user-facing copy",
    "apologetic error messages without action",
    "gendered defaults"
  ],
  "i18n_strategy": "en-US default; en-GB / de-DE / fr-FR planned"
}
```

`microcopy.json` shape: `{ buttons: [...], error_messages: [...], empty_states: [...], confirmations: [...], loading_messages: [...] }` — each entry has `scenario`, `template`, `notes`, optional `linked_error_code`.

`terminology.json` shape: `{ entries: [{ canonical, synonyms, forbidden, rationale, scope }] }`.

`summary.md` is ≤ 150 words: voice summary; tone-register count; microcopy-pattern count; terminology entry count; i18n-readiness flag.

## Error Handling

- **Inputs missing** — fail.
- **Terminology entry conflicts with `ia.labeling_system`** — emit with `clarifications_needed[]` (pick one canonical or document the divergence rationale).
- **Microcopy pattern references unknown error code** — emit but flag.

## Definition of Done

1. Voice + tone-register-per-context populated.
2. Reading-grade target set.
3. Terminology dictionary covers every entity in `data-model.json` + every IA `labeling_system` term.
4. Microcopy patterns cover the 6 minimum scenarios (buttons, errors, empty states, confirmations, loading, success).
5. Forbidden-patterns list populated (avoid drift over time).
6. `content-strategy.json` validates against the (Phase 2+) `ContentStrategy` schema.
7. WCAG 3.1.5 plain-language target declared.

## Downstream consumers

- `dev/emit-view` (Wave B) — uses microcopy + terminology for view-level copy
- `dev/emit-ui` (Wave B) — applies microcopy patterns to button labels + form hints + error displays
- `ux/render-mockups` — refines rendered wireframe placeholder copy to strategy-conformant copy
- `qa/test-cases` — UI assertions check copy matches strategy (not just contains keyword)
- Future bridge skill `ux/render-style-guide` (Wave A addendum) — renders content strategy as a designer-friendly HTML reference
