# Tech-fragment — `effective-typescript`

**Pattern source:** *Effective TypeScript* (Dan Vanderkam, 2024 second edition); TypeScript handbook prescriptive sections; modal practitioner conventions across the modern TS ecosystem.

## When to compose

Compose this fragment when the project's tech profile targets TypeScript. Typical contexts:
- Modern Node.js services (TypeScript ≥ 5.0)
- Web frontends (React / Vue / Svelte / Solid in TypeScript)
- CLI tools authored in TypeScript
- This very framework (which composes effective-typescript into its own dev tooling)

Do not compose for projects targeting JavaScript-without-types or legacy CommonJS-only codebases — the principles assume strict-mode TypeScript and ESM are available.

## What this fragment changes

### dev/coding-standard
- TypeScript strict mode is required (`strict: true`) plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- Prefer discriminated unions over class hierarchies for sum types.
- ESM module syntax; CommonJS only for legacy integration.
- Explicit type annotations on public boundaries (exported functions, types, module-level constants); inferred types allowed for locals.
- ESLint with `@typescript-eslint/recommended-type-checked` is the lint baseline.
- Prettier or biome for formatting; CI verifies.

### dev/error-handling-policy
- Errors are typed and discriminated. Never throw raw strings or plain `Error`; use error classes or `{ ok: true, value } | { ok: false, error }` result-union types for recoverable errors.

### dev/test-strategy
- Vitest is the default test framework (bun:test for bun-runtime projects, jest only for legacy).
- Test files co-located with units: `<unit>.test.ts` next to `<unit>.ts`.

### dev/dependency-policy
- pnpm or bun as package manager (no npm or yarn-classic).
- Production dependencies pinned exact or caret-major; devDependencies caret-minor.
- Renovate or Dependabot runs weekly; lockfile committed.

## What this fragment does NOT change

- It does not pick a runtime (Node, Bun, Deno, browser). Compose with a runtime-specific fragment for that.
- It does not pick a framework (Express, Fastify, Hono, Next.js, etc.). Frameworks are tech-fragments of their own.
- It does not address build tooling beyond formatter/linter. Build tools (vite, esbuild, tsup, etc.) come from runtime-specific fragments.

## Composition example

```yaml
# .specorigin/profiles/tech/typescript-node-service/profile.yaml
includes:
  - tech/_fragments/effective-typescript
  - tech/_fragments/node-runtime          # (future fragment)
  - tech/_fragments/postgres-relational
  - tech/_fragments/ddd-bounded-contexts  # optional for domain-heavy projects
```

A solo dev shipping a TypeScript CLI tool might pin:

```yaml
# .specorigin/configs/project.yaml
profiles:
  tech: typescript-cli       # umbrella profile composing effective-typescript
  delivery: hybrid
  audience: solo
```

## References

- Vanderkam, Dan. *Effective TypeScript: 83 Specific Ways to Improve Your TypeScript* (2nd edition, 2024). O'Reilly. The practitioner reference; Items 2, 19, 28, 39, 47, 51, 62 are most directly cited by this fragment.
- TypeScript Handbook. <https://www.typescriptlang.org/docs/handbook/>. Prescriptive sections on strict mode, narrowing, discriminated unions, ESM interop.
- `@typescript-eslint` documentation. <https://typescript-eslint.io/>. `recommended-type-checked` preset rationale and rule reference.
- Vitest documentation. <https://vitest.dev/>. Default test-framework reference.

## Audit trail

Skills consuming this fragment cite Effective TypeScript Items or the TypeScript handbook as supplementary methodology. The framework's independent-original-work boundary is preserved: published patterns are referenced; the framework's specific customization (applies_to + defaults values) is original work.

## Future siblings

This is the first per-language fragment. Planned siblings:
- `effective-go` — Go language conventions
- `effective-python` — Python (modern, type-annotated) conventions
- `effective-rust` — Rust conventions
- `effective-java` — Java conventions

Each sibling follows the same pattern: language-specific principles + defaults, applies_to dev/coding-standard + dev/test-strategy + dev/dependency-policy + dev/error-handling-policy. Composability with other tech-fragments (DDD, postgres-relational, etc.) is preserved.
