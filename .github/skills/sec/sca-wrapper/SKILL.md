---
name: sec-sca-wrapper
description: Run software composition analysis (SCA) over a project's dependency manifests; normalize CVE findings to the SpecOrigin shape.
metadata:
  canonical_name: sec/sca-wrapper
  produces:
  - sec/sca-wrapper/findings.json
  - sec/sca-wrapper/raw-output.json
  kind: capability
  exec: deterministic
---
# `sec/sca-wrapper`

## When to Use

Use this skill when the audit subject has dependency manifests (`package.json`, `requirements.txt`, `pyproject.toml`, `Cargo.toml`, `pom.xml`, `go.mod`, `Dockerfile`). Typical positions:

- In a standalone `sec/`-primary review.
- Recommended via consultation when an integration design names a third-party library or container base image.

This skill is a **tool wrapper** for SCA tooling (Trivy, Snyk Open Source, OWASP Dependency-Check, npm audit, pip-audit). Defer to the established tool's CVE database; no from-scratch CVE matching.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.target_path` — path to the project root containing the manifest(s).
- `parameters.tool` (optional) — `trivy | snyk | npm-audit | pip-audit | osv-scanner | dep-check`. Default: `trivy` (multi-ecosystem, container + library coverage, free).
- `parameters.tool_config_path` (optional) — tool-specific config file.
- `parameters.severity_threshold` (optional, default `medium`) — discard findings below this severity.
- `parameters.include_dev_dependencies` (optional, default `false`) — whether dev/test deps are in scope. Production-only by default.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary references: tool-wrapper pattern (Trivy default; Snyk Open Source / OWASP Dependency-Check / npm audit / pip-audit / osv-scanner alternates); OWASP SCVS (Software Component Verification Standard); CVSS v3.1/v4.0 for severity; NVD/OSV.dev/GitHub Advisory Database for vulnerability data. Full catalog: `docs/methodology/sec-scope.md` (sec/ uses an OWASP-centered aggregate-citation approach). The skill wraps the chosen tool, normalizes CVE findings to the SpecOrigin `ScaFindings` shape, classifies, and emits. **Deterministic** — no LLM round-trips. The tool produces the findings; the wrapper structures them.

Procedure:

1. **Verify tool availability.** Fail with install guidance if missing.
2. **Detect manifests.** Honor manifests the tool natively supports; warn on manifests in the target tree the tool doesn't cover (e.g. running `npm audit` against a polyglot repo skips Python deps).
3. **Run the tool** with a generous timeout (default 15 minutes; SCA can stall on large container images).
4. **Normalize findings** to:
   - `id` — `SCA-<NNNN>` (deterministic from CVE id + package + version range).
   - `tool` — name + version.
   - `package` — `{ ecosystem, name, version_range }` (e.g. `{ ecosystem: "npm", name: "express", version_range: "<4.19.0" }`).
   - `cve_id` — CVE identifier.
   - `cwe[]` — Common Weakness Enumeration ids when reported.
   - `severity` — `critical | high | medium | low | info`. Map from CVSS v3.x base score where available.
   - `cvss_score` — numeric score when reported.
   - `published_at` — date of CVE publication.
   - `fix_available` — `{ fixed_in_version | null }`. `null` when no fix yet exists upstream.
   - `description` — short CVE summary.
   - `recommendation` — `update-to <version>` when fix exists; `apply-mitigation` (link) when no fix yet; `accept-risk` (with rationale) for advisories the project knowingly accepts.
   - `is_direct_dependency` — `true` when the package appears in the project's manifest; `false` for transitive.
5. **Apply severity threshold.** Discard below threshold.
6. **Filter by dev/test scope** unless `include_dev_dependencies: true`.
7. **Severity rollup:**
   - Any unfixed `critical` or `high` → `block`.
   - Critical/high with available fix → `warn` (not `block`; mitigation is straightforward).
   - Otherwise: `warn` for `medium`+, `clean` for none.

**Dispatch mode hint:** *light* (wrapper). Underlying tool runtime is the load.

## Outputs

| Output            | Path                                                              |
| ----------------- | ----------------------------------------------------------------- |
| Findings          | `<run-dir>/sec/sca-wrapper/findings.json`                |
| Tool raw output   | `<run-dir>/sec/sca-wrapper/raw-output.json`              |
| Summary           | `<run-dir>/sec/sca-wrapper/summary.md`                   |

## Error Handling

- **Tool not on PATH** — fail with install guidance. No fallback.
- **No manifest detected** — fail with `{ error: "no_manifest_detected", supported: [...] }`. Don't run a no-op SCA and report `clean` — that's misleading.
- **Network error during vulnerability database update** — fail with `{ error: "vuln_db_unreachable" }`. SCA without a current vulnerability database is meaningless.
- **Manifest parse error** — fail with the tool's error captured.

## Definition of Done

1. Tool ran to completion against at least one manifest.
2. Every finding has CVE id, package, severity, fix-available status, and recommendation.
3. Direct vs. transitive distinction is preserved.
4. `severity_rollup` reflects fix-available status.
5. `summary.md` is ≤ 200 words and lists severity tally, count of unfixed criticals, and the manifests scanned.
