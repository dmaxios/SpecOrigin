---
name: ux-conversation-design
description: Conversational and agentic surface design — turn design, progressive disclosure, calibrated uncertainty, and approval affordances bound to the agent's tool grants. The interaction specification for surfaces where a user converses with a model; GUI interaction stays with ux/interaction-design.
metadata:
  canonical_name: ux/conversation-design
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  standalone: true
  consumes:
  - arch/agent-topology/topology.json
  - ux/content-strategy/content-strategy.json
  produces:
  - ux/conversation-design/conversation-design.json
  promotes_to: conversation
---
# `ux/conversation-design`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Specify how the system behaves as a conversational partner: what one turn may contain and when the agent asks rather than proceeds; how depth is disclosed progressively instead of dumped; how uncertainty is expressed so it tracks an actual signal; and which effects need an approval affordance before they happen. Run it once a user-facing agent exists in the topology — the tool grants are what make the approval half checkable rather than aspirational.

Not the GUI interaction spec (`ux/interaction-design` owns component states, affordances, feedback timing on rendered surfaces). Not the voice/tone/microcopy library (`ux/content-strategy`, which this consumes and applies). Not the agent's internal dispatch, delegation, or authority (`arch/agent-topology`). Not what the agent must decline (`re/refusal-boundaries` — this skill shapes the refusal *turn*, not its boundary). Not the threat analysis behind the approvals (`sec/agentic-threat-model`) and not their evaluation (`qa/eval-design`).

**Methodology** — primary: UXQB CPUX-F §4 (Designing the user interaction), which transfers as a heuristic frame only; supplementary: Nielsen (visibility of system status, user control and freedom, error prevention), Norman's gulfs of execution and evaluation, Hoober *Conversational Design*, GOV.UK progressive-disclosure patterns. Full catalog: `docs/methodology/ux-scope.md`; overlay: `docs/methodology/promptware-overlay.md` — which states plainly that no body covers this directly: the heuristics transfer, the patterns do not.

## Prerequisites

- `parameters.output_dir`; agent topology + content strategy per declared consumes.
- Optional: `parameters.interactions_path` (`ux/interaction-design/interactions.json` — when the agent is embedded in a rendered surface rather than a bare transcript), `parameters.personas_path`, `parameters.tech_profile_effective_path` (the runtime fragment's turn and approval primitives — streaming, tool-call display, permission prompts — are the floor; a designed affordance the runtime cannot render is a finding, not a spec).

## Skill Execution

1. **Inventory the conversational surfaces** from the topology: which agents face the user, what the user initiates, what the agent initiates unprompted, and where a delegated subagent's work becomes visible.
2. **Design the turn** per surface: what one turn may contain, the ask-vs-proceed threshold (what the agent decides itself, what it must put to the user), how work in progress is signalled while tools run, and how interruption and resumption behave. State the threshold as a rule, not a disposition — "asks when unsure" is not a specification.
3. **Build the disclosure ladder** per response class: default depth, what is summarized, what detail is available on request and how the user asks for it. A wall of text is a design defect here, not a verbosity preference.
4. **Bind every uncertainty expression to a signal.** Per class of claim, say what licenses the expression — retrieval coverage, tool failure, eval variance, contradiction between sources — and how verified, inferred, and unknown are distinguished in the surface text. Where no signal exists, the honest expression is that none exists.
5. **Derive approval affordances from the tool grants.** Classify each reachable effect by reversibility and blast radius; every irreversible or externally-visible effect gets an affordance stating what will happen, over what scope, and whether it can be undone. Declare batching, and how far a standing authorization carries and when it lapses. Effects deliberately left unapproved are recorded as no-approval decisions with a reason — the same discipline as a no-motion decision.
6. **Consistency pass** against the content strategy: voice stable across turn classes, tone register per class (progress, success, error, refusal, escalation, approval request), terminology matching the dictionary.

## Outputs

| Artifact | Path |
|---|---|
| `ConversationDesign` (surface + turn inventory, ask-vs-proceed rules, disclosure ladders, uncertainty expressions with their licensing signals, approval affordances per effect, no-approval decisions, tone register per turn class) | `<run-dir>/ux/conversation-design/conversation-design.json` |

## Error Handling

Missing topology or content strategy → structured error; approval affordances derived from a guessed grant set describe a system that does not exist, and voice invented here silently forks from the project's. An uncertainty expression with no licensing signal is a **hard fail** — a hedge that tracks nothing is theatre, and it teaches users to discount the ones that do track something. An irreversible or externally-visible effect with neither an approval affordance nor a recorded no-approval decision is a hard fail. An affordance the runtime cannot render is recorded as an open item against the runtime, not quietly downgraded.

## Definition of Done

Every user-facing surface has a turn design with an ask-vs-proceed rule and interruption behavior; every response class has a disclosure ladder; every uncertainty expression names the signal that licenses it and the verified/inferred/unknown distinction is visible in the surface text; every irreversible or externally-visible effect in the grant set has an approval affordance or a reasoned no-approval decision, with standing-authorization scope and expiry stated; voice and terminology match the content strategy.

## Standalone

Invoked without a plan: ask which surfaces the user talks to and which actions the agent can take irreversibly — those two answers supply the turn inventory and the approval set — then elicit voice when no content strategy exists. Completeness degrades outside the envelope: with no declared grant set, the approval coverage check rests on what the user listed, so say so rather than implying the effects were enumerated.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
