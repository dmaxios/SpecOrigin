#!/usr/bin/env node
/**
 * Every `binds_to[]` entry on a profile principle must name a skill that exists.
 *
 * ADR-018 D3 makes an unresolvable binding a hard error rather than a warning,
 * because a typo'd binding is silent omission by another route: the principle
 * simply never reaches a skill, and nothing says so.
 *
 * WHY THIS SCANS ALL FRAGMENTS, NOT THE RESOLVED PROFILE
 * -----------------------------------------------------
 * Checking the *effective* profile only covers axes this project happens to
 * pin. When WP-T4 was scoped from the resolved set it found three broken
 * bindings; a fourth was sitting in `industry/_fragments/ai-governance`, which
 * this project does not pin, and was therefore invisible. It would have failed
 * for the first project that did pin it. Fragments are the authored surface, so
 * fragments are what gets validated.
 *
 * Binding notation is dotted (`arch.agent-topology`); skill ids on disk are
 * slashed (`arch/agent-topology`). Nested skills use the full relative path
 * (`integration.github.read-issues`).
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { resolve, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const PROFILES_ROOT = join(REPO_ROOT, "specorigin", "profiles");
const SKILLS_ROOT = join(REPO_ROOT, "specorigin", "skills");

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nprinciple binds_to resolvability (ADR-018 D3)\n");

/** Every skill id on disk, in dotted notation. */
function collectSkillIds(dir: string, acc: Set<string>): void {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (!statSync(p).isDirectory()) continue;
    if (existsSync(join(p, "SKILL.md"))) {
      acc.add(relative(SKILLS_ROOT, p).split(/[/\\]/).join("."));
    }
    collectSkillIds(p, acc);
  }
}
const skillIds = new Set<string>();
collectSkillIds(SKILLS_ROOT, skillIds);

/** Every profile.yaml under specorigin/profiles/, fragments included. */
function collectProfileFiles(dir: string, acc: string[]): void {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) collectProfileFiles(p, acc);
    else if (entry === "profile.yaml") acc.push(p);
  }
}
const profileFiles: string[] = [];
collectProfileFiles(PROFILES_ROOT, profileFiles);

/**
 * Extract (principle id, binds_to entries) pairs by line scan.
 *
 * Deliberately not a YAML parse: this must run over *fragments*, which are
 * composed rather than independently schema-valid, and a scan cannot be
 * defeated by a fragment that does not load standalone.
 */
interface Binding {
  file: string;
  principle: string;
  target: string;
}
const bindings: Binding[] = [];

for (const file of profileFiles) {
  const lines = readFileSync(file, "utf-8").split("\n");
  let current = "(unknown)";
  for (const line of lines) {
    const idM = /^\s*-?\s*id:\s*["']?([A-Za-z0-9_-]+)["']?\s*$/.exec(line);
    if (idM) {
      current = idM[1];
      continue;
    }
    const btM = /^\s*binds_to:\s*\[(.*)\]\s*(?:#.*)?$/.exec(line);
    if (!btM) continue;
    for (const raw of btM[1].split(",")) {
      const target = raw.trim().replace(/^["']|["']$/g, "");
      if (target) bindings.push({ file: relative(REPO_ROOT, file), principle: current, target });
    }
  }
}

if (bindings.length === 0) {
  fail("no binds_to entries found — the scan is broken, not the data");
}

const unresolved = bindings.filter(b => !skillIds.has(b.target));
for (const b of unresolved) {
  fail(
    `${b.principle} binds to '${b.target}', which is not a skill\n` +
      `      ${b.file}\n` +
      `      Either the skill is unauthored (re-point to the skill that covers it,` +
      ` or drop the binding) or the entry is a typo. An unresolvable binding is` +
      ` silent omission: the principle never reaches a skill.`,
  );
}

if (unresolved.length === 0) {
  const files = new Set(bindings.map(b => b.file)).size;
  ok(`${bindings.length} binding(s) across ${files} profile file(s), all resolve`);
}

// A principle whose every binding was dropped is orphaned — it applies to
// nothing and is not global either (empty binds_to means global per D3, but a
// principle that *had* bindings and lost them all is a different case).
const byPrinciple = new Map<string, Binding[]>();
for (const b of bindings) {
  const key = `${b.file}::${b.principle}`;
  byPrinciple.set(key, [...(byPrinciple.get(key) ?? []), b]);
}
let orphaned = 0;
for (const [key, bs] of byPrinciple) {
  if (bs.every(b => !skillIds.has(b.target))) {
    orphaned++;
    fail(`${key} has no resolving binding at all — it applies to nothing`);
  }
}
if (orphaned === 0 && unresolved.length === 0) {
  ok(`no principle left without a resolving binding`);
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) process.exit(1);
