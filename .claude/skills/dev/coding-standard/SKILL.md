---
name: dev-coding-standard
description: Establish the project's coding standards (language conventions, formatting, lint rules) consistent with the architecture's quality attributes.
metadata:
  canonical_name: dev/coding-standard
  produces:
  - dev/coding-standard/standard.json
  - dev/coding-standard/configs/
  promotes_to: coding-standard
  kind: capability
  exec: llm
---
# `dev/coding-standard`

## When to Use

Use this skill once per project (and on revisions when the language stack changes) to author the project's `CodingStandard`: a curated set of language-specific conventions, formatter config, and lint rules. The output is a *standard reference*, not boilerplate config dumped from a tool.

Do **not** use this skill to author build/CI configs (separate concern) or to enforce existing standards on a codebase (that's tooling, not authoring).

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.languages[]` — primary language(s) of the project (e.g. `["typescript"]`, `["python", "rust"]`). Required when no `tech_profile_path` is supplied; profile-derived if a tech profile pins the language.
- `parameters.component_set_path` (optional) — `ComponentSet` (per-component language hints if components diverge).
- `parameters.quality_attributes_path` (optional) — `arch/quality.json` (modifiability emphasis ⇒ stricter linting on cyclomatic complexity, etc.).
- `parameters.tech_profile_path` (optional) — path to a merged effective tech profile (a single JSON document produced by the orchestrator's profile-resolution bootstrap). Profile defaults populate language(s), formatter, linter, severity overrides, and cross-language fields when not explicitly provided.
- `parameters.industry_profile_path` (optional) — path to an industry profile. Influences severity overrides only when an industry profile asserts coding-standard-relevant principles (e.g. medical-device coding-rule strictness).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` per `specorigin/configs/paths.yaml`; the orchestrator supplies concrete paths at dispatch (`parameters.output_dir`). Never hardcode a data root. Emitted *code* only stages under `<run-dir>` — it reaches the workspace source tree via governed integration, never `<artifacts-dir>`.

## Skill Execution

**Methodology** — primary references: language-community style guides (PEP 8 / Effective Java / TypeScript Deep Dive / rustfmt rationale) + ISO/IEC 25010 maintainability characteristics. Full catalog: `docs/methodology/dev-scope.md` (dev/ uses an aggregate-citation approach — no single Foundation-Level body). Adopt the established standard for each language; deviations require a per-deviation rationale.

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

### Profile sensitivity

This skill is profile-sensitive. The orchestrator pre-merges the project's effective profiles (resolving `includes` and project-description-driven composition) and provides them as **single merged paths** via `parameters.industry_profile_path` and `parameters.tech_profile_path`. Skills do **not** load raw profile YAML or perform merging.

The tech profile (when present) drives language choice, formatter, linter, severity overrides, and cross-language conventions. Read `defaults.dev.coding-standard.*` from the merged tech-profile document:

- `defaults.dev.coding-standard.languages.<lang>.base_standard` — overrides the default community style guide for that language.
- `defaults.dev.coding-standard.languages.<lang>.formatter` — `{ tool, version, config }` overriding step 1 defaults.
- `defaults.dev.coding-standard.languages.<lang>.linter` — `{ tool, version, extends }` overriding step 1 defaults.
- `defaults.dev.coding-standard.languages.<lang>.severity_overrides[]` — appended to severity overrides, keyed by lint rule id.
- `defaults.dev.coding-standard.cross_language` — replaces cross-language conventions wholesale.

The industry profile (when present) contributes via `principles[]` with `binds_to` containing `dev.coding-standard`: lift the corresponding lint-rule severities for `must`-severity principles (e.g. `must` security principle → escalate `eslint-plugin-security` rules from warn to error).

**Precedence within this skill** (after merge has already happened upstream):

1. Explicit `parameters.*` from the user / orchestrator (e.g. user-provided `parameters.languages: ["java"]`).
2. Industry-profile `must`-severity principles binding to `dev.coding-standard` (escalate severities).
3. Tech-profile `defaults.dev.coding-standard.*` (these are the effective defaults).
4. Industry-profile `should`-severity principles (informational nudges).
5. Skill's own default (when no profile is pinned).

If an unrecognized field appears under `defaults.dev.coding-standard.*`, emit a `summary.md` warning (not a hard fail) so profiles can ship ahead of skill awareness.

**Dispatch mode hint:** *light*. Fast structured authoring against a small input.

## Outputs

| Output                  | Path                                                              |
| ----------------------- | ----------------------------------------------------------------- |
| Coding standard         | `<run-dir>/dev/coding-standard/standard.json`            |
| Per-language config refs | `<run-dir>/dev/coding-standard/configs/`                 |
| Summary                 | `<run-dir>/dev/coding-standard/summary.md`               |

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
