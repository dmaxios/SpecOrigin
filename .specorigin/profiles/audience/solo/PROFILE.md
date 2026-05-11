# Audience profile — `solo`

**Team size:** 1 person doing everything (developer + PM + designer + QA + sec).

## When to use

Pin `profiles.audience: solo` in `.specorigin/configs/project.yaml` when:
- A single individual is the entire team for the project (side project, MVP build, indie hacker, hobby project, prototype).
- No code-review partner is available, by intent or circumstance.
- No PM tool / project-tracking ceremony is wanted.
- Status reports would have no second audience.

Do **not** pin `solo` simply because the team is small but multi-person — use `small-team` for 2–10 people, even if some scopes (e.g. design, sec) effectively have a team of one. The distinguishing factor is whether *coordination across humans* is needed at all.

## What this profile changes

Compared to the default `small-team` profile, `solo`:

- **Omits RACI matrices entirely.** A one-person table is informationless.
- **Strips stakeholder maps to customer + external dependencies.** Self is implicit.
- **Allows self-review with a checklist** for code review. No multi-reviewer requirement.
- **Removes periodic status reports.** Commit log + decision log carry the same information.
- **Keeps ADR / decision-log discipline.** Future-self has no memory; ADRs are a memory aid.
- **Collapses multi-approver governance gates** to single self-check (the operator's call).

## What this profile does NOT change

Methodology grounding stays. The framework still follows IREB / iSAQB / ISTQB / UXQB / IPMA — the *artifacts those methodologies produce* are produced; only their *team-coordination overlays* are removed.

The skill set is unchanged. A solo developer still benefits from running `arch/component-design`, `dev/coding-standard`, `qa/test-cases`, etc. — these are individual practices regardless of team size.

## Methodology grounding

IPMA ICB 4.0 remains the primary methodology underwriting pm/ skills regardless of audience profile. This profile is an artifact-template overlay specifically for solo work — it removes the parts of IPMA's prescriptions that assume multi-person teams (stakeholder negotiation, formal communication plans, multi-stakeholder governance) without removing the parts that apply universally (purpose, scope, success criteria, risk awareness, decision discipline).

## Integration defaults

`solo` pre-assumes:
- **Version control:** git, GitHub (or GitLab) for hosting + Issues for lightweight tracking.
- **No PM tool wiring.** Future `integration/<target>/` skills can still be invoked manually if the operator wants Jira / Linear / Notion / etc.; they are not in the default pipeline.
- **No Slack / chat integration.** Solo work has no in-team channel.

## Composition

Custom `solo`-derived profiles can compose via `includes: [audience/solo]` in their YAML, then override or add principles. Typical use: a solo developer in a regulated domain who needs solo-scale governance but with audit-trail discipline above the default.
