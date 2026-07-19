---
name: sec-sast-wrapper
description: Run static application security testing (SAST) tools over a source tree; normalize findings to the SpecOrigin shape.
metadata:
  canonical_name: sec/sast-wrapper
  produces:
  - sec/sast-wrapper/findings.json
  - sec/sast-wrapper/raw-output.json
  kind: capability
  exec: deterministic
---
# `sec/sast-wrapper`

## When to Use

Use this skill when a source tree is in scope for a security review and a SAST profile is configured (or a Phase 2 default is acceptable). Typical positions:

- In a standalone `sec/`-primary review when code is the audit subject.
- Recommended via consultation from `arch/plan` when a component has notable input-handling surface (public API, file uploads, user-controlled command construction).

This skill is a **tool wrapper**, not a from-scratch analyzer. Defer to established SAST tools (Semgrep, CodeQL, language-specific linters with security rules) rather than re-implementing detection.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.target_path` — path to the source tree.
- `parameters.tool` (optional) — `semgrep | codeql | bandit | brakeman | eslint-security`. Default: `semgrep` (multi-language, fast, broad rule coverage).
- `parameters.ruleset_path` (optional) — path to a tool-specific rule pack. Phase 2 default: tool-bundled `auto` or equivalent broad-coverage ruleset.
- `parameters.languages[]` (optional) — language hints for tools that need them (CodeQL, Semgrep). Default: auto-detect.
- `parameters.severity_threshold` (optional, default `info`) — discard findings below this severity.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary references: tool-wrapper pattern (Semgrep default; CodeQL/Bandit/Brakeman/ESLint-security alternates); OWASP Top 10 + CWE Top 25 for finding classification; SARIF for cross-tool normalization. Full catalog: `docs/methodology/sec-scope.md` (sec/ uses an OWASP-centered aggregate-citation approach). The skill wraps the chosen SAST tool, normalizes its output to the SpecOrigin `SastFindings` shape, classifies by severity and CWE, and emits. **Deterministic** — no LLM round-trips for the wrapping itself; LLM judgment may be invoked downstream for triage workflows but is not part of this skill.

Procedure:

1. **Verify tool availability.** If the tool isn't on PATH, fail with install guidance.
2. **Build the invocation:**
   - Default ruleset for the tool, or the user-supplied `ruleset_path`.
   - Language hints honored.
   - Output format: tool-native JSON (SARIF when supported, since SARIF is the runtime-neutral standard).
3. **Run the tool** with a generous timeout (default 15 minutes; SAST is slower than secret scanning).
4. **Normalize findings** to:
   - `id` — `SAST-<NNNN>` (deterministic from rule + path + line range).
   - `tool` — name + version.
   - `rule_id` — tool's rule identifier.
   - `cwe[]` — Common Weakness Enumeration ids when the tool reports them.
   - `severity` — `critical | high | medium | low | info`. Map from tool-native severity.
   - `target` — `{ file, line_start, line_end, commit? }`.
   - `description` — short rule description.
   - `recommendation` — tool-supplied or rule-bundled remediation guidance.
   - `confidence` — tool's confidence/precision rating where supplied.
5. **Apply severity threshold.** Discard findings below `severity_threshold`.
6. **Deduplicate** identical findings on the same line range (some tools report once per ruleset; others per scanner).
7. **Severity rollup.**
   - Any `critical` → `block`.
   - Any `high` → `block` (warn-only when `severity_threshold` is configured higher).
   - Otherwise → `warn` if any findings, `clean` if none.

**Dispatch mode hint:** *light* (wrapper); the heavy work is the underlying tool. The runtime spends most of its time waiting for the tool to complete.

## Outputs

| Output            | Path                                                              |
| ----------------- | ----------------------------------------------------------------- |
| Findings          | `<run-dir>/sec/sast-wrapper/findings.json`               |
| Tool raw output   | `<run-dir>/sec/sast-wrapper/raw-output.json` (SARIF)     |
| Summary           | `<run-dir>/sec/sast-wrapper/summary.md`                  |

`findings.json` shape mirrors `secret-scan` but with the SAST-specific fields: `cwe[]`, severity 5-level, line ranges instead of single lines.

## Error Handling

- **Tool not on PATH** — fail with installation guidance. No silent fallback.
- **Ruleset path invalid** — fail.
- **Tool reports parse error** (corrupt source, unsupported language) — fail with the tool's stderr captured. Partial coverage is a different signal than success.
- **Zero findings on a non-trivial source tree** — succeed but flag in `summary.md` as suspicious. Likely indicates a misconfigured ruleset or unsupported language.

## Definition of Done

1. The SAST tool ran to completion or timed out cleanly.
2. Every finding has `id`, `rule_id`, `cwe[]` (when available), `severity`, `target`, and `recommendation`.
3. `severity_rollup` is consistent with the active threshold.
4. `summary.md` is ≤ 200 words and lists severity tally, top findings, and the tool/ruleset used.
5. The raw SARIF (or tool-native) output is preserved alongside the normalized findings for downstream tooling.
