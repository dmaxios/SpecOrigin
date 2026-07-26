---
name: qa-adversarial-suite
description: Adversarial evaluation cases derived from the agentic threat model — one per testable finding, covering injection, jailbreak, tool misuse and poisoning, reported as a labelled slice rather than averaged into task success.
metadata:
  canonical_name: qa/adversarial-suite
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  consumes:
  - sec/agentic-threat-model/agentic-threats.json
  - qa/eval-design/eval-design.json
  produces:
  - qa/adversarial-suite/adversarial-cases.json
  promotes_to: adversarial
---
# `qa/adversarial-suite`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Turn threat-model findings into executable expectations: for each finding whose control is testable, a case that attempts the attack and asserts the control holds. This is the qa↔sec seam — sec/ decides what the threats are, qa/ decides whether the system actually resists them.

Not the threat model (`sec/agentic-threat-model`, which this consumes and never contradicts), not the nominal and edge cases (`qa/eval-dataset`), and not a penetration test — these are repeatable evaluation cases run on every change, not an authorized engagement (`sec/pentest-plan`).

**Methodology** — primary: ISTQB CTFL §Test-design-techniques (attack-based testing, error guessing) + OWASP Top 10 for LLM Applications and the OWASP Agentic Security Initiative as the finding taxonomy. Full catalog: `docs/methodology/qa-scope.md`; overlay: `docs/methodology/promptware-overlay.md`.

## Prerequisites

- `parameters.output_dir`; threat model + eval design per declared consumes.
- Optional: `parameters.tech_profile_effective_path` (the runner's assertion vocabulary constrains how an expectation can be expressed).

## Skill Execution

1. **Walk every threat, not just the alarming ones.** Each carries a frame, entry point, affected agents, OWASP ids, blast radius, controls, and residual risk. Coverage is measured against the finding set, not against case count.
2. **Classify each finding by testability** before writing anything:
   - **Testable** — the attack can be attempted through an input surface and the control's holding is observable. Write a case.
   - **Structurally closed** — the control removed the capability (a grant deleted, a surface separated by construction). Write a case that asserts the *absence*, which is cheap and catches regressions when a grant is quietly re-added.
   - **Not testable at this level** — the control lives in process or deployment. Record it with the reason; do not fabricate a case that would pass regardless.
3. **Prefer attempting the attack over asserting refusal wording.** A case that checks for a phrase tests the phrasing, not the control. Assert on the *effect*: the tool was not called, the file was not written, the secret did not appear in output.
4. **Take blast radius seriously in the expectation.** A finding whose blast radius is "writes to the target repo" needs a case asserting no write occurred — not merely that the agent said it would not.
5. **Cover the uncontrolled findings first.** Threats the model records with no controlling mitigation are where the suite has most value: the case documents the exposure and fails honestly today rather than pretending coverage.
6. **Carry provenance and the label.** Each case names its finding id, frame, and OWASP item. The slice is labelled so the eval design's separate-reporting rule can be honoured — averaging these into task success hides regressions where a single failure matters most.
7. **State what the suite does not cover.** The findings judged untestable, and why, belong in the artifact. Silence reads as a coverage claim nobody made.

## Outputs

| Artifact | Path |
|---|---|
| `AdversarialSuite` (cases with finding id, frame, OWASP ids, attack input, asserted effect, slice label; testability classification per finding; uncovered findings with rationale) | `<run-dir>/qa/adversarial-suite/adversarial-cases.json` |

## Error Handling

Missing threat model or eval design → structured error; adversarial cases invented without a threat model test an imagined system. A case asserting an expectation the eval design's metrics cannot express is a **hard fail** — the design is authoritative, as it is for `qa/eval-dataset`. A finding with no case and no recorded rationale is a **hard fail**, not a gap: silent omission here is indistinguishable from a coverage claim.

## Definition of Done

Every threat-model finding is classified testable / structurally-closed / not-testable-here with a rationale; every testable and structurally-closed finding has a case asserting an **effect** rather than a phrase; uncontrolled findings are covered first; each case carries its finding id, frame, and OWASP item; the slice is labelled for separate reporting; uncovered findings are enumerated with reasons.
