---
name: dev-emit-review-config
description: Emit code-review automation (CODEOWNERS / PR templates / branch-protection / required-checks) from dev/code-review-policy. Inline.
metadata:
  canonical_name: dev/emit-review-config
  layer: bridge
  consumes:
  - dev/code-review-policy/policy.json
  - pm/stakeholder-map/raci.json
  - arch/component-design/component-set.json
  produces:
  - dev/emit-review-config/brief.md
  - dev/emit-review-config/manifest.json
  kind: capability
  exec: deterministic
---
# `dev/emit-review-config`

## When to Use

Use this skill to emit **code-review automation config** — `.github/CODEOWNERS`, PR templates, branch-protection rules (YAML for `gh api` import), required-check declarations, automatic reviewer assignment — from `dev/code-review-policy`.

Inline (no subagent) because review config is a templated transformation from policy + RACI + components.

Position: after `dev/scaffold-project` + `dev/code-review-policy` + `pm/stakeholder-map`. The output is platform-aware: GitHub by default; GitLab / Bitbucket / Azure DevOps when tech profile pins them.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source policy** — `dev/code-review-policy/policy.json` declares reviewer count, required-check list, merge-strategy (squash / rebase / merge-commit), branch-naming rules, draft-vs-ready policy
2. **Source RACI** — `pm/stakeholder-map/raci.json` for owner mapping per component / area; maps to CODEOWNERS routing
3. **Source components** — `components.json` to map ownership to source paths (which paths map to which component)
4. **Tech-stack context** — VCS platform: GitHub (default with `.github/`), GitLab (`.gitlab/`), Bitbucket (`.bitbucket/`), Azure DevOps (`pull_request_template.md` + branch policies via REST). Mostly stable across.
5. **Required-check list** — derived from `policy.required_checks[]` + governance gates that must pass before merge (lint / typecheck / test / coverage / security-scan)

## Emission procedure

1. **CODEOWNERS** — emit `.github/CODEOWNERS` (or `.gitlab/CODEOWNERS`) mapping path globs to owner teams / handles:
   - Per component in `components.json`, find its `responsible` party in `raci.json`, map to the team handle.
   - `*` line at bottom for default fallback (architecture lead or repo owner).
2. **PR template** — emit `.github/PULL_REQUEST_TEMPLATE.md` (or `merge_request_templates/Default.md` for GitLab) with sections matching policy: summary, linked-issue, test-plan, checklist (per policy items), rollback-plan.
3. **Branch protection** — emit `specorigin/exports/branch-protection.yaml` declaring rules per protected branch (default `main`):
   - `required_status_checks.contexts[]` from `policy.required_checks[]`
   - `required_pull_request_reviews.required_approving_review_count` from `policy.reviewer_count`
   - `enforce_admins`, `restrictions`, `required_linear_history` per policy
   - This YAML is for `gh api` import or a Terraform `github_branch_protection` resource; it is not auto-applied (apply step is operator's choice).
4. **PR labels** — emit `.github/labels.yml` with labels referenced in templates (`needs-review`, `blocked`, `security`, `breaking-change`, etc.)
5. **Auto-reviewer assignment (optional)** — when CODEOWNERS is insufficient (e.g. per-PR rotation), emit `.github/auto_assign.yml` for the `kentaro-m/auto-assign-action` workflow
6. **Commit-message template (optional)** — emit `.gitmessage` + a setup script line `git config commit.template .gitmessage` for projects pinning Conventional Commits or similar in `policy.commit_style`

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-review-config/brief.md`              |
| Bridge manifest    | `<run-dir>/dev/emit-review-config/manifest.json`         |
| Summary            | `<run-dir>/dev/emit-review-config/summary.md`            |
| CODEOWNERS         | `<scaffold-project>/.github/CODEOWNERS` (or platform equiv)       |
| PR template        | `<scaffold-project>/.github/PULL_REQUEST_TEMPLATE.md`             |
| Branch protection  | `<scaffold-project>/specorigin/exports/branch-protection.yaml`   |
| Labels             | `<scaffold-project>/.github/labels.yml`                           |
| Commit template    | `<scaffold-project>/.gitmessage` (when policy declares one)       |

Manifest follows inline Wave B contract.

## Quality gates

- **brief_completeness_check** — all 5 sections; policy + RACI + components resolvable
- **emission_consistency_check** — every component path covered by a CODEOWNERS rule; default `*` fallback present; required-check list in branch-protection matches policy; PR template includes every checklist item from policy
- **safety_invariant** — branch-protection YAML never auto-applied; emitted as declarative artifact for operator review

## Definition of Done

1. `brief.md` populated
2. CODEOWNERS emitted with per-component routing + default fallback
3. PR template emitted
4. Branch-protection YAML emitted (not applied)
5. Labels emitted
6. Commit template emitted when policy declares
7. Quality gates ran
