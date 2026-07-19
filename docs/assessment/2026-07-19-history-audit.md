# Git-history audit — pre-public readiness

- **Date:** 2026-07-19
- **Scope:** full git history of `pre-specorigin` (165 commits, all branches), pre-publication check per the provenance discipline (ADR-001 §Provenance)
- **Tools:** trufflehog v3 (full-history scan), pattern sweep over `git log -p --all`, object-size and author analysis

## Findings

### Secrets — CLEAN

- **trufflehog, full history:** exactly **one** unverified finding — `ghp_aaaabbbbccccddddeeeeffffgggghhhhiiii` in `tests/artifact-gates.test.ts:281`. This is a **deliberate synthetic fixture**: the test writes a fake GitHub-PAT-shaped string into a sandbox file to assert the per-artifact secret gate *catches* it (the adjacent assertion reads "real rule table catches an inlined GitHub PAT"). The `aaaabbbbcccc…` pattern is self-evidently non-real and unverifiable. No action required; noted here so future scans have a documented allowlist rationale.
- **Pattern sweep** (`BEGIN … PRIVATE KEY`, `sk-ant-`, `sk-proj-`, `AKIA…`) over every diff in history: **0 hits**.

### Identity / provenance surface — CLEAN

- Single author across all 165 commits: `dmaxios <dmaxios@ymail.com>`. No stray corporate identities, no accidental employer email leakage.
- Largest blob in history: 89 KB (a prior `measurement/baseline/run.ts` revision). No large binaries, no accidentally-committed archives.

### Terminology — ONE OPEN ITEM (author input required)

The provenance discipline forbids proprietary terminology. An automated scan can only check terms it is given — **the author must supply the term list** (names/vocabulary from any prior proprietary context that must not appear). Once supplied:

```bash
git log -p --all | grep -inE 'term1|term2|…'
```

Until that scan runs and returns 0, this audit is *conditionally* passed.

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
