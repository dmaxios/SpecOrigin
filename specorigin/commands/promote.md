---
name: spor:promote
description: Promote accepted run artifacts into the human-facing docs tree (JUDGE act, ADR-010 D7).
tools: [bash, read]
---
# `/spor:promote`

<!-- include: path-tokens.md -->
<!-- include: route-attribution.md -->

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
