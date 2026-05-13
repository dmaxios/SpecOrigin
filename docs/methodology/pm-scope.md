# `pm/` scope methodology

## Primary methodology body — IPMA ICB 4.0

The **IPMA Individual Competence Baseline 4.0** (ICB 4.0) is the primary methodology reference for the `pm/` scope, paired with the **IPMA Level D (Certified Project Management Associate / CPMA)** Foundation-Level certification frame.

### Why IPMA ICB 4.0

- **Purpose-built for project management.** International Project Management Association is a federation of national PM bodies (German GPM, Austrian pma, Swiss spm, French AFITEP, etc.).
- **EU/Swiss origin.** IPMA is headquartered in Zurich; aligns with the EU-leaning industry profiles already shipped (`fintech-eu`, `medical-software-de`, `energy-software-de`).
- **Open competence baseline.** ICB 4.0's structure and 28 competence elements are widely published; the certifications are commercial but the reference frame is openly accessible.
- **Competence-based, not method-prescriptive.** ICB describes what a project manager needs to know, do, and demonstrate; it does not prescribe a single process. This pairs well with SpecOrigin's tenet of being runtime-neutral: skills capture *what* a charter / risk-register / status-report should contain, not *which* corporate methodology produces it.
- **Same Foundation-Level pattern as IREB / iSAQB / ISTQB / UXQB.** Level D (CPMA) is the entry-level certification; consistent with the EU-origin Foundation-Level pattern adopted across SpecOrigin scopes.

### ICB 4.0 structure

ICB 4.0 organizes 28 competence elements across three domains:

| Domain | Elements | pm/ skills it underwrites |
| ------ | -------- | ------------------------- |
| **Perspective** (5) | Strategy, Governance/structures/processes, Compliance, Power and interest, Culture and values | charter, decision-log, governance-check, stakeholder-map |
| **People** (10) | Self-reflection/management, Personal integrity, Personal communication, Relationships and engagement, Leadership, Teamwork, Conflict and crisis, Resourcefulness, Negotiation, Results orientation | stakeholder-map (engagement aspects), status-report (communication) |
| **Practice** (13) | Project design, Requirements/objectives, Scope, Time, Organisation/information, Quality, Finance, Resources, Procurement, Plan and control, Risk and opportunity, Stakeholders, Change and transformation | charter, schedule, risk-register, status-report, decision-log, governance-check |

## For skill authors — how to cite

When authoring or updating a SKILL.md under `pm/`, the Methodology block follows this convention:

```md
**Methodology** — primary: IPMA ICB 4.0 §<section> (<short purpose>).
Full catalog: `docs/methodology/pm-scope.md`.
```

Pick the closest matching ICB 4.0 competence element from the §ICB 4.0 structure table above. When a deeper or sub-domain-specific reference is more direct (PMBOK for charter/schedule templates, ISO 31000 for risk, Mitchell-Agle-Wood for stakeholder analysis), prefer cite-both: IPMA ICB 4.0 as the unifying primary, the deeper body as the specific.

**Delivery-style note:** the §Delivery-style overlay below describes how `parameters.delivery_style` adjusts the artifact-template *overlay* — IPMA ICB 4.0 stays primary regardless of delivery profile (classical, agile, or hybrid). Don't cite PRINCE2/Scrum/SAFe as primary in style-aware SKILL.md files; cite them as supplementary template references.

## For auditors — provenance chain

The per-skill mapping table below records each pm/ skill's primary methodology citation and supplementary references. The supplementary reference catalog and provenance rationale further down document the bodies the framework draws on and the discipline that keeps the customization auditable.

### Per-skill mapping

| Skill | Primary citation | Supplementary references |
| ----- | ---------------- | ------------------------- |
| `pm/charter` | IPMA ICB 4.0 §4.7 (Project structures) + §4.8 (Goals, objectives, benefits) | PRINCE2 (Project Initiation Document template); PMBOK Guide (charter chapter); agile project-charter pattern (Lean PM, modern hybrid) |
| `pm/stakeholder-map` | IPMA ICB 4.0 §4.6 (Power and interest) + People-domain elements | Mitchell-Agle-Wood salience model (power × legitimacy × urgency); Mendelow power-interest grid; RACI / RASCI / DACI matrices |
| `pm/risk-register` | IPMA ICB 4.0 §4.11 (Risk and opportunity) | PMBOK risk-management chapter; ISO 31000 risk-management standard; the four mitigation strategies (avoid/transfer/mitigate/accept) |
| `pm/schedule` | IPMA ICB 4.0 §4.13 (Time) | PMBOK schedule management; Critical Path Method (CPM); Critical Chain (Goldratt) for buffer sizing; agile rolling-wave planning |
| `pm/decision-log` | IPMA ICB 4.0 §4.5 (Leadership) + §5.1 (Strategy) | ADR-style structured records (Nygard) adapted for project decisions; "decision velocity" tracking from agile retrospectives |
| `pm/status-report` | IPMA ICB 4.0 §4.10 (Plan and control) + §4.14 (Resources) | PRINCE2 highlight-report template; traffic-light reporting (R/A/G); "what we said we'd do, what we did, what's next" structure |
| `pm/governance-check` | IPMA ICB 4.0 §5.5 (Governance, structures and processes) | configurable policy gates per `configs/pm/governance.yaml` |
| `pm/clarification-handler` | (process-level; no specific element) | (no methodology body needed) |

### Supplementary reference catalog

- **PRINCE2** (PRojects IN Controlled Environments, AXELOS) — UK-origin, process-prescriptive method. Provides explicit artifact templates: Project Initiation Document (PID), Project Plan, Risk Register, Daily Log, Lessons Log, Highlight Report, End Stage Report. These templates align tightly with pm/ skill outputs and are the practical reference when authoring concrete artifacts.
- **PMBOK Guide** (Project Management Body of Knowledge, PMI) — US-origin, framework-based. Earlier editions (6th and prior) used 10 Knowledge Areas + 5 Process Groups; PMBOK 7 reorganized around 12 Principles + 8 Performance Domains. Globally dominant; useful for cross-reference and US/Asia readability.
- **ISO 21500** (Guidance on project management) and **ISO 21502** (Guidance on project, programme and portfolio management) — international standards harmonized with both ICB and PMBOK. Supplementary for organizations that need ISO-aligned references.
- **PRINCE2 Agile** — extension of PRINCE2 for agile environments; useful when pm/ skills are applied to agile-method projects.
- **DSDM Atern / Disciplined Agile** — agile-method frameworks for projects whose lifecycle is sprint-based; cross-reference for status-report cadence.
- **ISO 31000** (Risk management — Guidelines) — international risk-management standard; complements ICB §4.11.
- **Mitchell-Agle-Wood salience model** (1997) — public-domain stakeholder-classification framework (power × legitimacy × urgency).
- **Mendelow power-interest grid** — public-domain stakeholder-prioritization tool.
- **Critical Path Method (CPM)** and **Critical Chain Project Management (Goldratt)** — public-domain scheduling methods.

## Delivery-style overlay

**IPMA ICB 4.0 stays primary across every delivery style** — see the per-skill mapping above. ICB is competence-based and method-agnostic by design, so the *what* a project manager needs to know/do/demonstrate is identical for classical, agile, and hybrid teams. The pm/ scope's `delivery_style` field is an **artifact-template + cadence overlay** layered on top of ICB; it does not replace the methodology.

The pm/ scope reads `delivery_style` from the resolution summary populated by [`resolve-project-profiles.ts`](../../.specorigin/scripts/resolve-project-profiles.ts) — values: `classical | agile | hybrid` (default `hybrid` when unpinned). Set via `profiles.delivery: <name>` in `.specorigin/configs/project.yaml` (see [ProjectConfig.schema.yaml](../../.specorigin/schemas/ProjectConfig.schema.yaml)). Three baselines ship — `classical`, `agile`, `hybrid` — and custom profiles compose on top via the `includes` mechanism (e.g. a `safe-pi-quarterly` profile could include `delivery/agile`). The resolver derives `delivery_style` from the pinned profile's required `delivery_style` field.

When `profiles.delivery` is unset, the resolver silently defaults `delivery_style` to `hybrid` (no profile loaded, no `delivery-profile-effective.json` emitted). The downstream value flows identically: style-aware skills and planners receive `parameters.delivery_style`, which selects a different set of artifact templates and reporting cadences per value. The IPMA competence elements that underwrite each skill (§4.7, §4.8, §4.11, §4.13, §4.10, §4.5, §5.5, etc.) stay constant.

| Value | Artifact-template + cadence overlay (layered on IPMA ICB 4.0) | Resulting artifact shape signals |
| ----- | ------------------------------------------------------------- | -------------------------------- |
| `classical` | PRINCE2 PID + processes + Highlight Report; PMBOK 6 charter chapter + EVM metrics; CPM schedule conventions | PID-style charter; WBS + Gantt + CPM schedule; highlight reports + EVM; stage-gate governance with baseline-locked plans |
| `agile` | Scrum Guide (charter as vision + DoD); SAFe Program Increment cadence; Disciplined Agile lifecycle catalog; PRINCE2 Agile guardrails | Lean vision charter; roadmap + sprint plan; sprint review summaries with velocity/burndown; DoD + release-readiness gates |
| `hybrid` (default) | Combination of the above — phase-level templates with sprint-level templates inside each phase | Mixed: phase milestones with rolling-wave detail; phase-gate governance + per-increment DoD; EVM at phase boundary + velocity within |

`delivery_style` is propagated from the project config through `resolve-project-profiles.ts` into both:

- **`pm/planner`** — reads `delivery_style` and adjusts the *action sequence + cadence*: which artifacts to bootstrap, when to recommend re-runs, which gate-policy overlay to invoke per style. See [`pm.planner.md`](../../.specorigin/planners/pm.planner.md) §"Delivery-style cadence overlay".
- **Each style-aware pm/ skill** — receives `parameters.delivery_style` from the planner's emitted action and adjusts the *artifact emit shape*: section structure, metric set, template references. See the "Delivery-style sensitivity" subsection in each of `charter`, `schedule`, `status-report`, `governance-check`.

These two concerns are orthogonal:

| Concern | Owner | Example |
| ------- | ----- | ------- |
| Action sequence + cadence | `pm/planner` | Classical: pm/status-report bootstrapped once + recurring at stage gates. Agile: bootstrapped + recurring per sprint. Hybrid: bootstrapped + phase-end + sprint-end. |
| Artifact emit shape | Style-aware SKILL.md | Classical pm/status-report: PRINCE2 Highlight Report + EVM metrics. Agile: sprint review summary + velocity/burndown. Hybrid: both. |

A complete delivery-style implementation needs both layers; either alone leaves a hole.

### Delivery-style supplementary references (the overlay catalog)

These bodies are **supplementary** in this scope — they inform per-style artifact templates and cadence patterns, layered on top of IPMA ICB 4.0 (which remains the primary competence-baseline reference for every skill regardless of delivery style):

- **PRINCE2** (PRojects IN Controlled Environments) — UK-origin, AXELOS-managed; canonical classical method with explicit stage gates, products, and processes.
- **PRINCE2 Agile** — extension of PRINCE2 for agile environments; reference for hybrid-style governance.
- **PMBOK Guide 6th ed.** — knowledge-area framework that fits classical projects' artifact set.
- **PMBOK Guide 7th ed.** — principles + performance domains; methodology-agnostic; supports hybrid teams.
- **Scrum Guide** (Schwaber & Sutherland, openly licensed) — canonical reference for Scrum-style agile artifacts.
- **SAFe** (Scaled Agile Framework, Scaled Agile, Inc.) — popular at scale; Program Increment cadence informs `pm/schedule` agile mode.
- **Disciplined Agile (DA)** — PMI-acquired methodology toolkit; explicitly supports lifecycle choice (lean/agile/continuous-delivery).
- **Kanban Method** (David Anderson) — flow-based alternative to sprint-cadenced agile; relevant for projects with continuous delivery rather than fixed iterations.
- **EVM** (Earned Value Management) — variance-against-baseline reporting referenced by `pm/status-report` classical mode.

### Provenance and authorship

Selected after a follow-up discussion that asked whether IPMA might be a better fit than the originally-considered PRINCE2 or PMBOK. The answer was yes: IPMA ICB 4.0 follows the EU-origin Foundation-Level syllabus pattern that re/, arch/, qa/, and ux/ adopt (IREB CPRE-FL, iSAQB CPSA-F, ISTQB CTFL, UXQB CPUX-F respectively).

PRINCE2 was kept as a strong supplementary reference because its artifact templates (PID, plans, risk register, highlight report, etc.) map directly to pm/ skill outputs and are useful when authoring concrete artifacts. PMBOK and ISO 21500/21502 round out the catalog for global cross-readability.

The 2026-05-10 catalog round elevated IPMA ICB 4.0 to primary across all pm/ skills, restructured the SKILL.md citations to the thin-inline + cross-link pattern, and preserved the prior references (PMBOK, PRINCE2, ISO 31000, Mitchell-Agle-Wood, Mendelow, CPM/CCPM) as supplementary in this catalog.
