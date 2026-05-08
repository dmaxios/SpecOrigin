---
name: dev/coding-standard
description: Establish the project's coding standards (language conventions, formatting, lint rules) consistent with the architecture's quality attributes.
---

# `dev/coding-standard`

## When to Use

Use this skill once per project (and on revisions when the language stack changes) to author the project's `CodingStandard`: a curated set of language-specific conventions, formatter config, and lint rules. The output is a *standard reference*, not boilerplate config dumped from a tool.

Do **not** use this skill to author build/CI configs (separate concern) or to enforce existing standards on a codebase (that's tooling, not authoring).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.languages[]` — primary language(s) of the project (e.g. `["typescript"]`, `["python", "rust"]`). Required.
- `parameters.component_set_path` (optional) — `ComponentSet` (per-component language hints if components diverge).
- `parameters.quality_attributes_path` (optional) — `arch/quality.json` (modifiability emphasis ⇒ stricter linting on cyclomatic complexity, etc.).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated `spor/artifacts/` / `spor/runs/` paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

## Skill Execution

**Methodology** — derived from public-domain language-community style guides (PEP 8 for Python; TypeScript's official style guide; rustfmt's rationale; Effective Java patterns; etc.) and ISO/IEC 25010 maintainability characteristics. Adopt the established standard for each language; deviations require a per-deviation rationale.

Procedure:

1. **For each named language**, select a base standard:
   - Python → PEP 8 + PEP 257 (docstrings); formatter `ruff` or `black`; linter `ruff` or `flake8`.
   - TypeScript → official style guide + `tsc --strict`; formatter `prettier`; linter `eslint` with `@typescript-eslint`.
   - Rust → official style guide + `rustfmt` defaults; linter `clippy` with the `pedantic` and `nursery` groups disabled by default (too noisy), `clippy::all` enabled.
   - (Other languages: same pattern — community-canonical formatter + community-canonical linter + the language's stdlib style.)
2. **Tailor the rule severity per quality attribute:**
   - High `modifiability` weight → enable cyclomatic-complexity caps, function-length caps, parameter-count caps.
   - High `security_envelope` weight → enable security-specific lint groups (`bandit` for Python; `eslint-plugin-security` for TS; `clippy::correctness` for Rust).
   - High `reliability` weight → enable async/concurrency lint groups; require explicit error handling.
3. **Document deviations.** For every rule disabled or relaxed below community default, record the reason in `deviations[]`. Empty deviations list = pure community standard (preferred).
4. **Cross-language consistency** — when the project has multiple languages, identify common conventions (line length, indent style, file naming) and document the cross-language baseline.

**Dispatch mode hint:** *light*. Fast structured authoring against a small input.

## Outputs

| Output                  | Path                                                              |
| ----------------------- | ----------------------------------------------------------------- |
| Coding standard         | `spor/runs/<run-id>/dev/coding-standard/standard.json`            |
| Per-language config refs | `spor/runs/<run-id>/dev/coding-standard/configs/`                 |
| Summary                 | `spor/runs/<run-id>/dev/coding-standard/summary.md`               |

`standard.json` shape: `{ run_id, generated_at, languages: { <lang>: { base_standard, formatter, linter, severity_overrides, deviations } }, cross_language: { ... } }`.

The `configs/` subdirectory contains generated config snippets per tool (`pyproject.toml` snippet for ruff; `.eslintrc.json` snippet; `clippy.toml`) — not full configs, just the rule selection that codifies the standard.

## Error Handling

- **Unsupported language** — fail with `{ error: "language_not_supported", language, supported }` listing the languages the skill currently has standards for.
- **No language specified** — fail.
- **Quality attributes file present but unreadable** — degrade gracefully: emit standard with default severity, note the degraded mode in `summary.md`.

## Definition of Done

1. Every named language has `base_standard`, `formatter`, `linter` fields populated.
2. Severity overrides (if any) are justified by quality-attribute pointers.
3. Deviations are documented (or the list is empty for pure-community-standard adoption).
4. `summary.md` is ≤ 200 words and lists languages, formatters, linters, and any cross-language common rules.
