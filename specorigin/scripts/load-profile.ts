#!/usr/bin/env node
/**
 * Profile loader with composition support per ADR-004 §Composition.
 *
 * Resolves a profile's `includes` chain recursively, merges fragments and
 * included profiles into a single effective profile, and returns the merged
 * document. Fails fast on missing includes and on cycles.
 *
 * Usage as a library:
 *
 *   import { loadProfile } from "./specorigin/scripts/load-profile";
 *   const merged = loadProfile("industry/medical-software-de");
 *
 * Usage as a CLI (inspection / debugging):
 *
 *   npx tsx specorigin/scripts/load-profile.ts industry/medical-software-de
 *   # → prints the merged profile JSON to stdout
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const DEFAULT_PROFILES_ROOT = join(REPO_ROOT, "specorigin", "profiles");

export interface RawProfile {
  $id: string;
  kind:
    | "industry"
    | "tech"
    | "delivery"
    | "audience"
    | "industry-fragment"
    | "tech-fragment"
    | "delivery-fragment"
    | "audience-fragment";
  name: string;
  version: string;
  title?: string;
  description?: string;
  delivery_style?: "classical" | "agile" | "hybrid";
  team_size?: "solo" | "small-team" | "mid-team";
  includes?: string[];
  applies_to?: string[];
  regulatory_context?: { framework: string; clauses?: string[]; rationale?: string }[];
  principles?: { id: string; statement: string; binds_to?: string[]; severity: "must" | "should" | "informational"; rationale?: string }[];
  defaults?: Record<string, Record<string, unknown>>;
  precedence?: { industry_over_tech?: boolean };
  valid_until?: string;
  owner?: string;
  references?: { name: string; url?: string; version?: string }[];
}

export interface MergedProfile extends RawProfile {
  /** Provenance: ordered list of profile paths whose content contributed to this merge. */
  __resolution_chain: string[];
}

class LoadError extends Error {
  constructor(message: string, public readonly path: string) {
    super(`load-profile: ${message} (${path})`);
  }
}

/** Load a single raw profile file (no include resolution). Useful for testing.
 * `path` is relative to `profilesRoot` (defaults to `specorigin/profiles/`).
 * e.g. "industry/medical-software-de" → `<profilesRoot>/industry/medical-software-de/profile.yaml`. */
export function loadRaw(path: string, profilesRoot: string = DEFAULT_PROFILES_ROOT): RawProfile {
  const fullDir = join(profilesRoot, path);
  const yamlPath = join(fullDir, "profile.yaml");
  if (!existsSync(yamlPath)) {
    throw new LoadError("profile not found", yamlPath);
  }
  const doc = yaml.load(readFileSync(yamlPath, "utf-8"));
  if (typeof doc !== "object" || doc === null) {
    throw new LoadError("profile.yaml is not an object", yamlPath);
  }
  return doc as RawProfile;
}

/** Load a profile by path and resolve all `includes` recursively, returning a merged document.
 *
 * Per ADR-004 §Merge-semantics:
 * - Outer-only fields (`$id`, `kind`, `name`, `version`, `title`, `description`) come from the outer profile.
 * - `applies_to`, `regulatory_context`, `principles`, `references` concatenate (deduplicated).
 * - `defaults` deep-merges (later wins; arrays append).
 * - `precedence`, `valid_until`, `owner` use first-wins-from-outer fallback rules.
 * - Outer profile's explicit fields beat any included profile's.
 *
 * `profilesRoot` defaults to `specorigin/profiles/`; tests pass a fixture root. */
export function loadProfile(path: string, profilesRoot: string = DEFAULT_PROFILES_ROOT): MergedProfile {
  const visited = new Set<string>();
  const stack: string[] = [];
  return resolveOne(path, visited, stack, profilesRoot);
}

function resolveOne(path: string, visited: Set<string>, stack: string[], profilesRoot: string): MergedProfile {
  if (stack.includes(path)) {
    throw new LoadError(
      `include cycle detected: ${[...stack, path].join(" -> ")}`,
      join(profilesRoot, path),
    );
  }
  if (visited.has(path)) {
    // Already merged on another branch; safe to short-circuit. Re-resolve so the caller
    // gets a fresh object (the merge semantics ensure dedup elsewhere).
    return resolveOne(path, new Set(), [...stack], profilesRoot);
  }

  const raw = loadRaw(path, profilesRoot);
  stack.push(path);
  visited.add(path);

  // Resolve all includes first; later includes win over earlier on conflict.
  const includes = raw.includes ?? [];
  let merged: MergedProfile = {
    $id: "",
    kind: raw.kind,
    name: "",
    version: "",
    __resolution_chain: [],
  };

  for (const inc of includes) {
    const child = resolveOne(inc, visited, stack, profilesRoot);
    merged = mergePair(merged, child, /*outerWins*/ false);
  }

  // Now merge the outer profile's explicit fields (these win over any include).
  const outerAsMerged: MergedProfile = { ...raw, __resolution_chain: [path] };
  merged = mergePair(merged, outerAsMerged, /*outerWins*/ true);

  // Outer-only fields: identity comes from the outer profile, not from includes.
  merged.$id = raw.$id;
  merged.kind = raw.kind;
  merged.name = raw.name;
  merged.version = raw.version;
  if (raw.title !== undefined) merged.title = raw.title;
  if (raw.description !== undefined) merged.description = raw.description;
  // delivery_style: outer wins (custom delivery profiles can override the include's value).
  // Required field on kind=delivery profiles per Profile.schema.yaml.
  if (raw.delivery_style !== undefined) {
    merged.delivery_style = raw.delivery_style;
  }
  // team_size: outer wins (custom audience profiles can override the include's value).
  // Required field on kind=audience profiles per Profile.schema.yaml.
  if (raw.team_size !== undefined) {
    merged.team_size = raw.team_size;
  }

  // valid_until: outer wins if present; otherwise earliest include date.
  if (raw.valid_until) {
    merged.valid_until = raw.valid_until;
  } else if (merged.valid_until) {
    // Already populated by includes via mergePair below; that took the latest one.
    // Override to take the *earliest* (most restrictive lifetime) per ADR-004.
    const dates = collectValidUntilFromIncludes(includes, visited, stack, profilesRoot);
    if (dates.length > 0) merged.valid_until = dates.sort()[0];
  }

  stack.pop();
  return merged;
}

function collectValidUntilFromIncludes(
  includes: string[],
  visited: Set<string>,
  stack: string[],
  profilesRoot: string,
): string[] {
  const out: string[] = [];
  for (const inc of includes) {
    try {
      const child = resolveOne(inc, new Set(visited), [...stack], profilesRoot);
      if (child.valid_until) out.push(child.valid_until);
    } catch {
      // Best-effort; merge rule shouldn't fail because of a sub-include's missing valid_until.
    }
  }
  return out;
}

/** Merge two MergedProfile objects per ADR-004 rules. When outerWins=true, the right argument's
 * scalar fields beat the left's; when outerWins=false, the right is an include layered on top
 * of accumulated previous includes (later includes win over earlier ones — same logic, different
 * conceptual position). */
function mergePair(left: MergedProfile, right: MergedProfile, outerWins: boolean): MergedProfile {
  const result: MergedProfile = {
    ...left,
    __resolution_chain: dedupAppend(left.__resolution_chain, right.__resolution_chain),
  };

  // Concatenated array fields with dedup keys.
  result.applies_to = dedupArray(
    [...(left.applies_to ?? []), ...(right.applies_to ?? [])],
    s => s,
  );
  result.regulatory_context = dedupArray(
    [...(left.regulatory_context ?? []), ...(right.regulatory_context ?? [])],
    e => `${e.framework}|${e.clauses?.[0] ?? ""}`,
  );
  result.references = dedupArray(
    [...(left.references ?? []), ...(right.references ?? [])],
    e => `${e.name}|${e.url ?? ""}`,
  );

  // principles[]: concatenate; dedupe by id (right wins on collision per outerWins semantics).
  type Principle = NonNullable<RawProfile["principles"]>[number];
  const principlesMap = new Map<string, Principle>();
  for (const p of left.principles ?? []) principlesMap.set(p.id, p);
  for (const p of right.principles ?? []) {
    if (outerWins || !principlesMap.has(p.id)) principlesMap.set(p.id, p);
  }
  result.principles = [...principlesMap.values()];

  // defaults: deep-merge. Right wins on collision when outerWins; else left preserved unless absent.
  result.defaults = deepMerge(left.defaults ?? {}, right.defaults ?? {}, outerWins) as Record<string, Record<string, unknown>>;

  // precedence: first-defined-wins, biased to outer when outerWins.
  if (right.precedence !== undefined && (outerWins || left.precedence === undefined)) {
    result.precedence = right.precedence;
  } else if (left.precedence !== undefined) {
    result.precedence = left.precedence;
  }

  // owner: outer wins; else concat.
  if (outerWins && right.owner) {
    result.owner = right.owner;
  } else if (left.owner && right.owner && left.owner !== right.owner) {
    result.owner = `${left.owner} (composed with ${right.owner})`;
  } else {
    result.owner = left.owner ?? right.owner;
  }

  // valid_until handled by caller (see note above) — pass through latest from this layer.
  if (right.valid_until && (outerWins || !left.valid_until)) {
    result.valid_until = right.valid_until;
  } else if (left.valid_until) {
    result.valid_until = left.valid_until;
  }

  return result;
}

function dedupAppend(a: string[], b: string[]): string[] {
  const seen = new Set(a);
  const out = [...a];
  for (const x of b) {
    if (!seen.has(x)) {
      out.push(x);
      seen.add(x);
    }
  }
  return out;
}

function dedupArray<T>(arr: T[], keyFn: (x: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const x of arr) {
    const k = keyFn(x);
    if (!seen.has(k)) {
      out.push(x);
      seen.add(k);
    }
  }
  return out;
}

/** Recursively deep-merge two records. Arrays append (not replace). On scalar collision, right wins
 * when outerWins=true. Plain object collisions recurse. */
function deepMerge(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
  outerWins: boolean,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...left };
  for (const [k, rv] of Object.entries(right)) {
    const lv = result[k];
    if (Array.isArray(lv) && Array.isArray(rv)) {
      result[k] = [...lv, ...rv];
    } else if (isPlainObject(lv) && isPlainObject(rv)) {
      result[k] = deepMerge(lv, rv, outerWins);
    } else if (rv !== undefined && (outerWins || lv === undefined)) {
      result[k] = rv;
    }
  }
  return result;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

// --------------------------------------------------------------------------
// Aspect resolver — project-description-driven composition (ADR-004)
// --------------------------------------------------------------------------

/** Project-description block from `specorigin/configs/project.yaml` (validated by ProjectConfig schema).
 * Each declared aspect maps to a tech-fragment via the resolver registry below. */
export interface ProjectDescription {
  frontend?: "spa" | "server-rendered" | "mobile-native" | "embedded" | "none";
  backend_language?: "typescript" | "java" | "kotlin" | "dotnet" | "python" | "go" | "rust" | "c";
  backend_framework?: string;
  iam?: "keycloak" | "okta" | "auth0" | "entra-id" | "cognito" | "none";
  database?: "postgres" | "mysql" | "mssql" | "oracle" | "mongodb" | "dynamodb" | "none";
  deployment?: ("cloud" | "on-prem")[];
  // ADR-012 D5 — promptware aspects. A project declaring agent_runtime other than
  // "none" is a promptware target; the remaining three refine its topology,
  // context sourcing, and verification harness.
  agent_runtime?: "claude-code" | "mcp" | "generic" | "none";
  agent_composition?: "single" | "multi" | "none";
  retrieval?: "vector" | "hybrid" | "none";
  eval_runner?: "promptfoo" | "inspect" | "none";
}

/** Authoritative aspect → fragment-path registry. Source of truth for which fragments
 * exist and how project-description aspects map to them. Adding a new aspect or value
 * requires editing this registry + authoring the corresponding fragment.
 *
 * Per ADR-004 §Project-description-driven-composition. */
const ASPECT_REGISTRY: Record<string, Record<string, string | string[]>> = {
  frontend: {
    spa: "tech/_fragments/web-spa-frontend",
    "server-rendered": "tech/_fragments/web-server-rendered",  // not yet authored
    "mobile-native": "tech/_fragments/mobile-native",          // not yet authored
    embedded: "tech/_fragments/embedded-ui",                   // not yet authored
    none: "",  // sentinel — no fragment
  },
  backend_language_framework: {
    // Composite key: <language>+<framework>. Resolver computes this from project description.
    "java+spring-boot": "tech/_fragments/jvm-spring-boot",
    "kotlin+spring-boot": "tech/_fragments/jvm-spring-boot",
    "dotnet+aspnet": "tech/_fragments/dotnet-aspnet",
    "dotnet+minimal-apis": "tech/_fragments/dotnet-aspnet",
    "python+fastapi": "tech/_fragments/python-fastapi",
    // Future: java+quarkus → tech/_fragments/jvm-quarkus
    //         python+django → tech/_fragments/python-django
    //         typescript+fastify → tech/_fragments/node-fastify
    //         go+stdlib → tech/_fragments/go-stdlib
    //         rust+axum → tech/_fragments/rust-axum
  },
  iam: {
    keycloak: "tech/_fragments/keycloak-iam",
    okta: "tech/_fragments/okta-iam",            // not yet authored
    auth0: "tech/_fragments/auth0-iam",          // not yet authored
    "entra-id": "tech/_fragments/entra-id-iam",  // not yet authored
    cognito: "tech/_fragments/cognito-iam",      // not yet authored
    none: "",
  },
  database: {
    postgres: "tech/_fragments/postgres-relational",
    mysql: "tech/_fragments/mysql-relational",         // not yet authored
    mssql: "tech/_fragments/mssql-relational",         // not yet authored
    oracle: "tech/_fragments/oracle-relational",       // not yet authored
    mongodb: "tech/_fragments/mongodb-document",       // not yet authored
    dynamodb: "tech/_fragments/dynamodb-keyvalue",     // not yet authored
    none: "",
  },
  deployment: {
    cloud: "tech/_fragments/deploy-cloud",
    "on-prem": "tech/_fragments/deploy-onprem",
  },
  // ADR-012 D5 — promptware aspects. `generic` resolves to the runtime-neutral
  // baseline directly; the runtime fragments include that baseline transitively.
  agent_runtime: {
    "claude-code": "tech/_fragments/runtime-claude-code",
    mcp: "tech/_fragments/runtime-mcp",
    generic: "tech/_fragments/agentic-tool-use",
    none: "",  // sentinel — not a promptware target
  },
  agent_composition: {
    multi: "tech/_fragments/agentic-multi-agent",
    single: "",  // single-agent inherits only the runtime baseline
    none: "",
  },
  retrieval: {
    // Both values compose the same obligations; the vector-vs-hybrid choice is
    // recorded by arch/data-architecture, not by a second fragment.
    vector: "tech/_fragments/agentic-rag-retrieval",
    hybrid: "tech/_fragments/agentic-rag-retrieval",
    none: "",
  },
  eval_runner: {
    promptfoo: "tech/_fragments/eval-harness-promptfoo",
    inspect: "tech/_fragments/eval-harness-inspect",  // not yet authored
    none: "",
  },
};

/** Aspect names the applicability contract (`requires_aspects:` in SKILL.md frontmatter,
 * ADR-012 D3) may reference. Derived from the registry so the applicability vocabulary and
 * the composition vocabulary cannot drift apart. `backend_language_framework` is the
 * resolver's internal composite key, not a declarable project aspect — it is excluded. */
export const DECLARABLE_ASPECTS: readonly string[] = Object.keys(ASPECT_REGISTRY).filter(
  (a) => a !== "backend_language_framework",
);

export class ResolverError extends Error {
  constructor(message: string) {
    super(`resolver: ${message}`);
  }
}

/** Resolve a project-description block to an ordered list of fragment paths. The order is
 * deterministic + meaningful: frontend → language+framework → iam → database → deployment.
 * Later fragments override earlier on conflict (per ADR-004 merge rules), so this order
 * places "more specific" concerns later (e.g. deployment-cloud asserts region pinning that
 * overrides defaults in earlier fragments).
 *
 * Throws ResolverError on:
 *   - Unknown aspect value (e.g. backend_language: brainfuck).
 *   - Fragment path declared in registry but the fragment doesn't exist on disk.
 *   - language+framework combination not registered (e.g. python+spring-boot).
 *
 * Returns an empty array if the project description is empty (caller decides what to do). */
export function resolveProjectAspects(
  project: ProjectDescription,
  profilesRoot: string = DEFAULT_PROFILES_ROOT,
): string[] {
  const paths: string[] = [];

  if (project.frontend) {
    const p = ASPECT_REGISTRY.frontend[project.frontend];
    if (p === undefined) {
      throw new ResolverError(`unknown frontend value: ${project.frontend}`);
    }
    if (typeof p === "string" && p.length > 0) paths.push(p);
  }

  if (project.backend_language || project.backend_framework) {
    if (!project.backend_language || !project.backend_framework) {
      throw new ResolverError(
        "backend_language and backend_framework must both be set or both omitted",
      );
    }
    const key = `${project.backend_language}+${project.backend_framework}`;
    const p = ASPECT_REGISTRY.backend_language_framework[key];
    if (p === undefined) {
      throw new ResolverError(
        `unsupported backend_language+framework combination: ${key}. ` +
          `Author a fragment + register the mapping in load-profile.ts.`,
      );
    }
    if (typeof p === "string" && p.length > 0) paths.push(p);
  }

  if (project.iam) {
    const p = ASPECT_REGISTRY.iam[project.iam];
    if (p === undefined) {
      throw new ResolverError(`unknown iam value: ${project.iam}`);
    }
    if (typeof p === "string" && p.length > 0) paths.push(p);
  }

  if (project.database) {
    const p = ASPECT_REGISTRY.database[project.database];
    if (p === undefined) {
      throw new ResolverError(`unknown database value: ${project.database}`);
    }
    if (typeof p === "string" && p.length > 0) paths.push(p);
  }

  if (project.deployment) {
    for (const d of project.deployment) {
      const p = ASPECT_REGISTRY.deployment[d];
      if (p === undefined) {
        throw new ResolverError(`unknown deployment value: ${d}`);
      }
      if (typeof p === "string" && p.length > 0) paths.push(p);
    }
  }

  // Promptware aspects (ADR-012 D5), resolved last and in this order: the runtime
  // baseline first, then composition on top of it, then context sourcing, then the
  // verification harness — most-specific last, matching the rule above.
  for (const aspect of ["agent_runtime", "agent_composition", "retrieval", "eval_runner"] as const) {
    const value = project[aspect];
    if (!value) continue;
    const p = ASPECT_REGISTRY[aspect][value];
    if (p === undefined) {
      throw new ResolverError(`unknown ${aspect} value: ${value}`);
    }
    if (typeof p === "string" && p.length > 0 && !paths.includes(p)) paths.push(p);
  }

  // Verify each resolved path exists on disk; surface missing fragments as ResolverError
  // rather than letting them surface later as load-profile errors.
  for (const p of paths) {
    if (!existsSync(join(profilesRoot, p, "profile.yaml"))) {
      throw new ResolverError(
        `aspect resolved to fragment that doesn't exist on disk: ${p}/profile.yaml. ` +
          `Either author the fragment or remove the aspect from the project description.`,
      );
    }
  }

  return paths;
}

/** Compose a virtual tech profile from a project description. Loads each resolved fragment,
 * merges them in order (per ADR-004 merge semantics), and returns the result. */
export function composeProjectTechProfile(
  project: ProjectDescription,
  profilesRoot: string = DEFAULT_PROFILES_ROOT,
): MergedProfile {
  const fragmentPaths = resolveProjectAspects(project, profilesRoot);
  if (fragmentPaths.length === 0) {
    throw new ResolverError(
      "project description resolved to zero fragments; declare at least one aspect",
    );
  }

  // Synthesize an ephemeral outer profile that includes the resolved fragments.
  // We use the same merge machinery as a real profile by walking includes manually.
  const visited = new Set<string>();
  const stack: string[] = [];
  let merged: MergedProfile = {
    $id: "urn:specorigin:profiles:_synthesized:1",
    kind: "tech",
    name: "_synthesized",
    version: "1.0.0",
    title: "Synthesized tech profile from project description",
    __resolution_chain: [],
  };

  for (const p of fragmentPaths) {
    const child = resolveOne(p, visited, stack, profilesRoot);
    merged = mergePair(merged, child, /*outerWins*/ false);
  }

  // Synthesized profile has no outer-level overrides; identity stays the placeholder above.
  merged.__resolution_chain = [...fragmentPaths, "_synthesized"];
  return merged;
}

// --------------------------------------------------------------------------
// CLI
// --------------------------------------------------------------------------

async function main(args: string[]): Promise<number> {
  if (args.length < 1) {
    process.stderr.write("usage: load-profile.ts <profile-path>\n");
    process.stderr.write("  e.g. industry/medical-software-de or tech/web-spa-node-ts\n");
    return 2;
  }
  try {
    const merged = loadProfile(args[0]);
    process.stdout.write(JSON.stringify(merged, null, 2) + "\n");
    return 0;
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    return 1;
  }
}

// Run as CLI when invoked directly; remain importable as a library otherwise.
const isMain = import.meta.url === `file://${process.argv[1]}` || process.argv[1].endsWith("load-profile.ts");
if (isMain) {
  main(process.argv.slice(2)).then(rc => process.exit(rc));
}
