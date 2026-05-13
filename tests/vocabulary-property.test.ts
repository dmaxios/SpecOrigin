#!/usr/bin/env node
/**
 * Property test for the dual-runtime tool-vocabulary table.
 *
 * Closes the §6.2 gap from the 2026-05-13 security assessment: the smoke
 * test (tests/build-smoke.ts) exercises vocabulary translation on exactly
 * one fixture (`hello-world`) which uses only 2 of the 7 canonical verbs.
 * A silent mis-mapping for any other (verb, runtime) cell — e.g. `glob`
 * mapped to the wrong tool name in Claude, or `agent` accidentally
 * translated to a Copilot Mode tool that doesn't exist — would not fire
 * the existing smoke test.
 *
 * This test builds a synthetic command that uses ALL canonical verbs at
 * once, runs the real build.ts against it, and asserts for every
 * (verb × runtime) cell in build.yaml.tool_vocabulary:
 *
 *   1. The mapped tool name appears in the runtime artifact.
 *   2. The canonical verb does NOT survive verbatim into the runtime artifact.
 *
 * Strategy: synthetic fixture in tmp + build.ts via --source / --repo-root.
 * No mutation of the real working tree.
 */
import { execSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const BUILD_SCRIPT = join(REPO_ROOT, ".specorigin", "scripts", "build.ts");
const REAL_BUILD_YAML = join(REPO_ROOT, ".specorigin", "configs", "build.yaml");

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nvocabulary-table property test\n");

interface BuildConfigShape {
  tool_vocabulary: Record<string, { copilot?: string; claude?: string }>;
}

const cfg = yaml.load(readFileSync(REAL_BUILD_YAML, "utf-8")) as BuildConfigShape;
const verbs = Object.keys(cfg.tool_vocabulary).sort();
if (verbs.length === 0) {
  fail("build.yaml has no tool_vocabulary entries — property test has nothing to verify");
  process.exit(1);
}
ok(`build.yaml declares ${verbs.length} canonical verb(s): ${verbs.join(", ")}`);

// Every verb must have BOTH a copilot and claude mapping. Missing either
// side means a runtime emission is silently broken for that verb.
for (const v of verbs) {
  const cell = cfg.tool_vocabulary[v];
  if (!cell.copilot) fail(`verb '${v}' has no copilot mapping`);
  if (!cell.claude) fail(`verb '${v}' has no claude mapping`);
  if (cell.copilot && cell.claude) {
    ok(`'${v}' → copilot:'${cell.copilot}' + claude:'${cell.claude}'`);
  }
}

// ----------------------------------------------------------------------
// Build a synthetic fixture that uses every canonical verb at once.
// ----------------------------------------------------------------------

const sandbox = mkdtempSync(join(tmpdir(), "vocab-property-"));
try {
  const sb = join(sandbox, ".specorigin");
  mkdirSync(join(sb, "configs"), { recursive: true });
  mkdirSync(join(sb, "commands", "_shared"), { recursive: true });

  // Copy the real build.yaml so the test exercises the canonical mapping.
  writeFileSync(join(sb, "configs", "build.yaml"), readFileSync(REAL_BUILD_YAML, "utf-8"));

  const probeBody = [
    "---",
    `name: vocab-probe`,
    `description: Synthetic command used by tests/vocabulary-property.test.ts to verify the tool_vocabulary mapping for every (verb × runtime) cell. Not for production dispatch.`,
    `tools: [${verbs.join(", ")}]`,
    "---",
    "",
    "# `/vocab-probe`",
    "",
    "Synthetic probe — touches every canonical verb. The build step should translate this command's `tools:` frontmatter according to build.yaml.tool_vocabulary.",
    "",
  ].join("\n");
  writeFileSync(join(sb, "commands", "_shared", "vocab-probe.md"), probeBody);

  // Run the build.
  try {
    execSync(
      `npx tsx ${BUILD_SCRIPT} --source ${sb} --repo-root ${sandbox}`,
      { cwd: REPO_ROOT, stdio: "pipe" },
    );
  } catch (err) {
    fail(`build.ts failed against the synthetic fixture: ${(err as Error).message}`);
    process.exit(1);
  }
  ok("build.ts emitted runtime artifacts for the synthetic vocab-probe command");

  // ----------------------------------------------------------------------
  // Locate the emitted artifacts.
  // Copilot path: <root>/agents OR <root>/prompts — we don't know which
  // until we inspect build.yaml. Read it back from the sandbox.
  // ----------------------------------------------------------------------

  interface BuildConfigPaths {
    targets: {
      copilot: { root: string; paths: { commands: string }; file_extensions: { commands: string } };
      claude: { root: string; paths: { commands: string }; file_extensions: { commands: string } };
    };
  }
  const cfg2 = yaml.load(readFileSync(join(sb, "configs", "build.yaml"), "utf-8")) as BuildConfigPaths;
  const copilotOut = join(
    sandbox,
    cfg2.targets.copilot.root,
    cfg2.targets.copilot.paths.commands,
    `vocab-probe${cfg2.targets.copilot.file_extensions.commands}`,
  );
  const claudeOut = join(
    sandbox,
    cfg2.targets.claude.root,
    cfg2.targets.claude.paths.commands,
    `vocab-probe${cfg2.targets.claude.file_extensions.commands}`,
  );

  let copilotBody: string;
  let claudeBody: string;
  try {
    copilotBody = readFileSync(copilotOut, "utf-8");
    claudeBody = readFileSync(claudeOut, "utf-8");
  } catch (err) {
    fail(`could not read emitted artifacts: ${(err as Error).message}`);
    process.exit(1);
  }
  ok("emitted Copilot artifact present");
  ok("emitted Claude artifact present");

  function parseFm(body: string): Record<string, unknown> {
    const m = body.match(/^---\n([\s\S]*?)\n---/);
    if (!m) return {};
    const doc = yaml.load(m[1]);
    return typeof doc === "object" && doc !== null ? (doc as Record<string, unknown>) : {};
  }

  const copilotFm = parseFm(copilotBody);
  const claudeFm = parseFm(claudeBody);

  // Copilot frontmatter convention: `tools: [...]` (same field name).
  // Claude convention: `allowed-tools: [...]` (per build.ts skill/command transforms).
  // Verify both are present; if either is empty / mis-named the build is broken.
  const copilotTools = copilotFm.tools as string[] | undefined;
  const claudeTools = (claudeFm["allowed-tools"] ?? claudeFm.tools) as string[] | undefined;

  if (!Array.isArray(copilotTools) || copilotTools.length === 0) {
    fail("Copilot artifact has no tools[] in frontmatter — vocab table not applied");
  } else {
    ok(`Copilot tools list has ${copilotTools.length} entries`);
  }
  if (!Array.isArray(claudeTools) || claudeTools.length === 0) {
    fail("Claude artifact has no allowed-tools[]/tools[] in frontmatter — vocab table not applied");
  } else {
    ok(`Claude tools list has ${claudeTools.length} entries`);
  }

  // ----------------------------------------------------------------------
  // Cell-by-cell property check (14 cells for 7 verbs × 2 runtimes).
  // ----------------------------------------------------------------------

  for (const v of verbs) {
    const expectedCopilot = cfg.tool_vocabulary[v].copilot!;
    const expectedClaude = cfg.tool_vocabulary[v].claude!;

    // Copilot side: mapped name present, canonical absent.
    if (copilotTools?.includes(expectedCopilot)) {
      ok(`copilot[${v}] → '${expectedCopilot}': mapped name present`);
    } else {
      fail(`copilot[${v}]: expected '${expectedCopilot}' in tools[], got ${JSON.stringify(copilotTools)}`);
    }
    if (copilotTools?.includes(v) && v !== expectedCopilot) {
      fail(`copilot[${v}]: canonical verb '${v}' leaked into Copilot tools[]`);
    } else {
      ok(`copilot[${v}]: canonical verb '${v}' does not leak`);
    }

    // Claude side: mapped name present, canonical absent.
    if (claudeTools?.includes(expectedClaude)) {
      ok(`claude[${v}] → '${expectedClaude}': mapped name present`);
    } else {
      fail(`claude[${v}]: expected '${expectedClaude}' in allowed-tools[], got ${JSON.stringify(claudeTools)}`);
    }
    if (claudeTools?.includes(v) && v !== expectedClaude) {
      fail(`claude[${v}]: canonical verb '${v}' leaked into Claude allowed-tools[]`);
    } else {
      ok(`claude[${v}]: canonical verb '${v}' does not leak`);
    }
  }

  // ----------------------------------------------------------------------
  // Negative test: introduce an unknown verb; the build should reject it
  // (or pass it through unchanged — either is documentable behavior; we
  // just need a definite outcome). Today's build emits the verb verbatim
  // when no mapping exists. Assert that behavior is consistent so a
  // future silent change is caught.
  // ----------------------------------------------------------------------

  const probeWithUnknown = probeBody.replace(
    `tools: [${verbs.join(", ")}]`,
    `tools: [${verbs.join(", ")}, definitely_not_a_real_verb]`,
  );
  writeFileSync(join(sb, "commands", "_shared", "vocab-probe.md"), probeWithUnknown);
  try {
    execSync(
      `npx tsx ${BUILD_SCRIPT} --source ${sb} --repo-root ${sandbox}`,
      { cwd: REPO_ROOT, stdio: "pipe" },
    );
  } catch {
    // Reject mode: the build refused. Acceptable; document that.
    ok("unknown verb 'definitely_not_a_real_verb' → build rejected (strict mode)");
    // Skip the pass-through assertion below.
    process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
    if (failures.length > 0) process.exit(1);
    process.exit(0);
  }
  // Pass-through mode: build emitted; verify the unknown verb survived verbatim.
  const copilotBody2 = readFileSync(copilotOut, "utf-8");
  const copilotTools2 = (parseFm(copilotBody2).tools as string[] | undefined) ?? [];
  if (copilotTools2.includes("definitely_not_a_real_verb")) {
    ok("unknown verb survives verbatim in Copilot output (pass-through mode is the consistent behavior)");
  } else {
    fail("unknown verb neither rejected nor passed through — behavior is non-deterministic");
  }
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
