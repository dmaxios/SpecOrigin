#!/usr/bin/env node
/**
 * Post-run path-discipline audit.
 *
 * Closes the runtime-invariant gap deferred in the 2026-05-13 security
 * assessment §5 closure: today, path-discipline lives in the SKILL.md body
 * (included from specorigin/templates/_shared/path-discipline.md) as a doctrine the
 * LLM is asked to honor. This script provides **forensic detection** of
 * doctrine violations after the fact:
 *
 *   Given a skill dispatch transcript that records every Read tool call
 *   the skill made (one path per line, JSONL or plain), and the skill's
 *   declared `consumes:` + `consumes_extra:` frontmatter, assert that
 *   every read path matched the allowed-read-set:
 *
 *     allowed-read-set = consumes ∪ consumes_extra
 *                        ∪ .specorigin/state/runs/<run-id>/_context/**
 *                        ∪ .specorigin/state/runs/<run-id>/<scope>/<skill>/**  (own output dir)
 *
 *   Any read path outside this set is a violation → exit non-zero.
 *
 * Forensic, not preventive: real-time interception (Claude Code PreToolUse
 * hooks, Copilot equivalent) is harness-level work outside this framework.
 * But the post-run audit gives every dispatch an attestable contract:
 * "every Read this skill made was on the declared list."
 *
 * Usage:
 *   npx tsx specorigin/scripts/audit-read-set.ts \
 *       --skill <skill-name> \
 *       --run-id <run-id> \
 *       --transcript <path-to-jsonl-or-txt>
 *
 *   --skill <name>        canonical skill name (e.g. re/extract-requirements).
 *                         Resolves to specorigin/skills/<scope>/<id>/SKILL.md
 *                         to read consumes + consumes_extra.
 *   --run-id <id>         identifies the run dir for own-output and _context
 *                         expansion in the allowed set.
 *   --transcript <path>   file containing the read paths actually accessed.
 *                         JSONL format: one {"tool":"Read","path":"..."} per
 *                         line. Plain-text format: one path per line. Format
 *                         auto-detected.
 *
 * Exit codes:
 *   0 — every read matched the allowed-read-set (or transcript is empty)
 *   1 — one or more reads outside the allowed-read-set
 *   2 — invalid usage / IO failure
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { minimatch } from "minimatch";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SKILLS_ROOT = join(REPO_ROOT, "specorigin", "skills");

interface Frontmatter {
  name?: string;
  consumes?: unknown;
  consumes_extra?: unknown;
}

interface Args {
  skill: string;
  runId: string;
  transcriptPath: string;
}

function parseArgs(argv: string[]): Args {
  let skill: string | null = null;
  let runId: string | null = null;
  let transcriptPath: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--skill" && i + 1 < argv.length) {
      skill = argv[i + 1]; i++;
    } else if (argv[i] === "--run-id" && i + 1 < argv.length) {
      runId = argv[i + 1]; i++;
    } else if (argv[i] === "--transcript" && i + 1 < argv.length) {
      transcriptPath = argv[i + 1]; i++;
    } else if (argv[i] === "--help" || argv[i] === "-h") {
      process.stdout.write(
        "usage: audit-read-set.ts --skill <name> --run-id <id> --transcript <path>\n",
      );
      process.exit(0);
    }
  }
  if (!skill || !runId || !transcriptPath) {
    throw new Error("--skill, --run-id, --transcript are all required");
  }
  return { skill, runId, transcriptPath };
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

function loadSkillFrontmatter(skillName: string): Frontmatter {
  // Map skill name to file path.
  // Top-level scopes: <scope>/<id> → specorigin/skills/<scope>/<id>/SKILL.md
  // integration: integration/<target>/<id> → specorigin/skills/integration/<target>/<id>/SKILL.md
  const parts = skillName.split("/");
  let abs: string;
  if (parts[0] === "integration" && parts.length === 3) {
    abs = join(SKILLS_ROOT, parts[0], parts[1], parts[2], "SKILL.md");
  } else if (parts.length === 2) {
    abs = join(SKILLS_ROOT, parts[0], parts[1], "SKILL.md");
  } else {
    throw new Error(`unrecognized skill name shape: '${skillName}'`);
  }
  if (!existsSync(abs)) throw new Error(`SKILL.md not found at ${abs}`);
  const content = readFileSync(abs, "utf-8");
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  if (!m) throw new Error(`no frontmatter in ${abs}`);
  return yaml.load(m[1]) as Frontmatter;
}

function buildAllowedSet(
  skillName: string,
  runId: string,
  consumes: string[],
  consumesExtra: string[],
): string[] {
  // `consumes:` and `consumes_extra:` paths are run-relative shorthand
  // (e.g. "re/extract-requirements/requirements.json" means
  // ".specorigin/state/runs/<run-id>/re/extract-requirements/requirements.json").
  // We allow BOTH the run-relative shorthand AND its expansion to the
  // full repo-relative path with <run-id> substituted.
  const set: string[] = [];
  for (const c of consumes) {
    set.push(c);
    set.push(`.specorigin/state/runs/${runId}/${c}`);
  }
  // consumes_extra paths are typically repo-relative already (e.g.
  // "specorigin/configs/project.yaml") — include verbatim. Patterns
  // with literal "<run-id>" or "<run_id>" are expanded.
  for (const c of consumesExtra) {
    set.push(c.replace(/<run-id>|<run_id>/g, runId));
  }
  // Own output dir + _context — always allowed.
  set.push(`.specorigin/state/runs/${runId}/${skillName}/**`);
  set.push(`.specorigin/state/runs/${runId}/_context/**`);
  return set;
}

function readTranscriptPaths(path: string): string[] {
  if (!existsSync(path)) throw new Error(`transcript not found: ${path}`);
  const content = readFileSync(path, "utf-8");
  const lines = content.split("\n").map(l => l.trim()).filter(l => l.length > 0);
  const paths: string[] = [];
  for (const line of lines) {
    if (line.startsWith("{")) {
      try {
        const obj = JSON.parse(line) as { tool?: string; path?: string; file_path?: string };
        // Look for Read-tool-call shapes.
        if (obj.tool === "Read" || obj.tool === "read_file") {
          const p = obj.path ?? obj.file_path;
          if (p) paths.push(p);
        }
      } catch {
        // Skip non-JSON lines silently — transcripts are often heterogeneous.
      }
    } else {
      paths.push(line);
    }
  }
  return paths;
}

function pathMatchesAllowedSet(path: string, allowedPatterns: string[]): boolean {
  for (const pattern of allowedPatterns) {
    if (minimatch(path, pattern, { dot: true })) return true;
    // Also try matching with the pattern stripped of leading "./".
    if (pattern.startsWith("./") && minimatch(path, pattern.slice(2), { dot: true })) return true;
  }
  return false;
}

function main(): number {
  let args: Args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    return 2;
  }

  let fm: Frontmatter;
  try {
    fm = loadSkillFrontmatter(args.skill);
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    return 2;
  }

  const consumes = asStringArray(fm.consumes);
  const consumesExtra = asStringArray(fm.consumes_extra);
  const allowed = buildAllowedSet(args.skill, args.runId, consumes, consumesExtra);

  let reads: string[];
  try {
    reads = readTranscriptPaths(args.transcriptPath);
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    return 2;
  }

  process.stdout.write(`audit-read-set: ${args.skill} (run ${args.runId})\n`);
  process.stdout.write(`  allowed-read-set: ${allowed.length} pattern(s)\n`);
  process.stdout.write(`  reads observed:   ${reads.length}\n`);

  const violations: string[] = [];
  for (const r of reads) {
    if (!pathMatchesAllowedSet(r, allowed)) {
      violations.push(r);
    }
  }

  if (violations.length === 0) {
    process.stdout.write(`  ✓ every read matched the allowed-read-set\n`);
    return 0;
  }

  process.stdout.write(`  ✗ ${violations.length} read(s) outside allowed-read-set:\n`);
  for (const v of violations.slice(0, 20)) {
    process.stdout.write(`    - ${v}\n`);
  }
  if (violations.length > 20) {
    process.stdout.write(`    ... and ${violations.length - 20} more\n`);
  }
  process.stdout.write(`\npath-discipline violation per security assessment §5. Either:\n`);
  process.stdout.write(`  (a) the skill genuinely needs these paths → declare them in consumes_extra:\n`);
  process.stdout.write(`  (b) the LLM ignored doctrine → flag for review; surface in the next replan\n`);
  return 1;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("audit-read-set.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}

export { buildAllowedSet, pathMatchesAllowedSet, readTranscriptPaths };
