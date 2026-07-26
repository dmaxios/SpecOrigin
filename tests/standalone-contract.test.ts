#!/usr/bin/env node
/**
 * Pin the standalone-skill contract (ADR-010 D5, sharpened; ADR-011 D7).
 *
 * standalone: true = the skill degrades gracefully without the envelope and
 * may ship in the M3 plugin pack. Eligibility: kind: capability ∧ no
 * envelope-bound safety contract. This test verifies:
 *
 *   1. Every standalone: true skill declares kind: capability.
 *   2. Hard exclusions hold: integration write skills (emits_external:
 *      true) and governance-check skills never declare standalone: true.
 *   3. Every standalone skill documents its zero-context contract — a
 *      "## Standalone" body section (parameter derivation, output default,
 *      advisory governance).
 *   4. The build folds non-standard frontmatter under metadata in runtime
 *      emissions (Agent Skills spec) — checked on a standalone exemplar.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SKILLS = join(REPO_ROOT, "specorigin", "skills");
const failures: string[] = [];

function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name === "SKILL.md") out.push(p);
  }
  return out;
}
function frontmatter(text: string): Record<string, unknown> {
  const m = /^---\s*\n([\s\S]*?)\n---/.exec(text);
  return m ? ((yaml.load(m[1]) ?? {}) as Record<string, unknown>) : {};
}

process.stderr.write("\nstandalone-skill contract pinning\n");

const skills = walk(SKILLS).map(p => ({ path: p, text: readFileSync(p, "utf-8") }));
const parsed = skills.map(s => ({ ...s, fm: frontmatter(s.text) }));
const standalone = parsed.filter(s => s.fm.standalone === true);

if (standalone.length > 0) ok(`${standalone.length} skill(s) declare standalone: true`);
else fail("no standalone skills declared — the M3 plugin pack would be empty");

for (const s of standalone) {
  const name = String(s.fm.name);
  if (s.fm.kind === "capability") ok(`${name}: kind: capability`);
  else fail(`${name}: standalone requires kind: capability (got ${JSON.stringify(s.fm.kind)})`);

  if (s.fm.emits_external === true) fail(`${name}: integration WRITE skill declared standalone — its safety contract IS the envelope`);
  if (name.endsWith("/governance-check")) fail(`${name}: governance-check is envelope-bound (gate policy) — standalone forbidden`);

  if (/\n## Standalone\n/.test(s.text)) ok(`${name}: documents its zero-context contract (## Standalone section)`);
  else fail(`${name}: missing the ## Standalone body section`);

  // A standalone skill that also declares `consumes:` states two things that
  // contradict each other: Error Handling hard-fails on a missing declared input,
  // while Standalone says to elicit it. Nothing arbitrated, so the reader had to
  // guess — and during the D7 probe the emitting agent guessed (correctly, but
  // unrecorded). The shared block arbitrates it once: substitution is legitimate
  // outside the envelope, and the substitute must be named in the output.
  const declaresConsumes = Array.isArray((s.fm as { consumes?: unknown }).consumes);
  if (declaresConsumes) {
    if (/<!-- include: standalone-substitution\.md -->/.test(s.text)) {
      ok(`${name}: standalone + consumes carries the substitution clause`);
    } else {
      fail(
        `${name}: declares standalone: true AND consumes:, but omits ` +
          `<!-- include: standalone-substitution.md -->. Its Error Handling and Standalone ` +
          `sections contradict each other on whether a declared input is mandatory.`,
      );
    }
  }
}

// ADR-009 full adoption: every skill carries kind + exec (promotion invariant).
{
  const unclassified = parsed.filter(s => s.fm.kind === undefined || s.fm.exec === undefined);
  if (unclassified.length === 0) ok(`ADR-009 fully adopted: all ${parsed.length} skills carry kind + exec`);
  else for (const s of unclassified.slice(0, 5)) fail(`unclassified skill (no kind/exec): ${s.fm.name ?? s.path}`);
}

// Hard exclusions across the whole catalog (belt + suspenders vs. schema).
for (const s of parsed) {
  const name = String(s.fm.name ?? s.path);
  if (s.fm.emits_external === true && s.fm.standalone === true)
    fail(`${name}: emits_external + standalone must never combine`);
}
ok("no integration write skill declares standalone (catalog-wide)");

// ---- 4. Runtime emissions fold non-standard keys under metadata ----
const emitted = join(REPO_ROOT, ".claude", "skills", "sec", "secret-scan", "SKILL.md");
if (existsSync(emitted)) {
  const fm = frontmatter(readFileSync(emitted, "utf-8"));
  const meta = (fm.metadata ?? {}) as Record<string, unknown>;
  const nonStandardTopLevel = Object.keys(fm).filter(
    k => !["name", "description", "license", "allowed-tools", "compatibility", "metadata"].includes(k),
  );
  if (nonStandardTopLevel.length === 0 && meta.standalone === true)
    ok("runtime emission folds non-standard frontmatter under metadata (Agent Skills spec)");
  else fail(`emission fold broken: top-level extras ${JSON.stringify(nonStandardTopLevel)}, metadata.standalone=${JSON.stringify(meta.standalone)}`);
  if (typeof fm.name === "string" && !fm.name.includes("/") && meta.canonical_name === "sec/secret-scan")
    ok("emitted name is kebab-case; canonical identity preserved in metadata.canonical_name");
  else fail(`emitted name/canonical_name wrong: name=${JSON.stringify(fm.name)} canonical=${JSON.stringify(meta.canonical_name)}`);
} else {
  fail("expected emitted skill .claude/skills/sec/secret-scan/SKILL.md not found");
}

// ----------------------------------------------------------------------
if (failures.length > 0) {
  process.stderr.write(`\n${failures.length} failure(s)\n`);
  process.exit(1);
}
process.stderr.write("\nall assertions passed\n");
