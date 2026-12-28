# Git-history audit — pre-public readiness

- **Date:** 2026-07-19
- **Scope:** full git history of `pre-specorigin` (165 commits, all branches), pre-publication check per the provenance discipline (ADR-001 §Provenance)
- **Tools:** trufflehog v3 (full-history scan), pattern sweep over `git log -p --all`, object-size and author analysis

## Findings

### Secrets — CLEAN

- **trufflehog, full history:** exactly **one** unverified finding — `ghp_aaaabbbbccccddddeeeeffffgggghhhhiiii` in `tests/artifact-gates.test.ts:281`. This is a **deliberate synthetic fixture**: the test writes a fake GitHub-PAT-shaped string into a sandbox file to assert the per-artifact secret gate *catches* it (the adjacent assertion reads "real rule table catches an inlined GitHub PAT"). The `aaaabbbbcccc…` pattern is self-evidently non-real and unverifiable. No action required; noted here so future scans have a documented allowlist rationale.
- **Pattern sweep** (`BEGIN … PRIVATE KEY`, `sk-ant-`, `sk-proj-`, `AKIA…`) over every diff in history: **0 hits**.

### Identity / provenance surface — CLEAN

- Single author across all 165 commits: `D. Maxios <dmaxios@users.noreply.github.com>` (author identity normalised to the noreply address by the 2026-12-28 history rewrite). No stray corporate identities, no accidental employer email leakage.
- Largest blob in history: 89 KB (a prior `measurement/baseline/run.ts` revision). No large binaries, no accidentally-committed archives.

### Terminology — SCANNED (2026-07-25)

The author supplied the forbidden-term list via private channel (the list itself is deliberately **not** recorded here or anywhere in the repo — committing it would leak it). Scan: word-boundary, case-insensitive, full history all refs + working tree, **8 author-supplied terms + 2 derived personal identifiers**.

- **Result: zero hits** for all proprietary/personal terms, with one exception: the author's personal email address, introduced 2026-07-19 by the security-contact addition (a framework-side mistake, not a historical artifact). **Remediated**: contact replaced with the public project identity, and the introducing history rewritten (`git filter-branch` over the develop-only range) so the address exists in no reachable commit.
- Two supplied terms are common English words; every occurrence in the repo (the FIRE dispatch-phase label and ordinary verb usage) was reviewed and judged generic dictionary usage, not codename reference — retention author-confirmed 2026-07-25.
- Generic copied-artifact markers (confidential / internal-use-only / third-party copyright): zero across history.

**Verdict: audit passed.** The keep-history recommendation stands unconditionally.

## Squash-or-keep recommendation: **KEEP the history**

The initial working assumption was that a squashed fresh-start might be the safer public posture. The audit inverts that: this history is **provenance evidence**, not liability. 165 conventionally-formatted commits by a single identity, documenting dated, incremental, independent development from ADR-001 onward — with the ADR amendment trails cross-referencing the commits — is exactly the artifact that *supports* the independent-original-work claim. Squashing would destroy evidence while protecting nothing (there are no secrets to bury). Condition: the terminology scan above must pass first, since history is forever once public.

## Phase 1 measurement readiness (companion check)

The measurement harness is live-ready: `npm run measure:baseline -- --dry-run` completes green (baseline arm estimate ≈ 86k input tokens/iteration). Firing the real comparison requires an operator decision (API spend):

```bash
ANTHROPIC_API_KEY=… npm run measure:baseline            # baseline arm
# SpecOrigin arm: run the pipeline in Claude Code, then
npm run measure:tally -- <session-transcript.jsonl> --label specorigin --output measurement/runs/<id>/specorigin/tokens.json
```

The token-gates verdict (ADR-005: phase-1 floor 0.30 net of planner envelope) then computes from the two `tokens.json` files. Per-run telemetry (v0.4.0+) means every future run adds data points automatically.

---

*This audit derives from the repository's own history; no external sources consulted.*
