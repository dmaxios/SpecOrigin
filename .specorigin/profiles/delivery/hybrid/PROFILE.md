# Delivery profile: Hybrid

**Status:** v4 Phase 3 baseline (default delivery profile)
**Owner:** SpecOrigin reference profiles working group
**Schema:** validates against [Profile.schema.yaml](../../../schemas/Profile.schema.yaml) with `kind: delivery`

## Purpose

The hybrid delivery profile customizes pm/, dev/, and qa/ skills for projects that combine phase-level milestones (classical-style) with sprint-cadence detail (agile-style) inside each phase. This is the **default delivery profile** when neither classical nor agile fits cleanly — most real-world projects combine elements of both.

Right for:

- Projects with regulatory or contractual phase boundaries but iterative intra-phase work
- Multi-vendor coordination where major milestones must align across organizations but each vendor's internal cadence is sprint-bound
- Long programmes that mix discovery-heavy phases (favoring agile) with implementation-heavy phases (favoring classical-style commitment)
- Teams transitioning from classical to agile (or vice versa) — pinning hybrid acknowledges the mixed reality
- Default choice when delivery_style is genuinely ambiguous

## What it changes

The profile sets `delivery_style: hybrid`, propagated as `parameters.delivery_style: hybrid` to every style-aware skill and as input to every style-aware planner. Concretely:

| Skill / Planner | Behavior under hybrid |
|---|---|
| `pm/charter` | Hybrid template (phase roadmap + MVP scope per phase + sprint cadence + phase gates + working agreements) |
| `pm/schedule` | Phase-level Gantt with rolling-wave sprint-roadmap inside each phase |
| `pm/status-report` | Two-tier cadence: phase-end summary for sponsors + per-sprint review for team; metrics layered |
| `pm/governance-check` | Adds 4 layered policy overlays: 2 stage-gate (classical) + 2 sprint/DoD (agile) |
| `pm/planner` | Bootstrap unchanged; recommended re-run cadence at phase boundaries + sprint events |
| `dev/refine-prp` | Layered decomposition: full-upfront WBS at phase level + rolling-wave inside phases |
| `dev/decompose-tasks` | Phase tasks (deliverable-shaped) + sprint stories (INVEST-shaped) layered |
| `dev/test-strategy` | Phase-end E2E + acceptance testing + per-sprint TDD/CI; full pyramid with phase-end emphasis |
| `qa/test-plan` | Phase-bound plan with sprint-bound refinement; entry/exit framed as phase gates + DoR/DoD |

## Why hybrid is the default

Pinning `delivery/hybrid` (or leaving `delivery_style: hybrid` as the project-config default) is the **most honest** choice when:

- The project has external commitments that lock major dates (regulatory submission deadlines, contractual milestones, vendor coordination points) **AND** the team operates iteratively within those commitments
- Internal stakeholders expect milestone-shaped reporting **AND** the team expects sprint-shaped execution
- The project hasn't yet committed to a single methodology school (transitions, or coexistence with other teams using different methods)

Forcing classical or agile when the reality is hybrid creates artifacts that don't match how the team actually works. Hybrid acknowledges the mix instead of pretending it doesn't exist.

## Methodology grounding

This profile carries an *artifact-template overlay* on top of the underlying scope methodology bodies:
- pm/ skills: IPMA ICB 4.0 (primary, style-agnostic) + PRINCE2 Agile + PMBOK 7 + Disciplined Agile (this profile's overlay)
- dev/ skills: dev/ aggregate (primary, style-agnostic) + layered WBS + INVEST patterns (this profile's overlay)
- qa/ skills: ISTQB CTFL (primary, style-agnostic) + IEEE 829 phase-test + DoR/DoD (this profile's overlay)

The underlying methodology body **does not change** with delivery style — only the artifact templates and reporting cadences do. See [docs/methodology/pm-scope.md §Delivery-style overlay](../../../../docs/methodology/pm-scope.md#delivery-style-overlay) for the catalogued reference frame.

## Composition

Custom delivery profiles can include this baseline:

```yaml
# example: a hybrid-with-quarterly-PI profile
$id: "urn:specorigin:profiles:hybrid-quarterly-pi:1"
kind: delivery
name: hybrid-quarterly-pi
includes:
  - delivery/hybrid
delivery_style: hybrid
defaults:
  pm.schedule:
    phase-length: "13 weeks (matches SAFe Program Increment)"
  pm.status-report:
    additional-cadence: "PI inspect-and-adapt at each phase end"
```

## When to choose a different profile

Pin `delivery/classical` instead when:
- All work is governance-required to be baseline-locked (no intra-phase scope adaptation)
- EVM-driven monitoring is mandatory at every level
- No iterative cadence is in place

Pin `delivery/agile` instead when:
- All work is iterative; no external phase-gate commitments
- Continuous-delivery / continuous-deployment is the operational model
- Scope is fully adaptive at every level

## Maintenance

Review annually. Major bumps if:
- PMBOK / PRINCE2 Agile editions change in ways that affect the hybrid template
- A new layered methodology pattern (e.g. dual-track agile, Spotify model variants) warrants a sibling profile
- The classical / agile baselines bump versions in ways that affect the hybrid composition
