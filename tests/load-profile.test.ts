#!/usr/bin/env node
/**
 * Test for the profile loader (specorigin/scripts/load-profile.ts).
 *
 * Verifies the merge semantics declared in ADR-004 §Composition:
 *   1. `includes` flatten into the outer profile (single fragment).
 *   2. Multiple includes — later overrides earlier on field collision.
 *   3. Outer profile's explicit fields beat any include.
 *   4. Array fields (regulatory_context, references, applies_to, principles) concatenate + dedupe.
 *   5. principles[] dedupe by id; outer wins on collision.
 *   6. defaults[] deep-merge (objects recurse; arrays append).
 *   7. valid_until: outer wins; absent outer → earliest from includes (most restrictive).
 *   8. Cycle detection raises a clear error.
 *   9. Missing-include path raises a clear error.
 *
 * Test runs against fixture profiles under tests/fixtures/profile-loader/.
 */
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadProfile,
  MergedProfile,
  resolveProjectAspects,
  composeProjectTechProfile,
  ResolverError,
  ProjectDescription,
  DECLARABLE_ASPECTS,
} from "../specorigin/scripts/load-profile.js";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const FIXTURE_ROOT = resolve(REPO_ROOT, "tests", "fixtures", "profile-loader");
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}

function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

function assertEq<T>(actual: T, expected: T, label: string): void {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    ok(label);
  } else {
    fail(`${label}\n      expected: ${e}\n      actual:   ${a}`);
  }
}

function assertThrows(fn: () => unknown, includesText: string, label: string): void {
  try {
    fn();
    fail(`${label} — did not throw`);
  } catch (err) {
    const msg = (err as Error).message;
    if (msg.includes(includesText)) {
      ok(label);
    } else {
      fail(`${label}\n      expected message to include: ${includesText}\n      actual: ${msg}`);
    }
  }
}

// --------------------------------------------------------------------------
// Test 1: composed industry profile (single fragment include + outer overrides)
// --------------------------------------------------------------------------
process.stderr.write("test 1: industry/composed includes industry/_fragments/base\n");

const composed = loadProfile("industry/composed", FIXTURE_ROOT);

// Outer-only identity fields come from outer.
assertEq(composed.$id, "urn:specorigin:profiles:composed:1", "outer $id preserved");
assertEq(composed.kind, "industry", "outer kind preserved");
assertEq(composed.name, "composed", "outer name preserved");
assertEq(composed.version, "2.0.0", "outer version preserved");
assertEq(composed.title, "Composed industry profile (extends base)", "outer title preserved");

// applies_to: union (deduped). base [re, arch] + outer [dev, qa] → 4 entries.
assertEq(
  (composed.applies_to ?? []).slice().sort(),
  ["arch", "dev", "qa", "re"],
  "applies_to: union of base + outer",
);

// regulatory_context: concat (base first, outer last; deduped by framework+clauses[0]).
const frameworks = (composed.regulatory_context ?? []).map(r => r.framework);
assertEq(frameworks, ["GDPR", "BDSG"], "regulatory_context: base first, outer last");

// principles: P-001 outer wins over base; P-002 outer-only.
const principleById = Object.fromEntries((composed.principles ?? []).map(p => [p.id, p]));
assertEq(
  principleById["P-001"]?.statement,
  "Outer overrides base principle",
  "principles: outer wins on id collision (P-001)",
);
assertEq(
  principleById["P-001"]?.severity,
  "must",
  "principles: outer's severity wins (must over should)",
);
assertEq(
  Boolean(principleById["P-002"]),
  true,
  "principles: outer-only P-002 included",
);

// defaults: deep-merge. re.quality-scorer keeps both fields; outer's `weight` wins.
assertEq(
  (composed.defaults?.["re.quality-scorer"] as Record<string, unknown>)?.weight,
  0.9,
  "defaults: outer's weight wins (0.9 over base 0.5)",
);
assertEq(
  (composed.defaults?.["re.quality-scorer"] as Record<string, unknown>)?.note,
  "outer wins",
  "defaults: outer's note wins",
);
assertEq(
  (composed.defaults?.["re.quality-scorer"] as Record<string, unknown>)?.extra,
  "from outer",
  "defaults: outer-only field present",
);

// arch.fitness-spec is outer-only; should be present.
assertEq(
  (composed.defaults?.["arch.fitness-spec"] as Record<string, unknown>)?.new_field,
  true,
  "defaults: outer-only key present",
);

// references: concatenated, deduped.
const refNames = (composed.references ?? []).map(r => r.name);
assertEq(refNames, ["GDPR", "BDSG"], "references: base first, outer last");

// valid_until: outer wins (2026-01-01 over base's 2027-01-01).
assertEq(composed.valid_until, "2026-01-01", "valid_until: outer wins");

// owner: outer-only; outer wins.
assertEq(composed.owner, "outer-owner", "owner: outer wins");

// __resolution_chain: visited base first, then composed.
assertEq(
  composed.__resolution_chain,
  ["industry/_fragments/base", "industry/composed"],
  "__resolution_chain: base then outer",
);

// --------------------------------------------------------------------------
// Test 2: tech profile with two fragments + outer override
// --------------------------------------------------------------------------
process.stderr.write("\ntest 2: tech/composed includes a + b\n");

const techComposed = loadProfile("tech/composed", FIXTURE_ROOT);

// Cross-language max_line_length: outer (120) beats b (100) which beats a (80).
assertEq(
  ((techComposed.defaults?.["dev.coding-standard"] as Record<string, unknown>)?.cross_language as Record<string, unknown>)?.max_line_length,
  120,
  "deep-merge: outer (120) wins over b (100) wins over a (80)",
);

// indent comes from b only (a doesn't declare it; outer doesn't declare it).
assertEq(
  ((techComposed.defaults?.["dev.coding-standard"] as Record<string, unknown>)?.cross_language as Record<string, unknown>)?.indent,
  4,
  "deep-merge: b-only field (indent) preserved",
);

// All three languages should be present (a's java, b's python, outer's kotlin).
const langs = (techComposed.defaults?.["dev.coding-standard"] as Record<string, unknown>)?.languages as Record<string, unknown>;
assertEq(
  Object.keys(langs).sort(),
  ["java", "kotlin", "python"],
  "deep-merge: all three language entries from a/b/outer present",
);
assertEq(
  (langs.java as Record<string, unknown>)?.from,
  "a",
  "java entry came from fragment a",
);
assertEq(
  (langs.python as Record<string, unknown>)?.from,
  "b",
  "python entry came from fragment b",
);
assertEq(
  (langs.kotlin as Record<string, unknown>)?.from,
  "outer",
  "kotlin entry came from outer",
);

// --------------------------------------------------------------------------
// Test 3: cycle detection
// --------------------------------------------------------------------------
process.stderr.write("\ntest 3: cycle detection (cycle-a includes cycle-b includes cycle-a)\n");

assertThrows(
  () => loadProfile("industry/cycle-a", FIXTURE_ROOT),
  "cycle detected",
  "cycle: error message says 'cycle detected'",
);

// --------------------------------------------------------------------------
// Test 4: missing include
// --------------------------------------------------------------------------
process.stderr.write("\ntest 4: missing-include error\n");

assertThrows(
  () => loadProfile("industry/does-not-exist", FIXTURE_ROOT),
  "profile not found",
  "missing profile: error message says 'profile not found'",
);

// --------------------------------------------------------------------------
// Test 5: real production profiles parse without error
// --------------------------------------------------------------------------
process.stderr.write("\ntest 5: production profiles (specorigin/profiles/) load successfully\n");

const productionProfiles = [
  "industry/small-business-saas",
  "industry/medical-device-iec62304",
  "tech/web-spa-node-ts",
  "tech/embedded-c-misra",
];
for (const p of productionProfiles) {
  try {
    const merged: MergedProfile = loadProfile(p);
    if (merged.$id && merged.kind && merged.name) {
      ok(`production profile loads: ${p}`);
    } else {
      fail(`production profile ${p} loaded but missing identity fields`);
    }
  } catch (err) {
    fail(`production profile ${p}: ${(err as Error).message}`);
  }
}

// --------------------------------------------------------------------------
// Test 6: aspect resolver — project description → fragment paths
// --------------------------------------------------------------------------
process.stderr.write("\ntest 6: aspect resolver maps project description to fragment paths\n");

// JVM + Spring Boot + Keycloak + Postgres + cloud
const jvmDesc: ProjectDescription = {
  frontend: "spa",
  backend_language: "java",
  backend_framework: "spring-boot",
  iam: "keycloak",
  database: "postgres",
  deployment: ["cloud"],
};
assertEq(
  resolveProjectAspects(jvmDesc),
  [
    "tech/_fragments/web-spa-frontend",
    "tech/_fragments/jvm-spring-boot",
    "tech/_fragments/keycloak-iam",
    "tech/_fragments/postgres-relational",
    "tech/_fragments/deploy-cloud",
  ],
  "resolver: jvm + spring-boot + keycloak + postgres + cloud",
);

// .NET + ASP.NET + Keycloak + Postgres + on-prem
const dotnetDesc: ProjectDescription = {
  frontend: "spa",
  backend_language: "dotnet",
  backend_framework: "aspnet",
  iam: "keycloak",
  database: "postgres",
  deployment: ["on-prem"],
};
assertEq(
  resolveProjectAspects(dotnetDesc),
  [
    "tech/_fragments/web-spa-frontend",
    "tech/_fragments/dotnet-aspnet",
    "tech/_fragments/keycloak-iam",
    "tech/_fragments/postgres-relational",
    "tech/_fragments/deploy-onprem",
  ],
  "resolver: dotnet + aspnet + keycloak + postgres + on-prem",
);

// Python + FastAPI + dual deployment (cloud + on-prem)
const pyDesc: ProjectDescription = {
  frontend: "spa",
  backend_language: "python",
  backend_framework: "fastapi",
  iam: "keycloak",
  database: "postgres",
  deployment: ["cloud", "on-prem"],
};
assertEq(
  resolveProjectAspects(pyDesc),
  [
    "tech/_fragments/web-spa-frontend",
    "tech/_fragments/python-fastapi",
    "tech/_fragments/keycloak-iam",
    "tech/_fragments/postgres-relational",
    "tech/_fragments/deploy-cloud",
    "tech/_fragments/deploy-onprem",
  ],
  "resolver: python + fastapi + keycloak + postgres + cloud+on-prem (dual)",
);

// Unknown language+framework combination errors out.
assertThrows(
  () => resolveProjectAspects({ backend_language: "python", backend_framework: "spring-boot" }),
  "unsupported backend_language+framework combination",
  "resolver: rejects nonsensical combination (python + spring-boot)",
);

// Half-set language/framework errors out.
assertThrows(
  () => resolveProjectAspects({ backend_language: "java" }),
  "must both be set or both omitted",
  "resolver: rejects backend_language without backend_framework",
);

// Unknown aspect value errors out.
assertThrows(
  () => resolveProjectAspects({ database: "datomic" } as unknown as ProjectDescription),
  "unknown database value",
  "resolver: rejects unknown aspect value",
);

// --------------------------------------------------------------------------
// Test 7: composeProjectTechProfile produces a merged effective profile
// --------------------------------------------------------------------------
process.stderr.write("\ntest 7: composeProjectTechProfile merges all resolved fragments\n");

const jvmComposed: MergedProfile = composeProjectTechProfile(jvmDesc);

// kind comes from the synthesized outer.
assertEq(jvmComposed.kind, "tech", "composed: kind=tech");

// All five fragments contributed to __resolution_chain.
assertEq(
  jvmComposed.__resolution_chain.length,
  6,  // 5 fragments + the synthesized outer placeholder
  "composed: __resolution_chain has 5 fragments + synthesized marker",
);

// principles from each fragment present (P-WSPA-* from web-spa-frontend, P-JVM-* from jvm-spring-boot, etc.)
const principleIds = (jvmComposed.principles ?? []).map(p => p.id);
const fragmentPrefixes = ["WSPA", "JVM", "KC", "PG", "CL"];
for (const prefix of fragmentPrefixes) {
  const found = principleIds.some(id => id.startsWith(`P-${prefix}-`));
  assertEq(found, true, `composed: principles include at least one P-${prefix}-* (from ${prefix} fragment)`);
}

// defaults.dev.coding-standard.languages.java.version comes from jvm-spring-boot fragment.
const javaConfig = (jvmComposed.defaults?.["dev.coding-standard"] as Record<string, unknown>)?.languages as Record<string, unknown>;
assertEq(
  (javaConfig?.java as Record<string, unknown>)?.version,
  "21",
  "composed: java.version=21 (from jvm-spring-boot fragment)",
);

// defaults.arch.integration-design.deployment_topology = cloud-native (from deploy-cloud, last fragment).
assertEq(
  ((jvmComposed.defaults?.["arch.integration-design"] as Record<string, unknown>)?.deployment_topology),
  "cloud-native",
  "composed: deployment_topology=cloud-native (from deploy-cloud)",
);

// --------------------------------------------------------------------------
// Test 8: promptware aspects (ADR-012 D5)
// --------------------------------------------------------------------------
process.stderr.write("\ntest 8: promptware aspects resolve, sentinel, transitive baseline\n");

// The vetted combination resolves its three fragments in registry order.
assertEq(
  resolveProjectAspects({
    agent_runtime: "claude-code",
    agent_composition: "multi",
    eval_runner: "promptfoo",
  }),
  [
    "tech/_fragments/runtime-claude-code",
    "tech/_fragments/agentic-multi-agent",
    "tech/_fragments/eval-harness-promptfoo",
  ],
  "resolver: claude-code + multi + promptfoo → 3 fragments in aspect order",
);

// `generic` resolves the runtime-neutral baseline directly.
assertEq(
  resolveProjectAspects({ agent_runtime: "generic", retrieval: "vector" }),
  ["tech/_fragments/agentic-tool-use", "tech/_fragments/agentic-rag-retrieval"],
  "resolver: generic runtime → agentic-tool-use baseline directly",
);

// vector and hybrid deliberately share one fragment.
assertEq(
  resolveProjectAspects({ retrieval: "hybrid" }),
  ["tech/_fragments/agentic-rag-retrieval"],
  "resolver: retrieval hybrid maps to the same fragment as vector",
);

// The `none` sentinel means "not a promptware target" — no fragment, no error.
assertEq(
  resolveProjectAspects({
    agent_runtime: "none",
    agent_composition: "none",
    retrieval: "none",
    eval_runner: "none",
  }),
  [],
  "resolver: none sentinels resolve to zero fragments",
);

// single-agent inherits only the runtime baseline.
assertEq(
  resolveProjectAspects({ agent_runtime: "mcp", agent_composition: "single" }),
  ["tech/_fragments/runtime-mcp"],
  "resolver: agent_composition single adds no fragment",
);

// A registered-but-unauthored fragment fails on the disk check, not as unknown-value.
assertThrows(
  () => resolveProjectAspects({ eval_runner: "inspect" }),
  "doesn't exist on disk",
  "resolver: registered-but-unauthored eval runner fails with the missing-fragment message",
);

assertThrows(
  () => resolveProjectAspects({ agent_runtime: "langgraph" } as unknown as ProjectDescription),
  "unknown agent_runtime value",
  "resolver: rejects unknown agent_runtime value",
);

// The applicability vocabulary (ADR-012 D3) is derived from the registry, so it cannot
// drift from the composition vocabulary. The composite backend key is not declarable.
for (const aspect of ["agent_runtime", "agent_composition", "retrieval", "eval_runner", "frontend"]) {
  assertEq(
    DECLARABLE_ASPECTS.includes(aspect),
    true,
    `declarable aspects include ${aspect}`,
  );
}
assertEq(
  DECLARABLE_ASPECTS.includes("backend_language_framework"),
  false,
  "declarable aspects exclude the resolver's internal composite key",
);

// Composition merges the transitive baseline: runtime-claude-code includes agentic-tool-use.
const promptwareComposed: MergedProfile = composeProjectTechProfile({
  agent_runtime: "claude-code",
  agent_composition: "multi",
  eval_runner: "promptfoo",
});
const pwPrincipleIds = (promptwareComposed.principles ?? []).map(p => p.id);
for (const prefix of ["ATU", "RTCC", "MULTI", "EVAL"]) {
  assertEq(
    pwPrincipleIds.some(id => id.startsWith(`P-${prefix}-`)),
    true,
    `composed: principles include at least one P-${prefix}-*` +
      (prefix === "ATU" ? " (arrives transitively via runtime-claude-code)" : ""),
  );
}

// Deep merge across fragments on one defaults key: the runtime fragment contributes
// dispatch isolation, the multi-agent fragment contributes static composition, and the
// baseline contributes the delegation cap. The cap moved to the baseline in ADR-013 D3
// precisely so it also resolves for single-agent targets — the depth semantics and value
// themselves are pinned in tests/delegation-depth-cap.test.ts.
const topology = promptwareComposed.defaults?.["arch.agent-topology"] as Record<string, unknown>;
assertEq(topology?.isolation_default, "fresh-context-per-subagent", "composed: dispatch isolation from runtime fragment");
assertEq(topology?.composition, "static", "composed: static composition from multi-agent fragment");
assertEq(topology?.max_delegation_depth, 2, "composed: delegation cap from the agentic baseline (ADR-013 D3)");

// --------------------------------------------------------------------------
// Summary
// --------------------------------------------------------------------------
process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
