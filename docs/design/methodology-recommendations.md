# Methodology recommendations for profile-level adoption

> **Action #2 from [`concept.md`](../concept.md) next-actions.** Per the author's position (2026-05-11), the framework's core methodology anchor (IREB/iSAQB/ISTQB/UXQB/IPMA + dev/sec aggregate) stays as the baseline; additional methodologies are added via profile fragments, not by changing the core. This doc surfaces specific methodology candidates per scope, ranks them by value, and proposes which to author as profile fragments first.

## Method

For each scope, I identified methodologies that:
- Have a recognized body of practice (not single-author opinion)
- Add coverage the current anchor doesn't (or formalize what's currently implicit)
- Map cleanly to one of the four profile axes (industry, tech, delivery, audience) as a fragment

Recommendations are ranked **baseline candidates** (add to core grounding) vs. **profile-fragment candidates** (opt-in via profile pinning).

## Per-scope recommendations

### arch/ — current: iSAQB CPSA-F

**Baseline candidate (recommend adopting in core):**

| Methodology | Why | How |
| --- | --- | --- |
| **C4 model** (Simon Brown) | Ubiquitous diagram convention. The Wave-A bridge skills (`arch/render-component-diagram`, `render-er-diagram`, `render-sequence-diagrams`) are already designed to support it. Pairs naturally with iSAQB's building-block view. | Add to `docs/methodology/arch-scope.md` as a primary view-type reference alongside CPSA-F §4. Bridge skills already emit `c4` style when requested. |

**Profile-fragment candidates:**

| Methodology | Fragment | Why |
| --- | --- | --- |
| **Domain-Driven Design** (Evans, Vernon) | `tech-fragment` `ddd-bounded-contexts` | For projects with rich domain models. arch/component-design already uses "bounded context" heuristic; making DDD explicit as a fragment lets projects pin the full vocabulary (aggregates, repositories, anti-corruption layers). |
| **12-Factor App** | `tech-fragment` `12-factor-cloud-native` | For cloud-native deployments. Standardizes config / logs / dependencies / backing services. |
| **arc42** | `industry-fragment` (or shared) `arc42-templates` | Practical architecture documentation templates; complements iSAQB by providing concrete document structure. |
| **TOGAF ADM** | `industry-fragment` `togaf-enterprise` | For enterprise IT context. Optional; only relevant when the project sits in a larger EA program. |

### sec/ — current: aggregate (STRIDE for threat-model, GDPR/HIPAA/PCI-DSS for compliance)

**Baseline candidates (recommend adopting in core):**

| Methodology | Why | How |
| --- | --- | --- |
| **OWASP Top 10** (current edition) | De facto industry standard for web app vulnerability classes. `sec/policy-check` and `sec/threat-model` are already implicitly informed by it; formalizing the link makes the methodology audit-trail explicit. | Reference in `docs/methodology/sec-scope.md`; sec/policy-check's policy library cites OWASP Top 10 item IDs. |
| **OWASP ASVS** | Verification levels (L1/L2/L3) that map to risk tiers. Pairs with Top 10 — Top 10 says "what can go wrong"; ASVS says "what to verify by what level". | Reference alongside Top 10. ASVS level used as a default `severity` filter in sec/governance-check. |

**Profile-fragment candidates:**

| Methodology | Fragment | Why |
| --- | --- | --- |
| **NIST SSDF (SP 800-218)** | `industry-fragment` `nist-ssdf` | Mandated for US federal software contracts; voluntary baseline for regulated industries. |
| **MITRE ATT&CK** | `industry-fragment` `mitre-attck-high-threat` | For high-threat contexts (defense, critical infrastructure). Adds adversary-tactic taxonomy to threat-model. |
| **OWASP SAMM** | `audience-fragment` `samm-mid-team` (for `mid-team` audience) | Maturity model; only useful at team scale where program-level metrics matter. |

### dev/ — current: aggregate

The dev/ scope has the loosest methodology grounding in the current framework (its skills cite practical references rather than a single body). Recommendations focus on **filling specific gaps**:

**Profile-fragment candidates:**

| Methodology | Fragment | Why |
| --- | --- | --- |
| **Effective \<Language\>** (Bloch for Java, Sutter for C++, etc.) | `tech-fragment` per language (`effective-typescript`, `effective-java`, etc.) | Language-specific best practices; the current `dev/coding-standard` defaults are too generic. |
| **xUnit Test Patterns** (Meszaros) | `tech-fragment` `xunit-patterns` | Concrete test-design patterns referenced by `qa/test-cases` and `dev/test-strategy`. |
| **DORA metrics** | `delivery-fragment` `dora-metrics` | Lead time / deployment frequency / change-failure / MTTR. Pairs with delivery profile to add observability targets. |
| **Trunk-Based Development** | `delivery-fragment` `trunk-based` (composable with `agile`) | Branching strategy; affects `dev/code-review-policy` (PR sizing) and `dev/test-strategy` (CI gating). |

### qa/ — current: ISTQB CTFL

**Profile-fragment candidates:**

| Methodology | Fragment | Why |
| --- | --- | --- |
| **Property-based testing** (QuickCheck heritage) | `tech-fragment` `property-based-testing` | For test-heavy contexts; complements CTFL's example-based design with property-driven generation. |
| **Mutation testing** (PIT / Stryker) | `tech-fragment` `mutation-testing` | Test-quality measurement; quantifies whether tests actually catch defects. |
| **Pact contract testing** | `tech-fragment` `pact-contract-testing` | For distributed-services contexts; pairs with `arch/interface-contract` outputs. |
| **TMMi** | `audience-fragment` `tmmi-mid-team` | Org-scale test maturity; only relevant at `mid-team` audience size. |

### ux/ — current: UXQB CPUX-F

**Profile-fragment candidates:**

| Methodology | Fragment | Why |
| --- | --- | --- |
| **Material Design / iOS HIG / Fluent UI** | `tech-fragment` per platform (`material-design`, `ios-hig`, `fluent-ui`) | Platform-specific design systems; affects `ux/wireframe-spec` defaults + `ux/render-mockups` output style. |
| **Atomic Design** (Frost) | `tech-fragment` `atomic-design` | Design-system structure (atoms/molecules/organisms); pairs with bridge layer's emit-style-guide skill (future). |
| **Lean UX** (Gothelf) | `delivery-fragment` `lean-ux` (composable with `agile`) | Delivery-aligned UX; affects `ux/research-plan` (lightweight) and `ux/usability-test-plan` (per-sprint). |
| **Jobs-to-be-Done** | (no fragment; reference in CPUX docs) | Alternative to personas in some contexts; doesn't fit as a fragment because it changes a foundational artifact (`ux/personas`). Flag for documentation rather than profile. |

### pm/ — current: IPMA ICB 4.0

**Profile-fragment candidates:**

| Methodology | Fragment | Why |
| --- | --- | --- |
| **SAFe** (Scaled Agile Framework) | `delivery-fragment` `safe-pi-quarterly` (composes with `agile`) | Large-team agile; affects pm/charter + pm/schedule + pm/governance-check. The existing `agile/profile.yaml` already mentions SAFe as a supplementary reference. |
| **OKRs** | `audience-fragment` `okrs-mid-team` | Goal-setting framework; pairs with mid-team audience where org-level alignment matters. |
| **PMBOK** | `delivery-fragment` `pmbok-process-groups` | Alternative to PRINCE2 for classical projects; mentioned in classical/profile.yaml. |
| **Beyond Budgeting** | (no fragment; rare) | Finance-driven planning; relevant only when project-financial integration is in scope (not in current framework). |

### re/ — current: IREB CPRE-FL

**Profile-fragment candidates:**

| Methodology | Fragment | Why |
| --- | --- | --- |
| **BABOK Guide** (IIBA) | `industry-fragment` `babok-business-analysis` | For business-analysis-heavy projects (typical in enterprise IT). Adds BA-specific artifact types beyond IREB's RE focus. |
| **ISO/IEC 29148** | `industry-fragment` `iso-29148-requirements` | Standards-compliance contexts; international standard for RE lifecycle. |
| **INCOSE Systems Engineering Handbook** | `industry-fragment` `incose-systems-engineering` | Systems-engineering industries (aerospace, defense, automotive). Adds systems-level thinking beyond pure software RE. |
| **Volere** | (no fragment; documentation reference) | Practical artifact templates; complements IREB rather than replacing. |

## Top recommendations to author first

If we add fragments in priority order, I'd build these three first — each is high-value, relatively self-contained, and matches existing framework needs:

1. **`arch/` C4 model adoption (baseline + bridge integration).** Already partially designed into the bridge skills; making it a baseline reference is a 1-day doc update + a SKILL.md update for `arch/render-component-diagram` and siblings. No new fragment needed.
2. **`tech-fragment` `ddd-bounded-contexts`.** arch/component-design already references "bounded context" heuristically; making DDD explicit lets projects with rich domain models pin the full vocabulary. Modest authoring effort (~1 day).
3. **`industry-fragment` `nist-ssdf`.** First regulated-industry security fragment; opens the door for HIPAA / PCI-DSS / etc. as follow-ups. Authoring effort: ~2 days (NIST SSDF has ~40 prescriptions to map).

Three other fragments worth queuing for later:
- `delivery-fragment` `dora-metrics` — adds observability targets to delivery
- `audience-fragment` `okrs-mid-team` — goal-setting for mid-team audience
- `tech-fragment` `material-design` — platform-specific UX defaults

## Open questions for author confirmation

1. **C4 model in baseline?** Recommend YES — it's already woven into the bridge skills, and the iSAQB community widely uses it. Author confirm before I update `docs/methodology/arch-scope.md`.
2. **OWASP Top 10 + ASVS in baseline?** Recommend YES — the sec/ scope already implicitly uses OWASP; making it explicit costs little and improves audit-trail clarity.
3. **Per-language `dev/` fragments — which language first?** Recommendation: `effective-typescript` first (matches the framework's own tooling, lowest friction for testing); `effective-go` and `effective-python` next.
4. **DDD as `tech-fragment` (not `industry-fragment`)?** Recommendation: tech-fragment, since DDD's value is in implementation patterns (aggregates, repositories) rather than industry context. Author confirm.
5. **Sequencing.** Recommend the three top recommendations as the first batch; later fragments deferred until the bridge layer (Wave A/B) is more complete (priorities may shift).

## Out of scope of this document

- Authoring the actual fragment YAML+MD files — that's per-fragment work, sequenced separately.
- Removing or downgrading the current core methodologies — they stay as the baseline.
- Adding methodologies for which I don't have practitioner-grade familiarity (e.g. specific automotive ISO 26262 work; would defer to a domain expert authoring the fragment).
