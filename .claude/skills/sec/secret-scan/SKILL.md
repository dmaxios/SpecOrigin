---
name: sec-secret-scan
description: Scan source trees for hardcoded credentials, tokens, and other secrets via wrapped tooling.
metadata:
  canonical_name: sec/secret-scan
  kind: capability
  exec: deterministic
  standalone: true
  produces:
  - sec/secret-scan/findings.json
---
# `sec/secret-scan`

## When to Use

Use this skill when a source tree is in scope for a security review. Typical positions:

- In a standalone `sec/`-primary review when a code path is in scope.
- Recommended via consultation when `arch/integration-design` produces a vendor-specific integration with API-key or token handling.

This skill is a **tool wrapper**, not a from-scratch scanner. Defer to established tools (gitleaks, trufflehog, detect-secrets) rather than re-implementing detection.

## Prerequisites

- `parameters.run_id` — active run id.
- `parameters.target_path` — path to the source tree to scan (directory).
- `parameters.tool` (optional) — `gitleaks | trufflehog | detect-secrets`. Default: `gitleaks` (broad-coverage default; widely available).
- `parameters.tool_config_path` (optional) — path to a tool-specific config file. Phase 2 default: bundled minimal config that catches common patterns.
- `parameters.scan_history` (optional, default `false`) — when `true`, scan git history (slower; catches secrets that were once committed and later removed).

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary references: tool-wrapper pattern (gitleaks default; trufflehog/detect-secrets alternates); OWASP Cheat Sheet on credentials; CWE-798 (Hard-coded Credentials), CWE-259 (Hard-coded Password). Full catalog: `docs/methodology/sec-scope.md` (sec/ uses an OWASP-centered aggregate-citation approach). The skill wraps the chosen tool, normalizes its output to the SpecOrigin `SecretFindings` shape, classifies findings by confidence, and emits. **Deterministic** — no LLM round-trips. The tool reports raw findings; the wrapper deduplicates, classifies, and formats.

Procedure:

1. **Verify tool availability.** Look for the chosen tool on PATH; if missing, fail with installation guidance — do not silently fall back to a different tool (results would not be comparable across runs).
2. **Build the invocation.**
   - Default tool config: bundled rule set covering common API key, JWT, AWS key, GitHub token, generic high-entropy patterns.
   - Custom config from `tool_config_path` overrides.
   - History-mode flag honored.
3. **Run the tool** as a subprocess with a generous timeout (default 5 minutes). Capture stdout, stderr, and exit code.
4. **Normalize findings** to:
   - `id` — `SS-<NNNN>` (deterministic from path + line + rule).
   - `tool` — name + version.
   - `rule` — the tool's rule id that fired (e.g. `aws-access-key`).
   - `confidence` — `high | medium | low`. Map from the tool's verdict where possible; default `medium` for tools without a confidence field.
   - `target` — `{ file, line, commit?, history_only: bool }`.
   - `redacted_match` — partial reveal: first 4 + last 4 chars; full match never written to disk in the SpecOrigin artifact.
   - `recommended_action` — `revoke-and-rotate | confirm-not-secret | exclude-pattern`.
5. **Deduplicate.** Same secret found in multiple files or commits surfaces once with all locations listed.
6. **Severity rollup.**
   - Any `high`-confidence finding → run severity `block`.
   - All `medium`/`low` findings → `warn`.
   - No findings → `clean`.

**Dispatch mode hint:** *light* — the skill is a thin wrapper; the heavy lifting is in the underlying tool. No LLM round-trip.

## Outputs

| Output           | Path                                                              |
| ---------------- | ----------------------------------------------------------------- |
| Findings         | `<run-dir>/sec/secret-scan/findings.json`                |
| Tool raw output  | `<run-dir>/sec/secret-scan/raw-output.txt`              |
| Summary          | `<run-dir>/sec/secret-scan/summary.md`                  |

`findings.json` shape:

```json
{
  "run_id": "...", "scanned_at": "ISO-8601",
  "tool": "gitleaks", "tool_version": "...", "target_path": "...",
  "scan_history": false,
  "findings": [{
    "id": "SS-0001", "rule": "aws-access-key", "confidence": "high",
    "target": { "file": "src/config.ts", "line": 42, "history_only": false },
    "redacted_match": "AKIA...XXXX",
    "recommended_action": "revoke-and-rotate"
  }],
  "tally": { "high": 0, "medium": 0, "low": 0 },
  "severity_rollup": "clean" | "warn" | "block"
}
```

The full unredacted match is **never** written to the artifact. The raw tool output (which may contain full matches) is captured in `raw-output.txt` and that file is gitignored (`measurement/runs/` and `<run-dir>/` patterns); contributors who want full detail consult their local tool output directly.

## Error Handling

- **Tool not on PATH** — fail with `{ error: "tool_unavailable", tool, install_hint }`. Do not fall back.
- **Tool exit code nonzero AND no findings** — fail with raw output captured for diagnosis.
- **Target path missing** — fail.
- **History scan on a non-git directory** — fail with `{ error: "history_scan_requires_git", path }`.

## Definition of Done

1. The chosen tool ran to completion (or timed out cleanly).
2. Every finding has `id`, `rule`, `confidence`, `target`, `redacted_match`, `recommended_action`.
3. No full secret value is written to `findings.json`.
4. `severity_rollup` reflects the highest-confidence findings tally.
5. `summary.md` is ≤ 200 words and lists severity rollup, top findings (redacted), and the tool/version used.

## Standalone

Invoked without a plan: derive the scan root interactively (default: the workspace root), run the wrapped scanner, and report findings directly — governance gates downgrade to advisory (no pm-authored policy exists outside the envelope).
