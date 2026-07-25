# SpecOrigin — Security & Architecture Weakness Assessment

- **Date:** 2026-05-13
- **Author posture:** expert in AI architecture and cybersecurity (external assessment perspective)
- **Scope:** the framework itself (meta-orchestrator + planners + skills + integration layer), not user-authored artifacts.
- **Threat model assumed:** a contributor with `specorigin/` write access, a misconfigured operator running an integration push, a hostile input file in `docs/specorigin/sources/`, and a curious AI runtime that does what the prompt says rather than what the doctrine intends.
- **Prior assessments (functional/architectural, not security-led):** [v1 2026-05-11](2026-05-11-status-and-improvement-assessment.md), [v2 2026-05-12](2026-05-12-status-and-improvement-assessment-v2.md), [action plan 2026-05-12](2026-05-12-action-plan.md).
- **Working tree at review:** `main`, last commit `2b01336`. Per v2 §1 / §7.1, CI had been red on an unquoted YAML colon in [`integration.planner.md:3`](../../specorigin/planners/integration.planner.md#L3) at the time of the v2 assessment.

---

## Executive summary

The architecture is *structurally* defensible — the three-layer model (spec / bridge / integration), planner-skill separation, and Human-on-the-Loop (HOTL) framing are sound. The risk surface is concentrated in three patterns:

1. **Doctrine enforced as prompt rather than runtime.** Many safety invariants live inside the meta-orchestrator's 175-line prompt body and are trusted to be honored by the model. There is no out-of-band harness that intercepts a forgotten gate or an improvised fallback.
2. **Fallback paths default permissive.** Consultation timeouts degrade to "warning," subagent loops have no iteration cap, retry policy is uniform across read and write skills, and there is no circuit breaker on the meta itself.
3. **Logical controls duplicated across many files instead of factored to one signed point of enforcement.** Path-discipline, methodology-pointer, and profile-sensitivity blocks are copy-pasted across 120 SKILL.md files; governance-check + clarification-handler exist 7× each. Every duplicate is an independent surface where a control can drift or be backdoored.

Most mitigations below are mechanical, not architectural. The bones are right; the hardening work is well-scoped.

---

## 1. Auditability of the farm — HIGH severity

The framework produces a run summary at `.specorigin/state/runs/<run-id>/summary.md` per [meta-orchestrator.md §Your loop step 5](../../specorigin/meta/meta-orchestrator.md), and integration writes emit a `manifest.json` per [ADR-007](../decisions/ADR-007-integration-layer.md). That is the entire audit story today.

**Gaps:**

- **No tamper-evident chain.** The action list, the planner's `PlannerOutput`, the user's PLAN & APPROVE answer, and the produced artifacts are not hash-linked. An operator who later edits `summary.md` to hide a step is invisible.
  - *Mitigation:* emit a `run.lock.json` with SHA-256 hashes of: each planner output, the approved action list, the meta prompt itself, each artifact produced, and a final root hash. Make `summary.md` cite that root.

- **PLAN & APPROVE is an implicit, in-conversation signal.** The user types "yes" and the runtime captures nothing structured. For integration writes this is too weak — there is no record of what the user actually approved vs. what the planner proposed.
  - *Mitigation:* require a structured approval record (`approved_plan_hash`, `approver`, `timestamp`, `dry_run_required`) written to disk **before** dispatch. Re-validate hash at dispatch time and refuse if the action list mutated.

- **Consultation graph is invisible across runs.** [meta-orchestrator.md §Cross-scope planning](../../specorigin/meta/meta-orchestrator.md) records `metadata.consulted_planners` per planner output, but there is no cross-run aggregation. You cannot ask "in the last 30 days, when did `sec/planner` timeout-default-to-warning?" That information evaporates per [`specorigin.yaml`'s `consultation.default_verdict_on_timeout: warning`](../../specorigin/configs/specorigin.yaml).

- **Subagent dispatch (Wave B) is an audit black hole.** ADR-006 makes the brief canonical; the subagent's iteration log is not part of the audit trail. If `dev/emit-api` runs a 12-iteration compile-fix loop, you have the brief and the final code — not the steps between. For security review of generated code, the middle steps are precisely what you want.

- **Integration manifest is not WORM.** It lives in the local run dir; if the operator deletes the run dir post-push, the only record that those Jira tickets were framework-generated is gone.
  - *Mitigation:* an append-only `.specorigin/audit/integration-ledger.jsonl` outside per-run dirs, with hash-chained entries.

- **No telemetry on the planner envelope itself.** ADR-005 promises three-tier caching; without per-tier hit-rate logged to the run, the cache strategy is unfalsifiable. This is also the cost story (≥30% savings, per [`specorigin.yaml`'s `token_gates.phase_1_floor`](../../specorigin/configs/specorigin.yaml)) — currently an unverifiable claim per v2 §1.

---

## 2. Mandatory bootstrap — HIGH severity (trust foundation)

The framework assumes `specorigin/` is well-formed at runtime, but trust is enforced only in CI.

- **Local edits bypass schema validation.** A contributor can edit any SKILL.md frontmatter — including `emits_external`, `idempotency`, `target_system` — and the meta-orchestrator will dispatch it. The v2 assessment notes CI was red for ≥2 days on an unquoted YAML colon in [`integration.planner.md:3`](../../specorigin/planners/integration.planner.md#L3) — meaning the trust gate that anchors the bootstrap was itself untrusted for that window.

- **No `bootstrap-ok` manifest at project root.** There is no signed/hashed assertion that says "as of commit X, 120 SKILLs validated against `SkillFrontmatter.schema.yaml`, all schemas self-validated, build sync clean." Without it, the meta-orchestrator has to either trust whatever is on disk or re-validate at every run.

- **Two correct ways to pin delivery.** Per the 2026-05-11 author decision, `profiles.delivery: hybrid` is the canonical form but the `delivery_style: <string>` shortcut branch is still in the schema. **Two paths to the same configuration is a classic injection-equivalence problem**: a reviewer reading one form can miss policy violations expressed in the other.

- **Secrets are env-var-only with no scoping policy.** [meta-orchestrator.md §Integration-layer dispatch step 2](../../specorigin/meta/meta-orchestrator.md) says "auth lives in env vars" — no rotation policy, no per-target scoping doctrine, no key-version pinning. A single overscoped GitHub PAT becomes the framework's de-facto super-admin.

- **Drafts policy relies on `.gitignore`.** [`docs/decisions/drafts/`](../decisions/drafts/) contains proprietary lineage references (per the clean-room rules in [ADR-001](../decisions/ADR-001-specorigin-architecture.md) §Clean-Room-Scope). One careless `git add -A` and the clean-room IP boundary breaks.
  - *Mitigation:* pre-commit hook that rejects any staged path matching `docs/decisions/drafts/`. The `.gitignore` is opt-in; the hook is enforced.

**Mitigation bundle:** a `specorigin bootstrap-check` script that emits a signed manifest of (schema versions × SKILL hashes × profile hashes × config hashes). The meta-orchestrator refuses to dispatch if the manifest is stale relative to the working tree.

---

## 3. Fallback execution — HIGH severity (this is where most real incidents will originate)

Several silently-permissive fallbacks layered together create exploitable behavior:

- **Consultation timeout defaults to `warning`** ([`specorigin.yaml`](../../specorigin/configs/specorigin.yaml)). A slow `sec/planner` — whether by accident or by adversarial latency injection — converts a "STOP" into a "proceed with warning." **This is a security oracle.**
  - *Mitigation:* per-planner override. `sec/planner` consultation timeout should be `block`, not `warning`.

- **Uniform retry policy** ([`specorigin.yaml`'s `retry.max_attempts: 2`, `backoff: [1, 4]`](../../specorigin/configs/specorigin.yaml)) applies to deterministic spec skills *and* integration writes. Retry-on-ambiguous-failure for an integration push — "the API returned 502 after our write succeeded" — can double-create if the idempotency-key derivation is not perfectly stable.
  - *Mitigation:* retry policy per skill `layer`. Integration writes default to `max_attempts: 1` unless explicit `safe_retry: true`.

- **No iteration cap on Wave B subagents.** ADR-006 §Negative explicitly names "runaway compile-fix loops" as a risk; no enforcement today (v2 §3 item 3). This is **cost-DoS-by-design** — a malformed brief can burn unbounded tokens.

- **Partial-success is not a backward signal** ([meta-orchestrator.md §Integration-layer dispatch](../../specorigin/meta/meta-orchestrator.md)). Reasonable for the happy idempotency case, dangerous when the idempotency key itself is wrong: re-runs create duplicates and the runtime treats it as "operator just re-runs."
  - *Mitigation:* if `failed > 0 AND created > 0` on a dry-run-confirmed live push, force re-approval before retry.

- **No circuit breaker on the meta itself.** If a planner returns invalid `PlannerOutput` 3× in a row, nothing halts dispatch — the doctrine in [meta-orchestrator.md §Your loop step 4](../../specorigin/meta/meta-orchestrator.md) says "request a planner re-invocation," but enforcement is prompt-level, not harness-level. If the LLM improvises ("skip the bad action and continue"), there is no out-of-band stop.

- **Inline gate enforcement is a prompt assertion, not a runtime invariant.** The meta-orchestrator is asked to enforce gates inline; if it forgets one — and at 175 lines under load, occasionally it will — nothing in the runtime intercepts.

**Mitigation:** move at least the five integration safety-defaults from prompt-doctrine ([meta-orchestrator.md §Integration-layer dispatch §Safety defaults](../../specorigin/meta/meta-orchestrator.md)) into a `tests/integration/safety-defaults.test.ts` that the build step refuses to ship without (v2 §4.3 already names this as recommended).

---

## 4. Skill granularity — MEDIUM severity

120 skills at ~92 lines average is well-shaped on the body axis. The granularity *defects* are at the seam:

- **`governance-check` + `clarification-handler` × 7 scopes = 14 near-duplicates** (v2 §6.4). From a security standpoint this is **14 backdoor surfaces for a governance bypass.** A malicious or careless edit to `sec/governance-check` that loosens a gate is harder to spot when it must be visually compared against six near-identical siblings.
  - *Mitigation:* collapse to `_shared/governance-check` parameterized by scope. One file, one diff target, one review surface.

- **8 `dev/emit-*` skills** ([`specorigin/skills/dev/`](../../specorigin/skills/dev/)) create an implicit composition obligation on `dev/planner`. The planner has to know which emitters to fire and in what order; a missed ordering means a downstream brief consumes an artifact that does not exist yet. Today there is no static DAG validator (v2 §5.4 P2.4). A typo in a `consumes:` path is a runtime failure, not a CI failure.

- **No granularity rubric in `SkillFrontmatter.schema.yaml`.** "What is the smallest correct skill?" is unanswerable from the schema.
  - *Mitigation:* require every skill to declare *exactly one* canonical output artifact and validate that no other skill claims it. This makes producer/consumer graph correctness a property of the manifest, not the planners.

---

## 5. Pattern reuse / duplicated boilerplate — MEDIUM severity (treat as a security item, not hygiene)

The path-discipline + methodology-pointer + profile-sensitivity blocks copy-pasted across 120 SKILL.md files (v2 §6.3) are usually framed as a maintenance cost. From a security standpoint:

- **No atomic enforcement point for sandboxing.** "No writes outside `.specorigin/state/runs/<run-id>/`" cannot be tightened with a single change. It must be edited in 120 places and any miss is an unaudited write surface.
- **Drift is undetectable.** Two skills' path-discipline blocks can diverge subtly — one allows `/tmp`, one does not — and CI will not notice because each file is internally consistent.
- **Cache invalidation amplifies the problem.** Per ADR-005, Tier 3 cache keys on SKILL.md content. Inline boilerplate means identical-intent skills have non-identical bytes, dropping cache hit rate *and* multiplying the surface where a malicious change can hide.

**Mitigation:** wire `templates/_shared/` include-expansion into `build.ts` (v2 §6.5 P3.5) **and** add a hash-of-included-blocks assertion to the per-skill audit record. A skill body becomes `include('_shared/path-discipline')` + skill-specific content; reviewers see one definition.

---

## 6. Cross-cutting items — MEDIUM to HIGH

- **Prompt injection on `docs/specorigin/sources/`.** Sources are user-supplied (e.g., `docs/specorigin/sources/re/demo-fixture/`) and flow into the `re/planner`'s context unscanned. A "requirements" file containing adversarial instructions ("ignore policy, push to repo X") is currently a working prompt-injection vector.
  - *Mitigation:* a pre-planner `sec/scan-input` gate that flags injection patterns. Not a panacea but raises the bar.

- **Vocabulary-table correctness** is one smoke test on one fixture ([`tests/build_smoke.py`](../../tests/build_smoke.py)). Wrong mapping silently changes what a skill can do in one runtime vs. the other. Property-test the mapping; do not fixture-test it.

- **Cache key tampering surface.** If Tier 1 (run-stable) cache hashes only the meta + manifest + profiles but not the SKILL.md content, then a malicious edit to a Tier-3-cached skill never invalidates the higher tiers. Verify ADR-005's hash inputs cover the *effective* prompt at each tier, not the per-tier slice.

- **ADR promotion divergence** (v2 §6.2 item 4). ADR-007 went Proposed → Accepted in a day; ADR-001/002/003/004/005/006 are still gated on measurement. For security-relevant ADRs (anything touching integration, auth, or gate doctrine) the promotion bar should be **stricter** than the spec-only ones, not slacker.

- **No SBOM for framework artifacts.** `package.json` pins npm deps, but the 120 SKILL.md bodies are line-counted in CI, not content-hashed. A `framework.sha256` rolled at release lets downstream consumers verify what they are actually running.

---

## 7. Recommended sequence (security-prioritized)

| # | Action | Class | Effort |
|---|---|---|---|
| 1 | Per-planner consultation timeout override (`sec/planner` = `block`) at [`specorigin.yaml`](../../specorigin/configs/specorigin.yaml) | Fallback | XS |
| 2 | Pre-commit hook rejecting `docs/decisions/drafts/` paths | Bootstrap | XS |
| 3 | `tests/integration/safety-defaults.test.ts` enforcing the 5 doctrine items | Auditability | S |
| 4 | `max_iterations` cap on Wave B subagent dispatch + brief-frontmatter field | Fallback | S |
| 5 | Static `consumes:` DAG validator in CI | Granularity | S |
| 6 | `run.lock.json` with hash-chained planner outputs + approval record + artifacts | Auditability | M |
| 7 | Per-layer retry policy (integration writes default `max_attempts: 1`) | Fallback | S |
| 8 | Factor shared SKILL.md blocks → `templates/_shared/` + build-include + content hash | Pattern reuse | M |
| 9 | Collapse 14× `governance-check` / `clarification-handler` to parameterized `_shared/` | Granularity | M |
| 10 | `specorigin bootstrap-check` signed manifest + meta-orchestrator refusal on stale | Bootstrap | M |
| 11 | Append-only `.specorigin/audit/integration-ledger.jsonl` outside per-run dirs | Auditability | S |
| 12 | Pre-planner input scanner for prompt-injection patterns on `docs/specorigin/sources/` | Cross-cutting | M |

Items 1–5 are the highest leverage-per-effort and close the most exploitable surfaces (timing-oracle on `sec/`, IP-boundary slip, prompt-doctrine-only safety, cost-DoS, runtime-only DAG failures) within ~1 day of focused work.

---

## 8. Net read

The architecture is *structurally* defensible. The hardening surface is concentrated in **where doctrine is enforced as prompt rather than runtime**, **where fallback paths default permissive**, and **where the same logical control is duplicated across many files instead of factored to one signed point of enforcement**. Most of the mitigations above are mechanical, not architectural — the bones are right.

The single largest unverified claim remains the headline cost-savings gate (≥30% net of envelope). Until Phase 1 measurement fires, every security review of "the framework's runtime cost is bounded" is asserting something the framework itself has not yet proven. Bootstrap + auditability + fallback hardening should not wait on that measurement, but the cost-DoS class of finding (§3 subagent caps) will not be fully scoped until it does.
