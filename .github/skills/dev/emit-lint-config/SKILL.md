---
name: dev-emit-lint-config
description: Emit framework-specific lint + formatter config files from dev/coding-standard. Inline (templated transformation; no subagent).
metadata:
  canonical_name: dev/emit-lint-config
  layer: bridge
  consumes:
  - dev/coding-standard/standard.json
  - dev/coding-standard/configs/
  produces:
  - dev/emit-lint-config/brief.md
  - dev/emit-lint-config/manifest.json
  kind: capability
  exec: deterministic
---
# `dev/emit-lint-config`

## When to Use

Use this skill to emit **executable lint + formatter config files** — the `.eslintrc.json`, `prettier.config.js`, `pyproject.toml` lint section, `clippy.toml`, `.editorconfig`, etc. — that turn `dev/coding-standard` into something a CI runner can actually execute.

Inline (no subagent) because lint config emission is a deterministic transformation from the standard. The `dev/coding-standard` skill already produces config *snippets* under `<run-dir>/dev/coding-standard/configs/`; this skill promotes them to canonical, framework-emitted files written into the scaffolded project tree.

Position: after `dev/scaffold-project` (the target tree exists) and `dev/coding-standard` (the standard is authored). Typically runs alongside the other Wave C config emitters; ordering between Wave C skills doesn't matter.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Brief sections

1. **Source standard** — `dev/coding-standard/standard.json` declares per-language `base_standard`, `formatter`, `linter`, `severity_overrides`, `deviations`. This is the source of truth.
2. **Source snippets** — `dev/coding-standard/configs/` contains skill-emitted snippets (e.g. ruff rule selection, eslint `extends` list). The bridge skill is responsible for *assembling* these into complete, runnable config files.
3. **Tech-stack context** — per-language: TypeScript emits `.eslintrc.json` + `prettier.config.js` + `tsconfig.json` lint settings; Python emits `pyproject.toml` `[tool.ruff]` + `[tool.black]` sections (or `ruff.toml`); Rust emits `clippy.toml` + `rustfmt.toml`; Java emits `checkstyle.xml` or SpotBugs config; .NET emits `.editorconfig` analyzer rules.
4. **Cross-language config** — `.editorconfig` (line endings, indent, charset, trailing whitespace) emitted once regardless of language count; covers all files.
5. **Existing-config preservation** — when re-running, detect manually-edited files via `source_hash`; if hash doesn't match expected, emit alongside as `*.expected` and surface the divergence in `summary.md` rather than overwriting.

## Emission procedure

1. **Per language in `standard.json`**, emit the canonical lint + formatter config files for that language's ecosystem:
   - **TypeScript** — `.eslintrc.json` (or `eslint.config.js` for flat config) with `extends`, `rules`, plugin selection per `severity_overrides`; `prettier.config.js` per formatter settings; `tsconfig.json` `compilerOptions.strict` + lint-relevant flags (when `tsc --strict` is the base standard).
   - **Python** — `pyproject.toml` `[tool.ruff]` (or `ruff.toml`) with `select`, `ignore`, `line-length`; `[tool.black]` section when black is the formatter; `[tool.mypy]` strict settings when type-checking is in the standard.
   - **Rust** — `clippy.toml` with `msrv` + lint config; `rustfmt.toml` with formatter settings.
   - **Java** — `checkstyle.xml` (or SpotBugs `spotbugs-exclude.xml`) per the standard's lint groups.
   - **.NET** — `.editorconfig` with `dotnet_diagnostic.*` analyzer rules + `dotnet_style_*` formatting rules.
   - **Go** — `.golangci.yml` enabling `gofmt`, `govet`, `staticcheck`, `errcheck`, etc. per standard.
2. **Cross-language** — emit `.editorconfig` once at the project root with line-ending, indent-style, indent-size, charset, end-of-line, trim-trailing-whitespace per `cross_language` rules in `standard.json`.
3. **Severity escalations** — for each entry in `severity_overrides[]`, encode the override in the emitted config (e.g. `"@typescript-eslint/no-explicit-any": "error"` in `.eslintrc.json`).
4. **Deviation comments** — for each entry in `deviations[]`, emit a one-line comment in the config near the relevant rule explaining the deviation (config files that support comments only; JSON files use a sibling `LINT-DEVIATIONS.md` instead).
5. **Pre-commit hook config (optional)** — when the tech profile pins a pre-commit framework (`pre-commit` for Python, `husky` + `lint-staged` for Node, `cargo husky` for Rust), emit the hook config wiring formatter + linter to run on staged files.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-lint-config/brief.md`                         |
| Bridge manifest    | `<run-dir>/dev/emit-lint-config/manifest.json`                    |
| Summary            | `<run-dir>/dev/emit-lint-config/summary.md`                       |
| Lint config files  | `<scaffold-project>/...` (canonical, framework-emitted)                    |

Manifest follows the inline Wave B contract (`delegation: "inline"`, `brief_canonical: false`). Each output entry records `path`, `format: "config-<tool>"`, `canonical: true`, `downstream_derived: false`, `source_inputs` (e.g. `standard.json#languages.typescript.linter`), and `source_hash` so CI can detect manual edits.

## Quality gates

- **brief_completeness_check** — sections present; `standard.json` resolvable
- **emission_consistency_check** — every language in `standard.json` has a corresponding linter + formatter config file emitted; cross-language `.editorconfig` present; `severity_overrides[]` reflected in emitted rules; no `severity_overrides[]` entry silently dropped

## Definition of Done

1. `brief.md` populated
2. Per-language linter + formatter config emitted; each language in `standard.json` covered
3. `.editorconfig` emitted at scaffold root
4. Severity overrides reflected in emitted config
5. Deviations annotated (in comments or sibling doc)
6. Pre-commit hook config emitted when the tech profile declares one
7. Re-runs idempotent per `source_hash`
8. Quality gates ran

