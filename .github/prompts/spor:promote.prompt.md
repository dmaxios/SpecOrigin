---
mode: agent
description: Promote accepted run artifacts into the human-facing docs tree (JUDGE act, ADR-010 D7).
tools:
- run_in_terminal
- read_file
---
# `/spor:promote`

**Path tokens.** Prompt surfaces never hardcode data paths (ADR-010 D1). Tokens resolve via `specorigin/scripts/resolve-roots.ts` from the defaults in [`specorigin/configs/paths.yaml`](../../specorigin/configs/paths.yaml) — anchored targets map to the `.specorigin/` placement map, legacy embedded to the `data_root` layout: `<runs-root>` (all runs), `<run-dir>` (= `<runs-root>/<run-id>`), `<sources-dir>`, `<artifacts-dir>` (promoted, human-facing), `<audit-dir>` (WORM), `<archive-dir>`. `<framework-root>` is the framework repo itself (absolute; from the same resolver) — file-access references to canonical framework files are always `<framework-root>/specorigin/…`, never CWD-relative: in workbench mode the session runs in the *target*, where a bare `specorigin/` does not exist. The orchestrator resolves once at bootstrap and supplies concrete paths at dispatch. Emitted *code* is staged under `<run-dir>/<scope>/<skill-name>/` and lands in the workspace source tree only via governed integration — never under `<artifacts-dir>` or `.specorigin/`.

Promote user-accepted artifacts from a run into the durable docs tree (`<artifacts-dir>/…`). Promotion is what makes an artifact **current truth** — it is consent-gated and executes only the user's JUDGE decision.

## Usage

```
/spor:promote <artifact-path> [--dest <rel-dir>]
```

## Procedure

1. Confirm the user has accepted the named artifact(s) (JUDGE). Selecting *what* to promote is the user's decision — never promote on your own judgment.
2. Run the deterministic promoter (script-first — never move/edit files yourself):

   ```bash
   npx tsx <framework-root>/specorigin/scripts/promote-artifacts.ts <artifact-path> [--dest <rel-dir>]
   ```

   Destination resolves from `--dest` or the producing skill's `promotes_to:` frontmatter. The script: copies byte-identically (SHA-verified — zero content transformation, else the attestation chain breaks), archives a superseded predecessor to `state/archive/`, writes a `.provenance.json` sidecar (run id, sha256, run-lock root hash), and appends a record to `audit/promotion-log.jsonl`.
3. Surface the script's output (destination, hash, lock binding, superseded archive) to the user.

## Notes

- A `no-op` result means the destination already holds identical content.
- If the script reports no destination, the producing skill lacks `promotes_to:` — pass `--dest` or add the frontmatter declaration.
