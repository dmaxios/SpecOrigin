#!/usr/bin/env node
/**
 * Phase 0 dual-runtime smoke test for SpecOrigin's build pipeline.
 *
 * Runs `specorigin build` against `tests/fixtures/hello-world/` and asserts that:
 *   1. Both runtime targets receive a corresponding output file for every canonical source.
 *   2. The non-frontmatter body is byte-identical across runtime targets (artifact equivalence).
 *   3. Each runtime's emitted frontmatter is well-formed and contains the expected shape.
 *   4. `--check` mode reports clean immediately after a build (idempotency).
 *   5. Tool-vocabulary translation actually happened (canonical verbs do not survive verbatim
 *      into runtime outputs when a mapping exists).
 *
 * This is the Phase 0 smoke test. It does not invoke Copilot or Claude Code at runtime;
 * that extension comes in Phase 1+ when an actual `re/`-only pipeline runs through both.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const FIXTURE = join(REPO_ROOT, "tests", "fixtures", "hello-world");
const BUILD_SCRIPT = join(REPO_ROOT, ".specorigin", "scripts", "build.ts");

const FRONTMATTER_RE = /^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/;
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`FAIL: ${msg}\n`);
}

function splitFrontmatter(text: string): { fm: Record<string, unknown>; body: string } {
  const m = FRONTMATTER_RE.exec(text);
  if (!m) return { fm: {}, body: text };
  const fm = (yaml.load(m[1]) ?? {}) as Record<string, unknown>;
  return { fm, body: m[2] };
}

function runBuild(check: boolean): number {
  const args = [
    "tsx",
    BUILD_SCRIPT,
    "--source",
    join(FIXTURE, ".specorigin"),
    "--repo-root",
    FIXTURE,
  ];
  if (check) args.push("--check");
  const result = spawnSync("npx", args, { stdio: "inherit" });
  return result.status ?? 1;
}

async function main(): Promise<number> {
  if (!existsSync(FIXTURE)) {
    process.stderr.write(`ERROR: fixture not found at ${FIXTURE}\n`);
    return 2;
  }

  // Clean any prior emission so the test starts deterministic.
  for (const runtimeRoot of [join(FIXTURE, ".github"), join(FIXTURE, ".claude")]) {
    if (existsSync(runtimeRoot)) {
      rmSync(runtimeRoot, { recursive: true, force: true });
    }
  }

  // 1. Build.
  const rc = runBuild(false);
  if (rc !== 0) {
    fail(`build exited nonzero: ${rc}`);
    return 1;
  }

  // 2. Each canonical command must produce one Copilot output AND one Claude output.
  const sources = (
    await glob("**/*.md", {
      cwd: join(FIXTURE, ".specorigin", "commands"),
      nodir: true,
    })
  )
    .map(p => join(FIXTURE, ".specorigin", "commands", p))
    .sort();

  if (sources.length === 0) {
    fail("no canonical sources found in fixture (smoke test cannot run)");
    return 1;
  }

  for (const sourcePath of sources) {
    const { fm } = splitFrontmatter(readFileSync(sourcePath, "utf-8"));
    const name =
      (fm.name as string | undefined) ?? sourcePath.split(sep).pop()!.replace(/\.md$/, "");

    const copilotOut = join(FIXTURE, ".github", "prompts", `${name}.prompt.md`);
    const claudeOut = join(FIXTURE, ".claude", "commands", `${name}.md`);

    if (!existsSync(copilotOut)) {
      fail(`missing Copilot emission for \`${name}\`: ${copilotOut}`);
    }
    if (!existsSync(claudeOut)) {
      fail(`missing Claude emission for \`${name}\`: ${claudeOut}`);
    }
    if (!existsSync(copilotOut) || !existsSync(claudeOut)) continue;

    // 3. Body equivalence.
    const { fm: copilotFm, body: copilotBody } = splitFrontmatter(readFileSync(copilotOut, "utf-8"));
    const { fm: claudeFm, body: claudeBody } = splitFrontmatter(readFileSync(claudeOut, "utf-8"));
    if (copilotBody !== claudeBody) {
      fail(`body diverges between Copilot and Claude for \`${name}\``);
    }

    // 4. Copilot frontmatter shape.
    if (copilotFm.mode !== "agent") {
      fail(`Copilot output for \`${name}\` missing or wrong \`mode\`: ${JSON.stringify(copilotFm.mode)}`);
    }
    if (!copilotFm.description) {
      fail(`Copilot output for \`${name}\` missing \`description\``);
    }

    // 5. Claude frontmatter shape.
    if (!claudeFm.description) {
      fail(`Claude output for \`${name}\` missing \`description\``);
    }

    // 6. Tool vocabulary translation actually happened.
    const canonicalTools = (fm.tools as string[] | undefined) ?? [];
    if (canonicalTools.length > 0) {
      const copilotTools = (copilotFm.tools as string[] | undefined) ?? [];
      const claudeTools = (claudeFm["allowed-tools"] as string[] | undefined) ?? [];
      if (copilotTools.length === 0) {
        fail(`Copilot output for \`${name}\` lost tool list: expected mapping for ${canonicalTools.join(",")}`);
      }
      if (claudeTools.length === 0) {
        fail(`Claude output for \`${name}\` lost tool list: expected mapping for ${canonicalTools.join(",")}`);
      }
      for (const verb of canonicalTools) {
        if (copilotTools.includes(verb)) {
          fail(`Copilot output for \`${name}\` carries unmapped canonical verb \`${verb}\``);
        }
        if (claudeTools.includes(verb)) {
          fail(`Claude output for \`${name}\` carries unmapped canonical verb \`${verb}\``);
        }
      }
    }
  }

  // 7. Idempotency — running --check after a clean build must report in-sync.
  const rcCheck = runBuild(true);
  if (rcCheck !== 0) {
    fail(`--check after build reported drift (exit ${rcCheck}); build is non-idempotent`);
  }

  if (failures.length > 0) {
    process.stderr.write(`\nsmoke FAILED (${failures.length} assertion(s))\n`);
    return 1;
  }

  process.stderr.write("smoke OK (dual-runtime build equivalence verified)\n");
  return 0;
}

main().then(rc => process.exit(rc));
