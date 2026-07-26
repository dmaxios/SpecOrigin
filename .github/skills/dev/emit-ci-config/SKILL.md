---
name: dev-emit-ci-config
description: Emit the CI pipeline config (GitHub Actions / GitLab CI) from the declared policies — lint, tests, review gates, coverage thresholds — so the pipeline enforces what the policies state. Templated emission; inline.
metadata:
  canonical_name: dev/emit-ci-config
  kind: capability
  exec: deterministic
  standalone: true
  layer: bridge
  delegation: inline
  consumes:
  - dev/coding-standard/standard.json
  - dev/code-review-policy/policy.json
  - dev/test-strategy/strategy.json
  produces:
  - dev/emit-ci-config/manifest.json
  promotes_to: ci
---
# `dev/emit-ci-config`

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## When to Use

Turn the declared dev policies into an executable pipeline: jobs for lint (per coding-standard), tests (per test-strategy tiers), and review gates (per code-review-policy), with coverage/severity thresholds carried over verbatim. Templated transformation of declared inputs — no judgment beyond template selection per the pinned tech profile.

## Prerequisites

- `parameters.output_dir`; the three policy artifacts per declared consumes.
- Optional: `parameters.ci_flavor` (github-actions|gitlab-ci; default from tech profile), `parameters.tech_profile_path`.

## Skill Execution

1. Select the flavor template; map each policy rule to a job/step; thresholds copied, never re-decided.
2. Emit the workflow file(s) + a manifest recording rule→job traceability.
3. Rules with no CI-expressible enforcement are listed in the manifest as `not-enforceable-in-ci` — visible, not dropped.

## Outputs

| Artifact | Path |
|---|---|
| Emission manifest (rule→job traceability, not-enforceable list) | `<run-dir>/dev/emit-ci-config/manifest.json` |
| Workflow config(s) | `<run-dir>/dev/emit-ci-config/configs/` |

## Error Handling

Missing policy inputs → structured error naming them. Unknown flavor → error listing supported ones; no silent default beyond the profile.

## Definition of Done

Every policy rule mapped to a job or listed not-enforceable; thresholds verbatim; manifest traceability complete.

## Standalone

Invoked without a plan: accept pasted/derived policies, emit directly for the stated flavor.

**Declared inputs, outside the envelope.** In envelope dispatch the `consumes:` paths are the contract and this skill's *Error Handling* failures apply as written — **unless the substitution is itself an approved plan parameter.** A substitution the user approves at PLAN & APPROVE is governed by that approval and bound into the plan hash; one a skill improvises is not. The rule is about who decided, not about which mode you are in. Standalone there is no plan to produce them, so a declared input may be satisfied by an **equivalent the user supplies or names** — a pasted artifact, an existing file, or a documented convention set that plays the same role. That substitution is legitimate; refusing to run because the declared path is absent is not.

**Record which source was used.** Name the substitute in the output. Without it, an artifact produced against an improvised input is indistinguishable later from one produced against the real thing — and the difference is exactly what a reader needs to judge it.
