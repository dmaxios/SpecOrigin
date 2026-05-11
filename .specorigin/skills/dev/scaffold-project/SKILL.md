---
name: dev/scaffold-project
description: Emit the project's skeleton — build config, source/test directory structure, lint + formatter + type-check config, package manifests — per the resolved tech profile + dev coding-standard + dependency-policy.
layer: bridge
consumes:
  - dev/refine-prp/prp.json
  - dev/coding-standard/standard.json
  - dev/dependency-policy/policy.json
  - dev/dependency-policy/allowlist.json
  - arch/component-design/component-set.json
---

# `dev/scaffold-project`

## When to Use

Use this skill to emit the **project skeleton** — a runnable starting point with directory structure, build configuration, package manifests, lint/format/type-check tooling, and placeholder modules per component. The output is a tree of real files (not specs) that a developer can `cd` into and run `<package-manager> install` followed by `<test-command>` immediately.

This is a *bridge-layer* skill (per [ADR-006](../../../../docs/decisions/ADR-006-implementation-bridge.md)). It is **inline** (no subagent dispatch — pure templated emission from the resolved tech profile). Second Wave B skill to ship; reinforces the Wave B contract conventions before the subagent-delegated emit-* skills start.

Position: one-time per project, after `dev/refine-prp` + `dev/coding-standard` + `dev/dependency-policy` are complete. Re-runs are idempotent — re-running overwrites only files whose source SHA-256 has changed (per the Wave B convention established by `arch/emit-api-specs`).

Do **not** use this skill to emit application *logic*. That's the subagent-delegated `dev/emit-api` / `dev/emit-business-logic` / `dev/emit-view` / etc. family. Scaffold-project produces the *empty shell*; the other emit-* skills fill it.

## Prerequisites

- `parameters.run_id`
- `parameters.prp_path` — `PRP` (work units indicate per-component code-emission targets; scaffold creates the dirs each component will live in)
- `parameters.coding_standard_path` — `CodingStandard` (lint/format/type-check rules)
- `parameters.dependency_policy_path` — `DependencyPolicy` (allowlist + version pinning rules)
- `parameters.dependency_allowlist_path` — `DependencyAllowlist`
- `parameters.component_set_path` — `ComponentSet`
- `parameters.tech_profile_effective_path` — effective tech profile (drives language / framework / build tool selection)
- `parameters.target_dir` (optional) — where to emit. Default: `spor/runs/<run-id>/dev/scaffold-project/project/`.

## Skill Execution

**Methodology** — primary references: per-language ecosystem conventions encoded in the resolved tech-profile fragments. Common shape across ecosystems: monorepo-vs-polyrepo decision; source/test split; build manifest; lockfile committed; CI-runnable lint + format + type-check. Full catalog: `docs/methodology/dev-scope.md`.

Procedure:

1. **Resolve tech-profile fragments.** Read `tech-profile-effective.json#defaults.dev.scaffold-project` and `defaults.dev.coding-standard` (via `read-profile-section.ts`). Resolve to:
   - `language` (e.g. `typescript`, `python`, `go`, `java`)
   - `language_version` (e.g. `>=5.0` for TS)
   - `runtime` (e.g. `node`, `bun`, `deno`, `python3.12`, `jvm-21`, `dotnet8`)
   - `framework` (when applicable; `nextjs`, `fastapi`, `spring-boot`, `aspnet`)
   - `package_manager` (`pnpm`, `npm`, `bun`, `uv`, `pip`, `maven`, `gradle`, `dotnet`)
   - `monorepo_strategy` (`single`, `pnpm-workspaces`, `nx`, `turborepo`, `cargo-workspaces`, etc.)
2. **Layout decision.** Component count > 3 + tech profile supports workspaces → monorepo with per-component packages. Otherwise → flat single-package layout.
3. **Per-language template emission.** Each language gets its own templates (composed from tech-profile-fragments — `effective-typescript`, `effective-go`, etc.). The skill iterates these and emits the right files:
   - **TypeScript**: `package.json`, `tsconfig.json` (with strict flags from `effective-typescript` principles), `.eslintrc.json`, `.prettierrc`, `vitest.config.ts`, `pnpm-workspace.yaml` (if monorepo), `src/<component>/index.ts` placeholders, `src/<component>/*.test.ts` placeholders
   - **Python**: `pyproject.toml`, `ruff.toml`, `mypy.ini`, `pytest.ini`, `src/<component>/__init__.py`, `tests/<component>/test_placeholder.py`
   - **Go**: `go.mod`, `go.sum` (empty initially), `Makefile`, per-component `cmd/` + `internal/` dirs, `*_test.go` placeholders
   - **Java**: `pom.xml` (Maven) or `build.gradle.kts` (Gradle), `src/main/java/<package>/<Component>.java` + test counterparts
   - **.NET**: `<Project>.sln`, per-component `<Component>.csproj` + `<Component>.Tests.csproj`, `.editorconfig`
4. **Lint / format / type-check config** wired into CI: emit `Makefile` (or `package.json` scripts / `taskfile.yml`) with `lint`, `format`, `typecheck`, `test` targets matching `effective-<lang>` fragment principles.
5. **README + AGENTS.md placeholders:**
   - `README.md` — title, one-paragraph description (from `pm/charter` if available), build + test instructions per resolved tech profile
   - `AGENTS.md` — minimal stub pointing at `.specorigin/` (or `spor/runs/<run-id>/`) for AI agents using the project
6. **Lockfile commit policy.** Per `effective-typescript` (and equivalents) — lockfile is committed; emit a placeholder lockfile + a note in the manifest that the operator should run `<package-manager> install` to populate it.
7. **Dependency manifest seeding.** Read `dependency-allowlist.json` and seed the package manifest's dependencies block with the allowed (and version-pinned) deps from the allowlist. Do not install — the operator runs `install` post-scaffold.
8. **Idempotency.** Re-runs produce identical output for unchanged inputs (per the Wave B `source_hash` convention from `arch/emit-api-specs`). Files with no source-input changes are preserved; files with changed inputs are overwritten with a `.bak` of the prior version.
9. **Tool-call seam.** For tech profiles where `dotnet new` / `bun init` / `cargo new` exists and produces an authoritative starting tree (rather than us reimplementing it), the skill may execute that command via a tool call and then patch the output to match the framework's conventions. Whether to use the official initializer is a tech-profile decision (`prefer_official_initializer: true | false`).

**Dispatch mode hint:** *inline*. Templated emission. No subagent. The tool-call seam (for `bun init` / `cargo new` / etc.) does NOT count as subagent dispatch — it's a wrapped CLI invocation, not an agentic delegation.

## Outputs

| Output                | Path                                                                       |
| --------------------- | -------------------------------------------------------------------------- |
| Project skeleton      | `spor/runs/<run-id>/dev/scaffold-project/project/...` (full directory tree) |
| Bridge manifest       | `spor/runs/<run-id>/dev/scaffold-project/manifest.json`                    |
| Summary               | `spor/runs/<run-id>/dev/scaffold-project/summary.md`                       |

`manifest.json` shape (inherits Wave B contract from `arch/emit-api-specs`):

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "dev/scaffold-project",
  "wave": "B",
  "delegation": "inline",
  "brief_canonical": false,
  "inputs": {
    "prp": "spor/runs/.../prp.json",
    "coding_standard": "spor/runs/.../standard.json",
    "dependency_policy": "spor/runs/.../policy.json",
    "dependency_allowlist": "spor/runs/.../allowlist.json",
    "component_set": "spor/runs/.../component-set.json",
    "tech_profile_effective": "spor/runs/.../tech-profile-effective.json"
  },
  "resolved": {
    "language": "typescript",
    "language_version": ">=5.0",
    "runtime": "bun",
    "framework": null,
    "package_manager": "bun",
    "monorepo_strategy": "single"
  },
  "outputs": [{
    "path": "project/package.json",
    "format": "json",
    "canonical": true,
    "source_inputs": ["coding-standard.json", "dependency-allowlist.json", "tech-profile-effective.json"],
    "source_hash": "sha256:..."
  }],
  "stats": {
    "files_emitted": 23,
    "directories_created": 8,
    "components_scaffolded": 5,
    "tool_calls_invoked": 0
  }
}
```

`summary.md` is ≤ 150 words: resolved tech stack, file count, component count, post-scaffold steps the operator must run (`<package-manager> install` typically), any deferred decisions (e.g. "framework not pinned in tech profile; using minimal scaffold; refine via tech-profile update").

## Error Handling

- **Inputs missing or schema-invalid** — fail.
- **Tech profile lacks required fields** (no language, no runtime) — fail with `{ error: "tech_profile_incomplete", missing }`. Scaffolding without a resolved language is meaningless.
- **Component name conflicts with package-manager reserved name** — fail with `{ error: "reserved_name", component, package_manager }`. Surface to the operator to rename the component or alias it.
- **Allowlist references package incompatible with resolved runtime** — emit warning + skip that dep; continue. Manifest records the skip.
- **Tool call fails** (e.g. `bun init` not installed) — fall back to inline emission; record fallback in manifest.

## Definition of Done

1. `package.json` (or equivalent manifest) is present and parseable.
2. Lint / format / type-check tooling is wired into CI (Makefile / package.json scripts).
3. Per-component placeholder source + test files exist.
4. Lockfile committed (empty / seeded; operator runs install).
5. README + AGENTS.md present.
6. `manifest.json` validates against the Wave B manifest schema.
7. Re-running with unchanged inputs produces identical output.
8. Quality gate (`dev/governance-check`) can verify: every component has a corresponding source-dir + test-dir; every coding-standard rule has a corresponding tooling config entry.

## Wave B contract — reinforcing

Second Wave B skill (after `arch/emit-api-specs`). Both are inline. Together they establish the inline-Wave-B pattern: pure templated/transformational emission with `delegation: "inline"` + `brief_canonical: false` in the manifest. The remaining 11 Wave B work items are subagent-delegated (`delegation: "subagent"` + `brief_canonical: true`) — that's where the brief-as-canonical-artifact model from ADR-006 Option B kicks in.

Next Wave B work items (in dependency order):
1. **`dev/decompose-tasks` spec update** — adds `target_type` field to `tasks.json` so the planner can route each task to the right `dev/emit-*` subagent skill
2. **`dev/emit-lib`** — likely inline (shared types/DTOs are templated)
3. **`dev/emit-api`** — first subagent-delegated skill; consumes `arch/emit-api-specs` output as the canonical contract to implement against
4. ... remaining `dev/emit-*` siblings + `qa/emit-tests` + `qa/emit-fixtures` + `qa/emit-bdd-features`
