---
name: ux-motion-spec
description: Motion/animation specification — transition and micro-interaction definitions (trigger, duration, easing, choreography) bound to design-system tokens and interaction states, with reduced-motion fallbacks throughout. Specification only; implementation lands via the dev emit family.
metadata:
  canonical_name: ux/motion-spec
  kind: capability
  exec: llm
  standalone: true
  consumes:
  - ux/interaction-design/interactions.json
  - ux/design-system/design-system.json
  produces:
  - ux/motion-spec/motion-spec.json
  promotes_to: motion
---
# `ux/motion-spec`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

When interactions carry state transitions worth animating: specify motion per transition — trigger, duration, easing, choreography (what moves, in what order), and the interaction state it communicates — expressed against the design system's tokens (motion tokens added here if the system lacks them). Every entry carries a `prefers-reduced-motion` fallback; motion that communicates nothing is explicitly omitted, not decorated. Static state styling stays `ux/design-system`; interaction semantics stay `ux/interaction-design`.

## Prerequisites

- `parameters.output_dir`; interactions + design system per declared consumes.
- Optional: `parameters.brand_motion_refs[]` (existing brand motion language to honor).

## Skill Execution

1. From the interaction set: identify transitions where motion carries meaning (state change, spatial orientation, feedback); record the rejected rest as no-motion decisions with reason.
2. Per motion entry: trigger, duration, easing, choreography, communicated state, design-system token binding (proposing motion tokens where absent), reduced-motion fallback.
3. Consistency pass: shared easing/duration scale across entries; accessibility check — nothing essential communicated by motion alone.

## Outputs

| Artifact | Path |
|---|---|
| `MotionSpec` (motion entries, token bindings, no-motion decisions, reduced-motion fallbacks) | `<run-dir>/ux/motion-spec/motion-spec.json` |

## Error Handling

No animatable transitions in the interaction set → an honest empty spec with the no-motion decision list — that IS the deliverable. Missing motion tokens are proposed, never silently invented outside the token scale.

## Definition of Done

Every meaningful transition specified or listed as a no-motion decision; every entry token-bound with a reduced-motion fallback; duration/easing scale consistent.

## Standalone

Invoked without a plan: ask for the screens/interactions in scope and any brand motion language, specify against an elicited token scale; advisory outside the envelope.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
