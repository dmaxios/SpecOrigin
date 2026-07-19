---
name: dev-code-review-policy
description: Establish review standards (mandatory checks, reviewer requirements, change-size policy) consistent with project quality attributes.
metadata:
  canonical_name: dev/code-review-policy
  produces:
  - dev/code-review-policy/policy.json
  kind: capability
  exec: llm
---
# `dev/code-review-policy`

## When to Use

Use this skill once per project (and on revisions when team / quality requirements change) to author the `CodeReviewPolicy`: who reviews what, what reviewers must verify, change-size limits, security-sensitive paths needing additional review, merge-readiness criteria. The output codifies *the standard*; enforcement is downstream tooling (CODEOWNERS, branch protection rules, PR templates).

Do **not** use this skill to author CODEOWNERS or PR templates directly — those are mechanical generators that consume this policy.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.component_set_path` — `ComponentSet`. Per-component review owners follow ownership.
- `parameters.quality_attributes_path` (optional) — `arch/quality.json`. High `security_envelope` weight ⇒ stricter review.
- `parameters.team_size` (optional) — `solo | small (2-5) | mid (6-15) | large (16+)`. Default `small`. Influences mandatory-reviewer counts.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary references: *Code Complete* (Steve McConnell) on review effectiveness; Google Engineering Practices on review; OWASP Code Review Guide for security-sensitive paths. Full catalog: `docs/methodology/dev-scope.md` (aggregate-citation approach for dev/).

Procedure:

1. **Reviewer requirements per change-class:**
   - **Solo project** — self-review with a 24h cooling-off, no co-reviewer requirement.
   - **Small team** — 1 reviewer mandatory; 2 for security-sensitive paths.
   - **Mid+ team** — 1 reviewer mandatory; 2 for security-sensitive paths and architectural changes.
   - **Architectural change** — at least one reviewer who is *not* the change author and is familiar with the affected component.
2. **Per-component reviewer owners** — derived from `ComponentSet`. Components own their code; component owners are the default reviewers for changes in their tree.
3. **Change-size policy:**
   - Soft cap: 400 lines changed per PR (excluding generated files, tests).
   - Hard cap: 800 lines. Above this, the PR must be split or carry a documented justification.
4. **Mandatory reviewer checks** — a checklist the reviewer confirms:
   - Coding standard compliance (formatter / linter passing).
   - Tests cover new functionality (per `dev/test-strategy` levels).
   - Error handling matches `dev/error-handling-policy`.
   - Observability matches `dev/observability-design`.
   - No new dependency without `dev/dependency-policy` approval.
   - No security-sensitive path touched without an additional security reviewer.
5. **Security-sensitive paths** — derived from sec/* artifacts when present:
   - Components implementing `auth_required` interfaces (per `arch/interfaces.json`).
   - Code under file globs that match the `sec/secret-scan` config target_path.
   - Files implementing fitness functions with `characteristic: security`.
6. **Merge-readiness criteria:**
   - All mandatory reviewer checks confirmed.
   - All `dev/test-strategy` `block`-severity gates green.
   - `dev/governance-check` (or its CI proxy) has not flagged a regression.

**Dispatch mode hint:** *light*. Structured authoring.

## Outputs

| Output                | Path                                                              |
| --------------------- | ----------------------------------------------------------------- |
| Code-review policy    | `<run-dir>/dev/code-review-policy/policy.json`           |
| Summary               | `<run-dir>/dev/code-review-policy/summary.md`            |

`policy.json` shape: `{ run_id, generated_at, team_size, reviewer_requirements_by_change_class, per_component_owners, change_size_caps, mandatory_checks, security_sensitive_paths, merge_readiness_criteria }`.

## Error Handling

- **`team_size` invalid** — fail with the valid enum.
- **Component set missing** — fail (per-component owners cannot be derived).
- **No security artifacts available** — emit policy with `security_sensitive_paths: []` plus a `notes` entry recommending re-running once `sec/*` artifacts land.

## Definition of Done

1. `reviewer_requirements_by_change_class` is populated for every change class in scope.
2. Every component has at least one declared owner.
3. `mandatory_checks[]` is non-empty.
4. `change_size_caps` has both soft and hard limits.
5. `summary.md` is ≤ 200 words.
