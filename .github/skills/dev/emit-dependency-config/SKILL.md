---
name: dev-emit-dependency-config
description: Emit framework-specific dependency manifests + lockfile policy + auto-update config from dev/dependency-policy. Inline (templated transformation; no subagent).
metadata:
  canonical_name: dev/emit-dependency-config
  layer: bridge
  consumes:
  - dev/dependency-policy/policy.json
  - dev/dependency-policy/allowlist.json
  - arch/integration-design/integrations.json
  produces:
  - dev/emit-dependency-config/brief.md
  - dev/emit-dependency-config/manifest.json
  kind: capability
  exec: deterministic
---
# `dev/emit-dependency-config`

## When to Use

Use this skill to emit **executable dependency-management config** — the `package.json` `dependencies` block, `pyproject.toml` `[tool.poetry.dependencies]` / `[project.dependencies]` section, `Cargo.toml` `[dependencies]` section, `pom.xml` / `build.gradle.kts` dependency declarations, plus auto-update tooling config (`renovate.json` / `dependabot.yml`) and license-check config (`license-checker.config.json` / `cargo-deny.toml`).

Inline (no subagent) because dependency-config emission is a deterministic transformation from policy + allowlist. The policy declares the rules; the allowlist declares the dependencies; this skill assembles them into the manifests the package manager actually reads.

Position: after `dev/scaffold-project` (the manifest files exist as skeletons) and `dev/dependency-policy` (the policy is authored). Often runs before `dev/emit-lib` and the rest of Wave B emit-* so that the scaffold's manifest pulls the right deps when downstream subagents install.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source policy** — `dev/dependency-policy/policy.json` declares ecosystem, pinning strategy, update cadence, license posture, CVE-handling SLAs
2. **Source allowlist** — `dev/dependency-policy/allowlist.json` lists direct dependencies with `ecosystem`, `name`, `version_range`, `justification`, `license`, `source_artifact_ref`
3. **Source integrations** — `arch/integration-design/integrations.json` confirms which vendor SDKs are pinned (allowlist already seeds these but verify drift)
4. **Tech-stack context** — package manager per ecosystem: `npm` / `pnpm` / `bun` / `yarn` for Node; `pip` / `poetry` / `uv` / `pdm` / `pipenv` for Python; `cargo` for Rust; `maven` / `gradle` for Java; `dotnet` / `nuget` for .NET; `go mod` for Go
5. **Existing-manifest preservation** — when re-running into an existing scaffold, preserve manually-added deps the operator added; only re-emit framework-controlled entries per `source_hash`

## Emission procedure

1. **Per ecosystem in `allowlist.json`**, emit the canonical manifest section for the package manager:
   - **Node** — `package.json` with `dependencies` / `devDependencies` / `peerDependencies` populated from allowlist; `engines.node` per tech profile; `packageManager` field set; `scripts` block left to scaffold (this skill does not own scripts)
   - **Python (poetry)** — `pyproject.toml` `[tool.poetry.dependencies]` + `[tool.poetry.group.dev.dependencies]`; or `[project.dependencies]` + `[project.optional-dependencies]` for PEP 621 / uv / pdm style
   - **Rust** — `Cargo.toml` `[dependencies]` + `[dev-dependencies]` + `[features]`; `[workspace]` settings when multi-crate
   - **Java (maven)** — `pom.xml` `<dependencies>` block; (gradle) `build.gradle.kts` `dependencies { ... }` block
   - **.NET** — `<project>.csproj` `<PackageReference>` entries
   - **Go** — `go.mod` `require` block
2. **Version pinning** — apply `policy.version_pinning` to each declared dep: caret-pin for libraries (`^1.2.3` npm / `^1.2.3` cargo); exact-pin for production-critical SDKs; range-pin for build tools per ecosystem norm
3. **Lockfile policy** — emit an empty lockfile or `.gitkeep` placeholder so `dev/scaffold-project` knows where to write; `policy.lockfile_discipline.committed: true` records that the lockfile must be tracked
4. **Auto-update config** — per `policy.update_cadence`:
   - GitHub-based projects → emit `.github/dependabot.yml` with `package-ecosystem`, `schedule`, `open-pull-requests-limit`, `groups` (batch patch updates), `ignore` (transitive-only ranges)
   - Multi-platform projects → emit `renovate.json` with `extends`, `packageRules`, `schedule`, `prConcurrentLimit`
5. **License-check config** — per `policy.license_posture`:
   - Node → `license-checker.config.json` or `.allow.json` listing `allowed[]`, `denied[]`
   - Python → `pip-licenses` config or `pyproject.toml` `[tool.licensecheck]` section
   - Rust → `cargo-deny.toml` with `[licenses]` block (`allow`, `deny`, `confidence-threshold`)
   - Java → `license-maven-plugin` config in `pom.xml` `<plugins>`
6. **CVE / vulnerability config** — per `policy.cve_handling`:
   - Node → `audit-ci.json` (`high` threshold blocks CI)
   - Python → `safety` config or `pip-audit` flag set
   - Rust → `cargo-audit` config in CI
   - Java → OWASP `dependency-check-maven` config
   - Cross-platform → optional `trivy.yaml` repo-scan config
7. **Vendor SDK confirmation** — every entry in `arch/integration-design/integrations.json` with a declared SDK appears in the emitted manifest; mismatch logged as a `summary.md` warning

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-dependency-config/brief.md`                   |
| Bridge manifest    | `<run-dir>/dev/emit-dependency-config/manifest.json`              |
| Summary            | `<run-dir>/dev/emit-dependency-config/summary.md`                 |
| Manifest files     | `<scaffold-project>/package.json`, `pyproject.toml`, `Cargo.toml`, etc.   |
| Auto-update config | `<scaffold-project>/.github/dependabot.yml` or `renovate.json`             |
| License-check config | `<scaffold-project>/...` (per ecosystem)                                 |

Manifest follows the inline Wave B contract (`delegation: "inline"`, `brief_canonical: false`). Each output records `format: "manifest-<ecosystem>"` or `"config-<tool>"`, `canonical: true`, `downstream_derived: false`, `source_inputs`, `source_hash`.

## Quality gates

- **brief_completeness_check** — all 5 brief sections; `policy.json` + `allowlist.json` resolvable
- **emission_consistency_check** — every entry in `allowlist.json` appears in a manifest with the right pinning per `policy.version_pinning`; every vendor SDK in `integrations.json` is present; license-check config's `allowed[]` matches `policy.license_posture`; auto-update config's schedule matches `policy.update_cadence`
- **safety_invariant** — denied licenses from `policy.license_posture.denied[]` never appear in the manifests; CVE-handling thresholds from `policy.cve_handling` match emitted CVE-tool config

## Definition of Done

1. `brief.md` populated
2. Per-ecosystem manifest emitted; every allowlist entry represented
3. Pinning applied per policy
4. Auto-update config emitted matching cadence
5. License-check config emitted matching license posture
6. CVE-tool config emitted matching CVE-handling SLAs
7. Vendor SDKs from integrations confirmed present
8. Re-runs idempotent per `source_hash`
9. Quality gates ran

