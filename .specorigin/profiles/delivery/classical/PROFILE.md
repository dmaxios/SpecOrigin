# Delivery profile: Classical

**Status:** v4 Phase 3 baseline
**Owner:** SpecOrigin reference profiles working group
**Schema:** validates against [Profile.schema.yaml](../../../schemas/Profile.schema.yaml) with `kind: delivery`

## Purpose

The classical delivery profile customizes pm/, dev/, and qa/ skills for projects that follow PRINCE2 / PMBOK-style stage-gate methodologies. Right for:

- Regulated industries with milestone-based regulatory submissions (medical, energy, financial)
- Government / public-sector procurement with defined phases and acceptance gates
- Fixed-price / fixed-scope contracts where baseline lock matters for variance tracking
- Multi-year programmes where EVM-driven monitoring is the norm
- Teams familiar with PRINCE2 / PMI Methods

## What it changes

The profile sets `delivery_style: classical`, which the resolver propagates as `parameters.delivery_style: classical` to every style-aware skill and as input to every style-aware planner. Concretely:

| Skill / Planner | Behavior under classical |
|---|---|
| `pm/charter` | PRINCE2 PID-style template (13 sections including business case, controls, configuration management, etc.) |
| `pm/schedule` | WBS + Gantt + Critical Path Method; baseline-locked; Critical-Chain aggregated buffer |
| `pm/status-report` | PRINCE2 Highlight Report template with EVM metrics (PV, EV, AC, CPI, SPI) |
| `pm/governance-check` | Adds 3 stage-gate policy overlays: baseline-locked, stage-gates-defined, EVM-ready |
| `pm/planner` | Bootstrap unchanged; recommended re-run cadence at stage gates and CCB outcomes |
| `dev/refine-prp` | Full upfront decomposition; PERT / 3-point estimation; critical path across entire PRP |
| `dev/decompose-tasks` | Deliverable-centric tasks; hour-bound estimates; baseline-aligned for EVM tracking |
| `dev/test-strategy` | Phase-bound testing (tests-after-build); balanced pyramid with prominent system-test phase |
| `qa/test-plan` | Full IEEE 829 plan; phase-bound entry/exit criteria; explicit test-design → execution → closure phases |

## Methodology grounding

This profile carries an *artifact-template overlay* on top of the underlying scope methodology bodies:
- pm/ skills: IPMA ICB 4.0 (primary, style-agnostic) + PRINCE2 / PMBOK 6 templates (this profile's overlay)
- dev/ skills: dev/ aggregate (primary, style-agnostic) + PMBOK 6 WBS templates (this profile's overlay)
- qa/ skills: ISTQB CTFL (primary, style-agnostic) + IEEE 829 phase-test templates (this profile's overlay)

The underlying methodology body **does not change** with delivery style — only the artifact templates and reporting cadences do. See [docs/methodology/pm-scope.md §Delivery-style overlay](../../../../docs/methodology/pm-scope.md#delivery-style-overlay) for the catalogued reference frame.

## Composition

Custom delivery profiles can include this baseline:

```yaml
# example: a classical-with-extra-governance profile
$id: "urn:specorigin:profiles:classical-with-pmo-board:1"
kind: delivery
name: classical-with-pmo-board
includes:
  - delivery/classical
delivery_style: classical
defaults:
  pm.governance-check:
    extra-policies:
      - GP-CL-PMO-CHARTER-SIGNOFF
```

Outer profile fields override included ones per ADR-004 §Merge-semantics.

## When NOT to use

Pin `delivery/agile` instead when:
- Scope is expected to evolve through learning (most product-development work)
- Iteration cadence is the operational tempo (sprints / PIs)
- Customer feedback drives next-iteration priorities
- Lean / agile organizational cadence is established

Pin `delivery/hybrid` when:
- Major phase boundaries are governance-required but intra-phase work is iterative
- Long programmes mix regulatory milestones (classical-shaped) with feature delivery (agile-shaped)
- Teams in transition between classical and agile

## Maintenance

Review annually. Major bumps if:
- PRINCE2 / PMBOK editions change in ways that materially affect template choice
- A new stage-gate-flavored governance pattern (e.g. Stage-Gate® Innovation Process) warrants a sibling profile
