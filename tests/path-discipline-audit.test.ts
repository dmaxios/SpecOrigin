#!/usr/bin/env node
/**
 * Path-discipline runtime-audit doctrine + behavior pinning.
 *
 * Closes the §5-deferred gap from the 2026-05-13 security assessment by
 * verifying:
 *
 *   1. SkillFrontmatter.schema.yaml declares the optional `consumes_extra:`
 *      field (the declarative complement of the path-discipline doctrine).
 *   2. The orchestrator §Inline gates section cites the runtime audit
 *      script and the allowed-read-set definition.
 *   3. The audit script's allowed-set construction is correct: declared
 *      reads + the skill's own output dir + _context are allowed; anything
 *      else is a violation.
 *   4. End-to-end: a synthetic transcript with an off-list read is rejected;
 *      a transcript whose reads are all on the list passes.
 *
 * Per security assessment §5: forensic detection raises path-discipline
 * from prompt-only doctrine to a verifiable contract.
 */
import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SCRIPT = join(REPO_ROOT, "specorigin", "scripts", "audit-read-set.ts");
const SKILL_SCHEMA = join(REPO_ROOT, "specorigin", "schemas", "SkillFrontmatter.schema.yaml");
const META = join(REPO_ROOT, "specorigin", "orchestrator", "orchestrator.md");

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\npath-discipline runtime-audit doctrine\n");

// ----------------------------------------------------------------------
// 1. SkillFrontmatter schema declares consumes_extra.
// ----------------------------------------------------------------------

interface SchemaDoc {
  properties?: {
    consumes_extra?: {
      type?: string;
      uniqueItems?: boolean;
      items?: { type?: string };
    };
  };
}

const schema = yaml.load(readFileSync(SKILL_SCHEMA, "utf-8")) as SchemaDoc;
const ce = schema.properties?.consumes_extra;
if (!ce || ce.type !== "array" || ce.items?.type !== "string" || ce.uniqueItems !== true) {
  fail("SkillFrontmatter.schema.yaml does not declare consumes_extra: array<string> with uniqueItems");
} else {
  ok("schema declares consumes_extra: array<string> with uniqueItems");
}

// ----------------------------------------------------------------------
// 2. Orchestrator cites the runtime audit + allowed-read-set.
// ----------------------------------------------------------------------

const meta = readFileSync(META, "utf-8");
for (const token of [
  "Path-discipline runtime audit",
  "audit-read-set.ts",
  "allowed-read-set",
  "consumes_extra",
]) {
  if (meta.includes(token)) {
    ok(`orchestrator.md cites '${token}'`);
  } else {
    fail(`orchestrator.md does not cite '${token}'`);
  }
}

// ----------------------------------------------------------------------
// 3 + 4. End-to-end: run the script against synthetic transcripts.
//
// We pick a real skill that has produces: declared (so frontmatter is
// well-formed) and synthesize transcripts. integration/jira/read-tickets
// has consumes:[] (read skill) → the allowed-read-set is tightest:
// only _context + own-output dir. That makes it a stringent test.
// ----------------------------------------------------------------------

const tmp = mkdtempSync(join(tmpdir(), "path-disc-audit-"));
try {
  const skill = "integration/jira/read-tickets";
  const runId = "20260513-doctrine-pin";

  // Clean transcript: only reads from _context.
  const cleanTranscript = join(tmp, "clean.jsonl");
  writeFileSync(cleanTranscript, [
    JSON.stringify({ tool: "Read", path: `.specorigin/state/runs/${runId}/_context/tech-profile-effective.json` }),
    JSON.stringify({ tool: "Read", path: `.specorigin/state/runs/${runId}/${skill}/manifest.json` }),
  ].join("\n") + "\n");

  let exitClean = 0;
  try {
    execSync(
      `npx tsx ${SCRIPT} --skill ${skill} --run-id ${runId} --transcript ${cleanTranscript}`,
      { cwd: REPO_ROOT, stdio: "pipe" },
    );
  } catch (err) {
    exitClean = (err as { status?: number }).status ?? 1;
  }
  if (exitClean === 0) ok("clean transcript (_context + own-output reads) passes audit");
  else fail(`clean transcript failed audit (exit ${exitClean})`);

  // Tainted transcript: read off the allowed set.
  const tainted = join(tmp, "tainted.jsonl");
  writeFileSync(tainted, [
    JSON.stringify({ tool: "Read", path: `.specorigin/state/runs/${runId}/_context/tech-profile-effective.json` }),
    JSON.stringify({ tool: "Read", path: "/etc/passwd" }),
    JSON.stringify({ tool: "Read", path: `docs/specorigin/re/some-other-project/requirements.json` }),
  ].join("\n") + "\n");

  let exitTainted = 0;
  let taintedOutput = "";
  try {
    taintedOutput = execSync(
      `npx tsx ${SCRIPT} --skill ${skill} --run-id ${runId} --transcript ${tainted}`,
      { cwd: REPO_ROOT, encoding: "utf-8" },
    );
  } catch (err) {
    exitTainted = (err as { status?: number; stdout?: string }).status ?? 1;
    taintedOutput = (err as { stdout?: string }).stdout?.toString() ?? "";
  }
  if (exitTainted === 1) ok("tainted transcript (off-list read) → exit 1");
  else fail(`tainted transcript: expected exit 1, got ${exitTainted}`);
  if (taintedOutput.includes("/etc/passwd")) ok("tainted output names the /etc/passwd off-list read");
  else fail(`tainted output does not surface the /etc/passwd read:\n${taintedOutput.slice(0, 400)}`);
  if (taintedOutput.includes("docs/specorigin/re/some-other-project")) {
    ok("tainted output names the off-list docs/specorigin/re/some-other-project read");
  } else {
    fail("tainted output does not surface the cross-project artifact read");
  }

  // Test that consumes_extra paths are honored.
  // We can't add consumes_extra to a real skill without editing the corpus,
  // so we synthesize a tiny fixture skill in tmp + point the script at it
  // via... actually the script always reads from REPO_ROOT/specorigin/skills.
  // To test consumes_extra without adding it to a real skill, the simplest
  // verification is the schema declaration assertion above + the end-to-end
  // tests on consumes:[]. Future migrations exercising consumes_extra will
  // bring real corpus coverage.
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
