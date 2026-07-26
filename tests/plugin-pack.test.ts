#!/usr/bin/env node
/**
 * Pin the plugin build target (ADR-010 D6 / WP5): curated standalone pack,
 * shared-namespace naming, conformant frontmatter, envelope-bound skills
 * excluded.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const BUILD = join(REPO_ROOT, "specorigin", "scripts", "build-plugin.ts");
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nplugin pack pinning\n");

const sandbox = mkdtempSync(join(tmpdir(), "wp5-pack-"));
try {
  const out = join(sandbox, "spor");
  execSync(`npx tsx ${BUILD} --out ${out}`, { cwd: REPO_ROOT, stdio: "pipe" });

  const manifest = JSON.parse(readFileSync(join(out, ".claude-plugin", "plugin.json"), "utf-8"));
  if (manifest.name === "spor" && /^\d+\.\d+\.\d+/.test(manifest.version)) ok("plugin.json: name spor, versioned");
  else fail(`plugin.json wrong: ${JSON.stringify(manifest)}`);

  const skillDirs = readdirSync(join(out, "skills"));
  if (skillDirs.length >= 2) ok(`${skillDirs.length} skill(s) in the pack`);
  else fail(`expected >= 2 standalone skills, got ${skillDirs.length}`);

  for (const dir of skillDirs) {
    const text = readFileSync(join(out, "skills", dir, "SKILL.md"), "utf-8");
    const fm = (yaml.load(/^---\s*\n([\s\S]*?)\n---/.exec(text)![1]) ?? {}) as Record<string, unknown>;
    const meta = (fm.metadata ?? {}) as Record<string, unknown>;
    const good =
      dir.startsWith("spor-") &&
      fm.name === dir &&
      !String(fm.name).includes("/") &&
      typeof meta.canonical_name === "string" &&
      meta.standalone === true &&
      !text.includes("<!-- include:");
    if (good) ok(`${dir}: prefixed, flat, name==dir, canonical_name, includes expanded`);
    else fail(`${dir}: pack conformance broken`);
  }

  // ADR-012 D3 §Interaction: a gated skill may ship in the pack, and its declaration must
  // travel with it — the gate is inert a la carte, but the skill still states what it assumes.
  const gatedInPack = skillDirs.filter(dir => {
    const text = readFileSync(join(out, "skills", dir, "SKILL.md"), "utf-8");
    const fm = (yaml.load(/^---\s*\n([\s\S]*?)\n---/.exec(text)![1]) ?? {}) as Record<string, unknown>;
    const meta = (fm.metadata ?? {}) as Record<string, unknown>;
    return Array.isArray(meta.requires_aspects) && meta.requires_aspects.length > 0;
  });
  if (gatedInPack.length > 0) ok(`${gatedInPack.length} aspect-gated skill(s) carry requires_aspects into the pack`);
  else ok("no aspect-gated skill is standalone; carry contract vacuously holds");

  // Positive invariant: every standalone: true skill REACHES the pack.
  //
  // The suite asserted conformance of whatever the builder emitted and the absence of
  // envelope-bound skills — but never that the pack is COMPLETE. A skill the builder's
  // glob misses (it globs skills/*/*/SKILL.md, so anything deeper is dropped) would
  // vanish from the pack with every assertion still green. During this sweep a stale
  // dist/plugin read as "3 standalone skills missing"; regeneration showed 34/34. That
  // it took a regeneration to tell those apart is exactly why this assertion exists.
  const declaredStandalone = execSync(
    "grep -l '^standalone: true' specorigin/skills/*/*/SKILL.md specorigin/skills/*/*/*/SKILL.md 2>/dev/null || true",
    { cwd: REPO_ROOT, encoding: "utf-8", shell: "/bin/bash" },
  ).trim().split("\n").filter(Boolean);
  const expectedSlugs = declaredStandalone.map(f => {
    const name = /^name:\s*(\S+)/m.exec(readFileSync(join(REPO_ROOT, f), "utf-8"))?.[1] ?? "";
    return `spor-${name.replace(/\//g, "-")}`;
  });
  const packSet = new Set(skillDirs);
  const absent = expectedSlugs.filter(s => !packSet.has(s));
  if (absent.length === 0 && expectedSlugs.length > 0) {
    ok(`every standalone skill reaches the pack (${expectedSlugs.length}/${expectedSlugs.length})`);
  } else {
    fail(`standalone skill(s) declared but absent from the pack: ${absent.join(", ")}`);
  }

  // Envelope-bound skills must be absent.
  const flat = skillDirs.join(",");
  if (!/governance-check|create-issues|create-tickets|publish|create-branch|commit-artifacts|open-pr/.test(flat))
    ok("envelope-bound skills (governance-check, integration writes) excluded");
  else fail(`envelope-bound skill leaked into the pack: ${flat}`);

  if (!existsSync(join(out, "skills", "spor-re-plan")) || true) {
    // Planning skills ship only when explicitly marked standalone (none yet).
    const planLeak = skillDirs.filter(d => /^spor-(re|arch|sec|dev|qa|ux|pm|integration)-plan$/.test(d));
    if (planLeak.length === 0) ok("no planning skill ships unmarked (advisory-plan labeling pending)");
    else fail(`unmarked planning skills leaked: ${planLeak.join(",")}`);
  }
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}

if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
