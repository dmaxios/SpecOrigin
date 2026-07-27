---
name: sec-agentic-threat-model
description: Threat model for the agentic layer — prompt injection (direct and indirect), excessive agency, tool misuse, memory poisoning, sensitive-information disclosure — analysed against the agent topology and context architecture. Complements STRIDE, does not replace it.
metadata:
  canonical_name: sec/agentic-threat-model
  kind: capability
  exec: llm
  requires_aspects:
  - agent_runtime
  consumes:
  - arch/agent-topology/topology.json
  - arch/context-architecture/context.json
  produces:
  - sec/agentic-threat-model/agentic-threats.json
  promotes_to: agentic-threats
  cost_class: heavy
---
# `sec/agentic-threat-model`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Analyse the threats that arise because a model with tool authority reads untrusted content. Per agent and per context surface: what an attacker can inject, what the agent could then be made to do with its grants, and what control stops it.

Run **alongside** `sec/threat-model`, not instead of it — STRIDE still governs the conventional parts (service, store, transport, API). STRIDE has no decomposition for instructions arriving inside data, which is precisely the gap this skill fills. Not the access-control model (`sec/access-control-model` owns identity and permission); this skill consumes tool grants and reasons about their blast radius.

**Methodology** — primary: OWASP Top 10 for LLM Applications (vulnerability-class anchor, cite by item) + OWASP Agentic Security Initiative (agent-specific tactics) + MITRE ATLAS (technique-level citation). Full catalog: `docs/methodology/sec-scope.md` (OWASP-centered aggregate); overlay: `docs/methodology/promptware-overlay.md`. This is the best-anchored area of the promptware overlay — cite real item ids, not general concern.

## Prerequisites

- `parameters.output_dir`; topology + context architecture per declared consumes.
- Optional: `parameters.tech_profile_effective_path` (`sec.agentic-threat-model.frames` — the frame list is a floor, not a ceiling), `parameters.industry_profile_path`.

## Skill Execution

1. **Enumerate untrusted-content entry points** from the context architecture: every surface region carrying data rather than instruction, plus every tool result that re-enters a context. An entry point the context view did not declare is a finding against that view, recorded here.
2. **For each entry point × agent, walk the frames** — direct injection, indirect injection (via retrieved or fetched content), excessive agency, tool misuse, memory/index poisoning, sensitive-information disclosure. Cite the OWASP LLM item id per finding.
3. **Compute blast radius** from the agent's tool grants: what an attacker who fully controls this agent's output can cause, following delegation edges. State it as reachable *effects*, not as a severity adjective.
4. **Name the control per finding**, and classify it honestly: **structural** (separation by construction, grant removal, human approval on the irreversible step) or **mitigating** (filtering, instruction hardening, output validation). Mitigating controls reduce likelihood; they do not close the class. A finding whose only control is instruction hardening remains open.
5. **Check grant monotonicity and depth** against the topology — an escalation path down a delegation chain is a finding here even when the topology declared it, because the topology's own check may have been waived.
6. **Record residual risk** per finding: what remains after the named control, and who accepted it.

## Outputs

| Artifact | Path |
|---|---|
| `AgenticThreatModel` (entry points, findings per frame with OWASP ids, blast radius, controls classified structural/mitigating, residual risk) | `<run-dir>/sec/agentic-threat-model/agentic-threats.json` |

## Error Handling

Missing topology or context architecture → structured error; this skill cannot infer either, and inventing them would produce a threat model of a system that does not exist. An entry point with no declared control is **not** an error — it is a finding with an empty control set, which is the honest output. A finding recorded as closed by a mitigating-only control is a hard fail: reclassify or leave it open.

## Definition of Done

Every untrusted entry point is walked against every frame; every finding cites an OWASP LLM item id, states its blast radius as reachable effects, and names a control classified structural or mitigating; residual risk is recorded per finding; grant monotonicity across delegation edges is verified.
