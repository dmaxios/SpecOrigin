#!/usr/bin/env node
/**
 * Shared-block integrity test.
 *
 * The framework factors recurring SKILL.md prose into specorigin/templates/_shared/*.md
 * blocks expanded at build time by specorigin/scripts/build.ts via
 * `<!-- include: _shared/<name>.md -->` directives. From a security view this
 * is the single-source-of-truth for cross-skill policy (e.g. "no writes
 * outside .specorigin/state/runs/<run-id>/"). The threats this test pins:
 *
 *   1. A typo'd include directive (wrong prefix, missing space) that silently
 *      doesn't expand — leaving the skill without the policy it claims.
 *   2. An include referencing a non-existent file (the build catches this at
 *      build time, but a stale CI cache or local dev workflow can mask it).
 *   3. Drift in the canonical block content (the bootstrap.lock.json already
 *      hashes these; this test additionally asserts the include dependency
 *      graph is consistent with the file set).
 *
 * Per security assessment §5 (treat pattern reuse as a security item).
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SKILLS_DIR = join(REPO_ROOT, "specorigin", "skills");
const SHARED_DIR = join(REPO_ROOT, "specorigin", "templates", "_shared");

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\nshared-block integrity\n");

// ----------------------------------------------------------------------
// 1. specorigin/templates/_shared/ exists and contains at least one .md block.
// ----------------------------------------------------------------------

if (!existsSync(SHARED_DIR)) {
  fail("specorigin/templates/_shared/ directory missing — include-expansion infrastructure broken");
  process.exit(1);
}

const sharedFiles = await glob("*.md", { cwd: SHARED_DIR });
if (sharedFiles.length === 0) {
  fail("specorigin/templates/_shared/ contains no .md blocks");
} else {
  ok(`specorigin/templates/_shared/ contains ${sharedFiles.length} block(s): ${sharedFiles.sort().join(", ")}`);
}

// ----------------------------------------------------------------------
// 2. Every include directive resolves. Scan all SKILL.md files. Use the
//    EXACT same regex the build script uses so detection is byte-equivalent.
// ----------------------------------------------------------------------

const CANONICAL_INCLUDE_RE = /<!-- include: (_shared\/[a-z0-9_-]+\.md) -->/g;

// Also catch *malformed* directives — extra space, wrong path prefix, etc.
const FUZZY_INCLUDE_RE = /<!--\s*include\s*:.*-->/gi;

interface IncludeSite {
  skill: string;
  ref: string;
  isCanonical: boolean;
  raw: string;
}

const skillPaths = [
  ...(await glob("*/*/SKILL.md", { cwd: SKILLS_DIR })),
  ...(await glob("*/*/*/SKILL.md", { cwd: SKILLS_DIR })),
].sort();

const sites: IncludeSite[] = [];
const referencedFiles = new Set<string>();

for (const rel of skillPaths) {
  const content = readFileSync(join(SKILLS_DIR, rel), "utf-8");
  // Canonical matches.
  let m: RegExpExecArray | null;
  CANONICAL_INCLUDE_RE.lastIndex = 0;
  while ((m = CANONICAL_INCLUDE_RE.exec(content)) !== null) {
    sites.push({ skill: rel, ref: m[1], isCanonical: true, raw: m[0] });
    referencedFiles.add(m[1].replace(/^_shared\//, ""));
  }
  // Fuzzy matches (any include-shaped HTML comment). Subtract canonical to
  // find malformed ones.
  FUZZY_INCLUDE_RE.lastIndex = 0;
  while ((m = FUZZY_INCLUDE_RE.exec(content)) !== null) {
    if (!CANONICAL_INCLUDE_RE.test(m[0])) {
      sites.push({ skill: rel, ref: m[0], isCanonical: false, raw: m[0] });
    }
    CANONICAL_INCLUDE_RE.lastIndex = 0;
  }
}

const canonical = sites.filter(s => s.isCanonical);
const malformed = sites.filter(s => !s.isCanonical);

if (canonical.length === 0) {
  fail("no canonical include directives found across SKILL.md files — infrastructure unused");
} else {
  ok(`${canonical.length} canonical include directive(s) across ${new Set(canonical.map(s => s.skill)).size} skill(s)`);
}

// ----------------------------------------------------------------------
// Universal coverage check for the path-discipline doctrine.
// Per security assessment §5: every skill must carry the path-discipline
// include. The 48-skill backfill closes the original coverage gap; this
// check makes universal coverage a CI invariant — a new skill authored
// without the include fails CI, forcing the author to either add the
// directive or explicitly justify the exemption.
// ----------------------------------------------------------------------

const PATH_DISCIPLINE_INCLUDE = "<!-- include: _shared/path-discipline.md -->";
const skillsWithPathDiscipline = new Set(
  skillPaths.filter(rel =>
    readFileSync(join(SKILLS_DIR, rel), "utf-8").includes(PATH_DISCIPLINE_INCLUDE),
  ),
);
const missingPathDiscipline = skillPaths.filter(rel => !skillsWithPathDiscipline.has(rel));

if (missingPathDiscipline.length === 0) {
  ok(`every skill (${skillPaths.length}/${skillPaths.length}) carries the path-discipline include — universal coverage achieved`);
} else {
  fail(`${missingPathDiscipline.length} of ${skillPaths.length} skill(s) lack the path-discipline include:`);
  for (const rel of missingPathDiscipline.slice(0, 10)) {
    const name = rel.replace(/\/SKILL\.md$/, "");
    fail(`  - ${name}`);
  }
  if (missingPathDiscipline.length > 10) {
    fail(`  ... and ${missingPathDiscipline.length - 10} more`);
  }
}

if (malformed.length === 0) {
  ok("no malformed include directives (typos that would silently skip expansion)");
} else {
  for (const m2 of malformed.slice(0, 5)) {
    fail(`malformed include in ${m2.skill}: ${m2.raw}`);
  }
  if (malformed.length > 5) {
    fail(`... and ${malformed.length - 5} more malformed directives`);
  }
}

// Every referenced file must exist.
const missing: string[] = [];
for (const ref of referencedFiles) {
  if (!existsSync(join(SHARED_DIR, ref))) {
    missing.push(ref);
  }
}
if (missing.length === 0) {
  ok(`every referenced shared block resolves (${referencedFiles.size} unique reference(s))`);
} else {
  for (const ref of missing) fail(`include references non-existent block: _shared/${ref}`);
}

// ----------------------------------------------------------------------
// 3. The bootstrap-check lock must cover every shared block file (so
//    tampering is caught at CI time). We re-check this here independently
//    of bootstrap-check.test.ts since the integrity guarantee depends on
//    BOTH being in place.
// ----------------------------------------------------------------------

const LOCK_PATH = join(REPO_ROOT, "specorigin", "bootstrap.lock.json");
if (existsSync(LOCK_PATH)) {
  interface LockEntry { path: string; scope: string }
  const lock = JSON.parse(readFileSync(LOCK_PATH, "utf-8")) as { entries: LockEntry[] };
  const lockedSharedPaths = new Set(
    lock.entries.filter(e => e.scope === "shared_block").map(e => e.path),
  );
  let allLocked = true;
  for (const rel of sharedFiles) {
    const expected = join("specorigin", "templates", "_shared", rel);
    if (!lockedSharedPaths.has(expected)) {
      fail(`shared block specorigin/templates/_shared/${rel} is not hashed in bootstrap.lock.json — tamper detection gap`);
      allLocked = false;
    }
  }
  if (allLocked && sharedFiles.length > 0) {
    ok(`every shared block is hashed in bootstrap.lock.json (${sharedFiles.length} block(s) covered)`);
  }
} else {
  fail("bootstrap.lock.json missing — run npm run bootstrap-check:compute");
}

// ----------------------------------------------------------------------
// 4. Smoke: at least one well-known recurring block is factored. The
//    framework's v1 surface should have ≥1 such block; finding zero
//    would indicate regression of the factoring effort.
// ----------------------------------------------------------------------

const REQUIRED_BLOCKS = ["path-discipline.md"];
for (const rb of REQUIRED_BLOCKS) {
  if (existsSync(join(SHARED_DIR, rb))) {
    ok(`required shared block present: _shared/${rb}`);
  } else {
    fail(`required shared block missing: _shared/${rb}`);
  }
}

void dirname; // suppress unused-import warning

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
