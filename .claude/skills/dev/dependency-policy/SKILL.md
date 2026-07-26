---
name: dev-dependency-policy
description: Codify dependency management — allowlist, version pinning, update cadence, license guard.
metadata:
  canonical_name: dev/dependency-policy
  produces:
  - dev/dependency-policy/allowlist.json
  - dev/dependency-policy/policy.json
  promotes_to: dependency-policy
  kind: capability
  exec: llm
---
# `dev/dependency-policy`

## When to Use

Use this skill once per project (and on revisions when scope or compliance posture changes) to author the `DependencyPolicy`: which third-party libraries are allowed, how versions are pinned, how updates are tracked, what licenses are permitted, what CVE-handling looks like.

Do **not** use this skill to scan for vulnerabilities — that's `sec/sca-wrapper`. Don't use it to enforce the policy on a codebase — enforcement is CI tooling (Renovate, Dependabot, license-checker).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.languages[]` — primary language(s); influences ecosystem (npm / PyPI / crates.io / Maven Central). Required when no `tech_profile_path` is supplied; profile-derived otherwise.
- `parameters.integrations_path` (optional) — `IntegrationDesigns` from `arch/integration-design`. Vendor-specific SDKs surfaced here form the allowlisted external dependencies.
- `parameters.compliance_frameworks[]` (optional) — `[gdpr, hipaa, ...]`. Compliance frameworks influence license posture (e.g. GPL-licensed deps require legal review for closed-source projects).
- `parameters.tech_profile_path` (optional) — path to a merged effective tech profile (a single JSON document produced by the orchestrator's profile-resolution bootstrap). Profile defaults populate package manager, pinning rules, license posture, and CVE thresholds when not explicitly provided.
- `parameters.industry_profile_path` (optional) — path to an industry profile. Influences license posture (e.g. medical / defense profiles tighten denied-list) and CVE-handling SLAs.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary references: SemVer 2.0; OSI license categories; OWASP Dependency-Management Cheat Sheet. Full catalog: `docs/methodology/dev-scope.md` (aggregate-citation approach for dev/).

Procedure:

1. **Allowlist policy:**
   - Default: explicit allowlist for direct dependencies; transitive dependencies inherit if their direct parents are allowed.
   - Vendor SDKs (from `integrations.json`) are pre-allowlisted.
   - All other direct deps require an `add-dependency` ADR (one short paragraph: what + why + alternatives considered).
2. **Version pinning:**
   - Production deps: lockfile pinned to exact versions (`package-lock.json`, `Cargo.lock`, `poetry.lock`, etc.).
   - Direct dep declarations in manifests pinned to caret-or-tilde range per ecosystem norm (npm `^1.2.3`, Cargo `^1.2.3`, Python `~=1.2`).
   - Build/dev deps: same lockfile discipline; declarations may use looser ranges.
3. **Update cadence:**
   - Patch updates: auto-apply weekly (Renovate / Dependabot configured).
   - Minor updates: review-required; cadence ≤ monthly.
   - Major updates: ADR-required; one major-version bump per dep per release.
4. **License posture:**
   - Permissive licenses (MIT, Apache-2.0, BSD, ISC, MPL-2.0): allowed without review.
   - Weak copyleft (LGPL, EPL, MPL): allowed with a recorded justification.
   - Strong copyleft (GPL, AGPL): closed-source projects require legal review. OSS projects per their own license — record the choice in an ADR.
   - Proprietary / no-license / source-not-available: forbidden unless an explicit org exception exists.
5. **CVE handling:**
   - Critical CVE in a direct dep: hot-fix update within 72 hours, regardless of cadence.
   - High CVE: update within 1 week.
   - Medium / low: rolled into the next cadence-driven update.
   - Aged CVEs > 1 year unfixed in upstream: triage replacement vs. accepted-risk ADR.
6. **Lockfile discipline:**
   - Lockfiles committed to the repo (every ecosystem).
   - CI verifies lockfile integrity on every change.
   - Lockfile drift between manifest and lock is a CI failure.

### Profile sensitivity

This skill is profile-sensitive. The orchestrator pre-merges the project's effective profiles and provides them as **single merged paths** via `parameters.industry_profile_path` and `parameters.tech_profile_path`. Skills do **not** load raw profile YAML or perform merging.

The tech profile (when present) drives package manager, pinning rules, license posture, and CVE thresholds. Read `defaults.dev.dependency-policy.*` from the merged tech-profile document:

- `defaults.dev.dependency-policy.package_manager` — overrides the default ecosystem inferred from `languages[]`.
- `defaults.dev.dependency-policy.pinning` — `{ direct, transitives, lockfile }` overriding step 2 defaults.
- `defaults.dev.dependency-policy.license` — `{ allowed[], review_required[], denied[] }` overriding step 4 defaults wholesale.
- `defaults.dev.dependency-policy.cve` — `{ tooling, block_threshold, warn_threshold }` overriding step 5 defaults.

The industry profile (when present) contributes via `principles[]` binding to `dev.dependency-policy`:

- `must`-severity industry principle with a license assertion → escalate that license to denied (e.g. medical-device profile may forbid network-fetched dependencies wholesale).
- `must`-severity principle on update cadence → tighten CVE handling SLAs.

**Precedence within this skill** (after merge has already happened upstream):

1. Explicit `parameters.*` from the user / orchestrator.
2. Industry-profile `must`-severity principles binding to `dev.dependency-policy`.
3. Tech-profile `defaults.dev.dependency-policy.*` (these are the effective defaults).
4. Industry-profile `should`-severity principles (informational nudges).
5. Skill's own default (when no profile is pinned).

**Safety invariant — denied-list union.** Denied-license lists are always *unioned* across profiles + skill defaults; a profile cannot remove a default-denied license. The list of denied licenses in the final policy is `denied_default ∪ denied_industry ∪ denied_tech`.

**Dispatch mode hint:** *light*. Structured authoring.

## Outputs

| Output             | Path                                                              |
| ------------------ | ----------------------------------------------------------------- |
| Dependency policy  | `<run-dir>/dev/dependency-policy/policy.json`            |
| Allowlist seed     | `<run-dir>/dev/dependency-policy/allowlist.json`         |
| Summary            | `<run-dir>/dev/dependency-policy/summary.md`             |

`policy.json` shape: `{ run_id, generated_at, allowlist_policy, version_pinning, update_cadence, license_posture, cve_handling, lockfile_discipline }`.
`allowlist.json` shape: `{ direct_dependencies: [{ ecosystem, name, version_range, justification, license, source_artifact_ref }] }` — seeded from integration designs and any project-specific deps the planner identified.

## Error Handling

- **No language/ecosystem specified** — fail.
- **Compliance framework conflicts** (e.g. closed-source + GPL allowlisted) — fail with the conflict surfaced.
- **Allowlist seed contains an unknown license** — emit but flag the unknown licenses for manual review.

## Definition of Done

1. Policy covers all five domains: allowlist, pinning, cadence, license, CVE handling.
2. Allowlist seed is non-empty when integrations exist; empty otherwise (with a note).
3. CVE-handling SLAs are concrete time bounds, not adjectives.
4. License posture maps each license category to a clear handling.
5. `summary.md` is ≤ 200 words.
