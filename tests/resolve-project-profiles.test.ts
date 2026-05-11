#!/usr/bin/env node
/**
 * Test for resolve-project-profiles.ts.
 *
 * Verifies the meta-orchestrator's profile-resolution preprocessing per
 * ADR-004 §Composition + §Project-description-driven-composition:
 *
 *   1. Umbrella tech profile case  → loads + writes single effective file.
 *   2. Project-description case    → composes via resolver, writes single effective file.
 *   3. Missing config              → emits clarification, writes summary, exits 0.
 *   4. Mutually-exclusive config   → fails with a clear error (tech axis).
 *   5. Unknown industry profile    → fails with profile-resolution error.
 *   6. Unsupported aspect combo    → fails (resolver error).
 *   7. Delivery profile pinned     → loads + derives delivery_style from profile.
 *   8. Delivery unpinned (default) → delivery_style defaults to hybrid, no profile loaded.
 *   9. Unknown delivery profile    → fails with profile-resolution error.
 *  10. Audience profile pinned     → loads + derives team_size from profile.
 *  11. Audience unpinned (default) → team_size defaults to small-team, no profile loaded.
 *  12. Unknown audience profile    → fails with profile-resolution error.
 *
 * Each case spawns the script as a subprocess against an isolated config + context dir
 * so the live `.specorigin/configs/project.yaml` is not touched.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SCRIPT = join(REPO_ROOT, ".specorigin", "scripts", "resolve-project-profiles.ts");
const LIVE_CONFIG = join(REPO_ROOT, ".specorigin", "configs", "project.yaml");
const LIVE_CONFIG_BACKUP = `${LIVE_CONFIG}.test-backup`;

const failures: string[] = [];

function ok(msg: string): void { process.stderr.write(`  ✓ ${msg}\n`); }
function fail(msg: string): void { failures.push(msg); process.stderr.write(`  ✗ ${msg}\n`); }
function assertEq<T>(actual: T, expected: T, label: string): void {
  if (JSON.stringify(actual) === JSON.stringify(expected)) ok(label);
  else fail(`${label}\n      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}
function assertContains(haystack: string, needle: string, label: string): void {
  if (haystack.includes(needle)) ok(label);
  else fail(`${label}\n      expected to contain: ${needle}\n      got: ${haystack}`);
}

interface RunResult { code: number; stdout: string; stderr: string; }

function runScript(contextDir: string): RunResult {
  const r = spawnSync("npx", ["tsx", SCRIPT, contextDir], { encoding: "utf-8" });
  return { code: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };
}

function withTempConfig(yaml: string | null, fn: () => void): void {
  // Backup the live config; restore in finally.
  const hadLive = existsSync(LIVE_CONFIG);
  if (hadLive) {
    writeFileSync(LIVE_CONFIG_BACKUP, readFileSync(LIVE_CONFIG, "utf-8"));
  }
  try {
    if (yaml === null) {
      if (existsSync(LIVE_CONFIG)) rmSync(LIVE_CONFIG);
    } else {
      writeFileSync(LIVE_CONFIG, yaml);
    }
    fn();
  } finally {
    if (hadLive) {
      writeFileSync(LIVE_CONFIG, readFileSync(LIVE_CONFIG_BACKUP, "utf-8"));
      rmSync(LIVE_CONFIG_BACKUP);
    } else if (existsSync(LIVE_CONFIG)) {
      rmSync(LIVE_CONFIG);
    }
  }
}

const tmpRoot = mkdtempSync(join(tmpdir(), "spor-resolve-test-"));

// --------------------------------------------------------------------------
// Case 1: umbrella tech profile (default demo-fixture config)
// --------------------------------------------------------------------------
process.stderr.write("test 1: umbrella tech profile\n");
withTempConfig(
  `version: "1"
profiles:
  industry: small-business-saas
  tech: web-spa-node-ts
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-1-umbrella");
    const r = runScript(ctx);
    assertEq(r.code, 0, "case 1: exit 0");
    const summary = JSON.parse(readFileSync(join(ctx, "resolution-summary.json"), "utf-8"));
    assertEq(summary.industry_profile_pinned, "small-business-saas", "case 1: industry pinned");
    assertEq(summary.tech_pinning_mode, "umbrella", "case 1: tech mode = umbrella");
    assertEq(summary.tech_profile_pinned_or_aspects, "web-spa-node-ts", "case 1: tech umbrella name");
    assertEq(summary.delivery_style, "hybrid", "case 1: delivery_style defaults to hybrid when unset");
    assertEq(summary.clarifications_needed.length, 0, "case 1: no clarifications");
    assertEq(existsSync(join(ctx, "industry-profile-effective.json")), true, "case 1: industry effective written");
    assertEq(existsSync(join(ctx, "tech-profile-effective.json")), true, "case 1: tech effective written");
  },
);

// --------------------------------------------------------------------------
// Case 2: project-description block
// --------------------------------------------------------------------------
process.stderr.write("\ntest 2: project-description tech composition\n");
withTempConfig(
  `version: "1"
profiles:
  industry: medical-software-de
  delivery: agile
project_description:
  frontend: spa
  backend_language: java
  backend_framework: spring-boot
  iam: keycloak
  database: postgres
  deployment: [cloud]
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-2-project-desc");
    const r = runScript(ctx);
    assertEq(r.code, 0, "case 2: exit 0");
    const summary = JSON.parse(readFileSync(join(ctx, "resolution-summary.json"), "utf-8"));
    assertEq(summary.industry_profile_pinned, "medical-software-de", "case 2: industry pinned");
    assertEq(summary.tech_pinning_mode, "project-description", "case 2: tech mode = project-description");
    assertEq(summary.delivery_style, "agile", "case 2: delivery_style derived from pinned delivery profile");
    assertEq(summary.clarifications_needed.length, 0, "case 2: no clarifications");
    // Effective tech profile should be a synthesized merge of 5 fragments.
    const effective = JSON.parse(readFileSync(join(ctx, "tech-profile-effective.json"), "utf-8"));
    assertEq(effective.kind, "tech", "case 2: synthesized profile kind=tech");
    const principleIds: string[] = (effective.principles ?? []).map((p: { id: string }) => p.id);
    const prefixes = ["WSPA", "JVM", "KC", "PG", "CL"];
    for (const prefix of prefixes) {
      assertEq(
        principleIds.some(id => id.startsWith(`P-${prefix}-`)),
        true,
        `case 2: principle prefix P-${prefix}- present (from fragment)`,
      );
    }
    // Effective industry profile should include medical-device-iec62304 content.
    const industryEffective = JSON.parse(
      readFileSync(join(ctx, "industry-profile-effective.json"), "utf-8"),
    );
    const industryPrincipleIds: string[] = (industryEffective.principles ?? []).map((p: { id: string }) => p.id);
    assertEq(
      industryPrincipleIds.some(id => id.startsWith("P-DE-")),
      true,
      "case 2: industry has P-DE-* (from medical-software-de outer)",
    );
    assertEq(
      industryPrincipleIds.some(id => /^P-\d{3}$/.test(id)),
      true,
      "case 2: industry has P-NNN (from included medical-device-iec62304 base)",
    );
  },
);

// --------------------------------------------------------------------------
// Case 3: missing config — emits clarification, exits 0
// --------------------------------------------------------------------------
process.stderr.write("\ntest 3: missing .specorigin/configs/project.yaml\n");
withTempConfig(null, () => {
  const ctx = join(tmpRoot, "case-3-missing");
  const r = runScript(ctx);
  assertEq(r.code, 0, "case 3: exit 0");
  const summary = JSON.parse(readFileSync(join(ctx, "resolution-summary.json"), "utf-8"));
  assertEq(summary.industry_profile_pinned, null, "case 3: no industry pinned");
  assertEq(summary.tech_pinning_mode, "none", "case 3: tech mode = none");
  assertEq(summary.clarifications_needed.length, 1, "case 3: one clarification emitted");
  assertContains(
    summary.clarifications_needed[0].question,
    "No .specorigin/configs/project.yaml found",
    "case 3: clarification mentions missing config",
  );
});

// --------------------------------------------------------------------------
// Case 4: mutually-exclusive config (umbrella + project block)
// --------------------------------------------------------------------------
process.stderr.write("\ntest 4: mutually-exclusive umbrella + project block\n");
withTempConfig(
  `version: "1"
profiles:
  industry: small-business-saas
  tech: web-spa-node-ts
project_description:
  frontend: spa
  backend_language: java
  backend_framework: spring-boot
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-4-conflict");
    const r = runScript(ctx);
    assertEq(r.code, 1, "case 4: exit 1 (fatal)");
    assertContains(
      r.stderr,
      "mutually exclusive",
      "case 4: error message says 'mutually exclusive'",
    );
  },
);

// --------------------------------------------------------------------------
// Case 5: unknown industry profile
// --------------------------------------------------------------------------
process.stderr.write("\ntest 5: unknown industry profile\n");
withTempConfig(
  `version: "1"
profiles:
  industry: nonexistent-profile-xyz
  tech: web-spa-node-ts
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-5-unknown");
    const r = runScript(ctx);
    assertEq(r.code, 1, "case 5: exit 1 (fatal)");
    assertContains(r.stderr, "industry profile resolution failed", "case 5: error mentions industry resolution");
  },
);

// --------------------------------------------------------------------------
// Case 6: unsupported aspect combo
// --------------------------------------------------------------------------
process.stderr.write("\ntest 6: unsupported aspect combination (python + spring-boot)\n");
withTempConfig(
  `version: "1"
profiles:
  industry: small-business-saas
project_description:
  frontend: spa
  backend_language: python
  backend_framework: spring-boot
  iam: keycloak
  database: postgres
  deployment: [cloud]
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-6-bad-combo");
    const r = runScript(ctx);
    assertEq(r.code, 1, "case 6: exit 1 (fatal)");
    assertContains(r.stderr, "unsupported backend_language+framework", "case 6: error mentions unsupported combo");
  },
);

// --------------------------------------------------------------------------
// Case 7: delivery profile pinned (Phase 3)
// --------------------------------------------------------------------------
process.stderr.write("\ntest 7: delivery profile pinned\n");
withTempConfig(
  `version: "1"
profiles:
  industry: small-business-saas
  tech: web-spa-node-ts
  delivery: classical
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-7-delivery-profile");
    const r = runScript(ctx);
    assertEq(r.code, 0, "case 7: exit 0");
    const summary = JSON.parse(readFileSync(join(ctx, "resolution-summary.json"), "utf-8"));
    assertEq(summary.delivery_pinning_mode, "profile", "case 7: delivery mode = profile");
    assertEq(summary.delivery_profile_pinned, "classical", "case 7: delivery profile name");
    assertEq(summary.delivery_style, "classical", "case 7: delivery_style derived from profile");
    assertEq(
      existsSync(join(ctx, "delivery-profile-effective.json")),
      true,
      "case 7: delivery effective profile written",
    );
    const effective = JSON.parse(
      readFileSync(join(ctx, "delivery-profile-effective.json"), "utf-8"),
    );
    assertEq(effective.kind, "delivery", "case 7: effective profile kind=delivery");
    assertEq(effective.delivery_style, "classical", "case 7: effective profile carries delivery_style");
  },
);

// --------------------------------------------------------------------------
// Case 8: delivery unpinned → defaults to hybrid silently, no profile loaded
// --------------------------------------------------------------------------
process.stderr.write("\ntest 8: delivery unpinned (default mode)\n");
withTempConfig(
  `version: "1"
profiles:
  industry: small-business-saas
  tech: web-spa-node-ts
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-8-delivery-default");
    const r = runScript(ctx);
    assertEq(r.code, 0, "case 8: exit 0");
    const summary = JSON.parse(readFileSync(join(ctx, "resolution-summary.json"), "utf-8"));
    assertEq(summary.delivery_pinning_mode, "default", "case 8: delivery mode = default");
    assertEq(summary.delivery_profile_pinned, null, "case 8: no delivery profile pinned");
    assertEq(summary.delivery_profile_effective_path, null, "case 8: no delivery effective profile written");
    assertEq(summary.delivery_style, "hybrid", "case 8: delivery_style defaults to hybrid");
    assertEq(
      existsSync(join(ctx, "delivery-profile-effective.json")),
      false,
      "case 8: no delivery-profile-effective.json on disk",
    );
  },
);

// --------------------------------------------------------------------------
// Case 9: unknown delivery profile
// --------------------------------------------------------------------------
process.stderr.write("\ntest 9: unknown delivery profile\n");
withTempConfig(
  `version: "1"
profiles:
  industry: small-business-saas
  tech: web-spa-node-ts
  delivery: nonexistent-delivery-xyz
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-9-delivery-unknown");
    const r = runScript(ctx);
    assertEq(r.code, 1, "case 9: exit 1 (fatal)");
    assertContains(
      r.stderr,
      "delivery profile resolution failed",
      "case 9: error mentions delivery resolution",
    );
  },
);

// --------------------------------------------------------------------------
// Case 10: audience profile pinned
// --------------------------------------------------------------------------
process.stderr.write("\ntest 10: audience profile pinned\n");
withTempConfig(
  `version: "1"
profiles:
  industry: small-business-saas
  tech: web-spa-node-ts
  audience: solo
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-10-audience-profile");
    const r = runScript(ctx);
    assertEq(r.code, 0, "case 10: exit 0");
    const summary = JSON.parse(readFileSync(join(ctx, "resolution-summary.json"), "utf-8"));
    assertEq(summary.audience_pinning_mode, "profile", "case 10: audience mode = profile");
    assertEq(summary.audience_profile_pinned, "solo", "case 10: audience profile name");
    assertEq(summary.team_size, "solo", "case 10: team_size derived from profile");
    assertEq(
      existsSync(join(ctx, "audience-profile-effective.json")),
      true,
      "case 10: audience effective profile written",
    );
    const effective = JSON.parse(
      readFileSync(join(ctx, "audience-profile-effective.json"), "utf-8"),
    );
    assertEq(effective.kind, "audience", "case 10: effective profile kind=audience");
    assertEq(effective.team_size, "solo", "case 10: effective profile carries team_size");
    // Tier-1 cache must include the audience effective profile path (ADR-005).
    const tier1Files: string[] = summary.cache_boundaries.tier_1.files;
    assertEq(
      tier1Files.some(p => p.endsWith("audience-profile-effective.json")),
      true,
      "case 10: audience effective path included in tier_1 cache",
    );
  },
);

// --------------------------------------------------------------------------
// Case 11: audience unpinned → defaults to small-team silently, no profile loaded
// --------------------------------------------------------------------------
process.stderr.write("\ntest 11: audience unpinned (default mode)\n");
withTempConfig(
  `version: "1"
profiles:
  industry: small-business-saas
  tech: web-spa-node-ts
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-11-audience-default");
    const r = runScript(ctx);
    assertEq(r.code, 0, "case 11: exit 0");
    const summary = JSON.parse(readFileSync(join(ctx, "resolution-summary.json"), "utf-8"));
    assertEq(summary.audience_pinning_mode, "default", "case 11: audience mode = default");
    assertEq(summary.audience_profile_pinned, null, "case 11: no audience profile pinned");
    assertEq(
      summary.audience_profile_effective_path,
      null,
      "case 11: no audience effective profile written",
    );
    assertEq(summary.team_size, "small-team", "case 11: team_size defaults to small-team");
    assertEq(
      existsSync(join(ctx, "audience-profile-effective.json")),
      false,
      "case 11: no audience-profile-effective.json on disk",
    );
  },
);

// --------------------------------------------------------------------------
// Case 12: unknown audience profile
// --------------------------------------------------------------------------
process.stderr.write("\ntest 12: unknown audience profile\n");
withTempConfig(
  `version: "1"
profiles:
  industry: small-business-saas
  tech: web-spa-node-ts
  audience: nonexistent-audience-xyz
fixture: demo-fixture
`,
  () => {
    const ctx = join(tmpRoot, "case-12-audience-unknown");
    const r = runScript(ctx);
    assertEq(r.code, 1, "case 12: exit 1 (fatal)");
    assertContains(
      r.stderr,
      "audience profile resolution failed",
      "case 12: error mentions audience resolution",
    );
  },
);

// --------------------------------------------------------------------------
// Cleanup + summary
// --------------------------------------------------------------------------
rmSync(tmpRoot, { recursive: true, force: true });
process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) process.exit(1);
