# Audience profile — `small-team` (default)

**Team size:** 2–10 people. Default audience profile.

## When to use

Pin `profiles.audience: small-team` (or omit — this is the default) when:
- 2–10 people are involved across the SDLC, possibly with role overlap (one person doing PM + architect, another doing dev + QA).
- Roles are recognizable but not strictly partitioned.
- Code review is feasible with one reviewer per change.
- A lightweight PM tool (Linear, GitHub Projects, Notion) is in use.
- Status updates are read by the team and maybe one external stakeholder.

## What this profile changes

This is the framework's *default* — most behavior described in the base skills assumes this audience. Compared to `solo`:

- **RACI exists** but is compact; role overlap allowed (one person may be both A and R for many tasks).
- **Stakeholder map** records 5–10 stakeholders including the immediate team.
- **Code review** = one reviewer; CODEOWNERS suggests reviewers but doesn't force two.
- **Status reports** run on the project's chosen delivery cadence, ≤ 1 page.
- **Governance gates** require one approver per gate; self-sign-off allowed when no qualified second exists, recorded.

Compared to `mid-team`:
- RACI is compact, not full; role overlap allowed.
- One reviewer instead of two.
- Single-approver governance instead of multi-approver.
- Lighter integration toolchain.

## Methodology grounding

IREB / iSAQB / ISTQB / UXQB / IPMA all apply at full strength. The small-team profile doesn't strip methodology rigor — it just calibrates artifact-template overlays to the team's realistic capacity. A 5-person team running this profile is doing the same methodology a 50-person team would; the *amount of ceremony* is different.

## Integration defaults

`small-team` pre-assumes:
- **Version control:** GitHub or GitLab.
- **Project tracking:** Linear, Notion, GitHub Projects, or similar lightweight tool. Jira is usable but typically overweight at this scale.
- **Communication:** optional Slack / chat hooks via integration-layer skills.

## Composition

Most projects compose `small-team` with a delivery profile (typically `agile` for product work, `hybrid` for mixed work) + an industry profile + a tech profile. Custom audience profiles deriving from `small-team` are rare at this size — the baseline is usually sufficient.
