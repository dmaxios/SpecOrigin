# Tech-fragment — `ddd-bounded-contexts`

**Pattern source:** Domain-Driven Design — Evans (2003), Vernon (2013).

## When to compose

Compose this fragment into a tech profile when the project's domain has enough complexity that getting the model right is the primary architecture risk. Typical contexts:

- Financial / insurance / healthcare / supply-chain domains with rich business rules
- Multi-context systems (multiple bounded contexts coordinating)
- Legacy-integration scenarios needing anti-corruption layers
- Greenfield systems where the team has DDD experience and wants the discipline

Do **not** compose this fragment for simple CRUD / form-driven applications where the domain is shallow — DDD's overhead outweighs its value when the domain doesn't have enough invariants to protect.

## What this fragment changes

### Strategic (arch/)
- `arch/component-design`: components are *bounded contexts* with explicit ubiquitous language; decomposition follows model/language boundaries, not technical layers
- `arch/integration-design`: every cross-context relationship has a declared kind (Customer-Supplier, Conformist, Anti-Corruption Layer, Shared Kernel, Open-Host Service, Published Language)
- `arch/data-architecture`: persistence boundaries align with aggregate boundaries; cross-aggregate consistency is eventual via domain events

### Tactical (dev/)
- `dev/coding-standard`: domain layer imports only from domain types; value objects are immutable; repository interfaces live in the domain layer with implementations in infrastructure
- `dev/test-strategy`: domain logic tested in isolation (fast, many); infrastructure adapters tested against real backing services (slow, few); Given-When-Then test style on aggregates + domain events

## What this fragment does NOT change

- It does not change methodology grounding for arch/ (still iSAQB CPSA-F + C4 model) or dev/ (still aggregate). DDD sits alongside these as a tech-specific overlay.
- It does not pick a language. Compose with a per-language fragment (e.g. `effective-typescript`, `effective-java`) for language-specific implementation conventions.
- It does not address infrastructure choices (database, message bus). Those come from other tech-fragments (e.g. `postgres-relational`, `message-bus-kafka`).

## Composition example

A typescript-based domain-heavy project might pin:

```yaml
# .specorigin/configs/project.yaml
profiles:
  industry: small-business-saas
  tech: typescript-domain-rich    # custom umbrella profile
  delivery: agile
  audience: small-team
```

Where `tech/typescript-domain-rich/profile.yaml` includes:

```yaml
includes:
  - tech/_fragments/effective-typescript
  - tech/_fragments/ddd-bounded-contexts
  - tech/_fragments/postgres-relational
```

## References

- Evans, Eric. *Domain-Driven Design: Tackling Complexity in the Heart of Software* (2003). The foundational text; Part I (ubiquitous language, model-driven design), Part II (building blocks: entities, value objects, services, modules), Part III (refactoring toward deeper insight), Part IV (strategic design: bounded contexts, context maps).
- Vernon, Vaughn. *Implementing Domain-Driven Design* (2013). Practical companion; aggregates (Ch.10), domain events (Ch.8), context maps (Ch.3), application services (Ch.14).
- Vernon, Vaughn. *Domain-Driven Design Distilled* (2016). Shorter introduction; useful for team onboarding.
- Brandolini, Alberto. *EventStorming* (online + workshop format) — discovery technique for bounded contexts; pairs naturally with this fragment.

## Audit trail

Skills that consume this fragment (per `applies_to`) cite the strategic or tactical pattern from Evans/Vernon as supplementary methodology. The framework's independent-original-work boundary is preserved: DDD vocabulary is publicly-published; the framework's customization (specific applies_to + defaults values) is original work.
