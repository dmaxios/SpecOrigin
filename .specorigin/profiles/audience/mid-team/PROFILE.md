# Audience profile — `mid-team`

**Team size:** 10–50 people.

## When to use

Pin `profiles.audience: mid-team` when:
- The project has 10–50 contributors across distinct roles (PM, lead architect, lead dev, QA lead, security lead, UX lead, designer, possibly more).
- Roles are clearly separated; cross-role overlap is the exception, not the rule.
- Code review with 2+ reviewers per change is the policy.
- Governance gates require multi-approver sign-off with audit trail.
- The team uses a full enterprise toolchain (Jira + Confluence + Slack + dedicated code review platform).

Above 50 people, this profile breaks down — additional structure (program / portfolio management) is needed that the framework doesn't yet model. An `enterprise` audience profile may be authored if demand emerges.

## What this profile changes

Compared to the default `small-team`, `mid-team`:

- **Full RACI** populated with distinct roles. Every accountability is owned by exactly one named role; consulted + informed columns are explicit.
- **Stakeholder map** records 10–25 stakeholders across internal + external parties.
- **Code review** requires 2+ approvers per change. CODEOWNERS routes to qualified reviewers.
- **Status reports** run on a fixed cadence (weekly or per-sprint), structured templates, targeted to specific audiences (team / leadership / customer).
- **Governance gates** require multi-approver sign-off with audit trail (who reviewed what, when, with what caveats).
- **Decision-log discipline** is mandatory across all scopes, not just arch/.
- **Risk register** tracks 12–30 risks across 7 categories (adds compliance / market / vendor on top of the small-team set).

## Methodology grounding

Same methodologies as other audience profiles (IREB / iSAQB / ISTQB / UXQB / IPMA). The mid-team profile dials up the ceremony parts that those methodologies prescribe for larger teams — RACI completeness, multi-approver gates, evidence-of-review audit trails. These prescriptions exist in the methodologies; the audience profile decides when they're load-bearing.

## Integration defaults

`mid-team` pre-assumes:
- **Version control:** GitHub Enterprise, GitLab, Bitbucket Server, or similar; not the public/free tier.
- **Project tracking:** Jira (most common at this scale), Linear Enterprise, or equivalent.
- **Documentation:** Confluence (most common), Notion Enterprise, or similar.
- **Communication:** Slack (most common), Microsoft Teams, or similar — with mandatory integration-layer wiring for status notifications.

## Composition

Mid-team projects almost always pin a delivery profile (typically `agile` for product work, `classical` for regulated / fixed-scope work, `hybrid` for portfolios). Custom `mid-team`-derived profiles are common for specific domain conventions (e.g. a `mid-team-regulated-pharma` profile that adds GxP audit-trail principles).
