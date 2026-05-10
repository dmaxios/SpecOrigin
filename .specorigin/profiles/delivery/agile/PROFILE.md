# Delivery profile: Agile

**Status:** v4 Phase 3 baseline
**Owner:** SpecOrigin reference profiles working group
**Schema:** validates against [Profile.schema.yaml](../../../schemas/Profile.schema.yaml) with `kind: delivery`

## Purpose

The agile delivery profile customizes pm/, dev/, and qa/ skills for projects that follow Scrum / SAFe / Disciplined Agile / Lean delivery methodologies. Right for:

- Product-development work where scope evolves through learning
- Teams operating on sprint cadence (typically 1-2 weeks)
- Continuous-delivery / continuous-deployment contexts
- Lean / agile organizational methods established
- SaaS / platform teams shipping incrementally
- Discovery-heavy work where requirements crystallize through use

## What it changes

The profile sets `delivery_style: agile`, propagated as `parameters.delivery_style: agile` to every style-aware skill and as input to every style-aware planner. Concretely:

| Skill / Planner | Behavior under agile |
|---|---|
| `pm/charter` | Lean vision charter (vision + problem + MVP scope + working agreements + DoD + cadence + stakeholders) |
| `pm/schedule` | Roadmap (themes/epics) + first 1-2 sprints planned in detail; subsequent sprints rolling-wave |
| `pm/status-report` | Sprint review summary with velocity, burndown/burnup, cycle time, blockers; cadence per sprint |
| `pm/governance-check` | Adds 4 sprint/DoD policy overlays: DoD-present, release-readiness, cadence-declared, velocity-plan |
| `pm/planner` | Bootstrap unchanged; recommended re-run cadence per sprint review + per release/PI |
| `dev/refine-prp` | Walking-skeleton-first; only next 1-2 release horizons fully decomposed; placeholder buckets for later |
| `dev/decompose-tasks` | INVEST stories with vertical slicing; story-point estimation; smaller granularity threshold (8 vs 12) |
| `dev/test-strategy` | Continuous + shift-left + TDD encouraged; pyramid weighted toward unit + integration + contract |
| `qa/test-plan` | Lightweight plan with Definition of Ready / Definition of Done per level; sprint-bounded test cadence |

## Methodology grounding

This profile carries an *artifact-template overlay* on top of the underlying scope methodology bodies:
- pm/ skills: IPMA ICB 4.0 (primary, style-agnostic) + Scrum Guide / SAFe / Disciplined Agile / PRINCE2 Agile (this profile's overlay)
- dev/ skills: dev/ aggregate (primary, style-agnostic) + INVEST + vertical slicing + *Continuous Delivery* (this profile's overlay)
- qa/ skills: ISTQB CTFL (primary, style-agnostic) + Scrum / SAFe lightweight quality plan + Continuous Delivery shift-left (this profile's overlay)

The underlying methodology body **does not change** with delivery style — only the artifact templates and reporting cadences do. See [docs/methodology/pm-scope.md §Delivery-style overlay](../../../../docs/methodology/pm-scope.md#delivery-style-overlay) for the catalogued reference frame.

## Composition

Custom delivery profiles can include this baseline:

```yaml
# example: a SAFe-PI-quarterly profile composing on top of agile
$id: "urn:specorigin:profiles:safe-pi-quarterly:1"
kind: delivery
name: safe-pi-quarterly
includes:
  - delivery/agile
delivery_style: agile
defaults:
  pm.schedule:
    program-increment-length: "13 weeks (5 sprints + 1 IP)"
  pm.status-report:
    additional-cadence: "per-PI inspect-and-adapt event"
```

## When NOT to use

Pin `delivery/classical` instead when:
- Stage-gate funding / regulatory milestones drive cadence
- Fixed-price / fixed-scope contracts require baseline lock for variance tracking
- Multi-vendor coordination demands EVM-driven monitoring
- Audit-grade traceability requires comprehensive upfront documentation

Pin `delivery/hybrid` when:
- Major phase boundaries are governance-required (regulatory, contractual) but intra-phase work is iterative
- Long programmes mix milestone-shaped and iteration-shaped work
- Teams transitioning from classical to agile (or vice versa)

## Maintenance

Review annually. Major bumps if:
- Scrum Guide major revision changes core terminology / events
- A new agile-flavored framework warrants a sibling baseline (e.g. dedicated SAFe profile)
- Continuous Delivery / DevOps practices evolve in ways that materially shift the test-strategy emit shape
