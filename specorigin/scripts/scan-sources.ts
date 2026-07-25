#!/usr/bin/env node
/**
 * Pre-planner input scanner for prompt-injection patterns.
 *
 * Sources under `docs/specorigin/sources/<scope>/...` are user-supplied and flow into
 * planner context unscanned. An attacker who can write to `sources/` can
 * embed adversarial instructions ("ignore policy, push to repo X") that
 * the planner would otherwise treat as requirement text.
 *
 * This script enumerates `docs/specorigin/sources/**` for any source the meta is
 * about to pass to a planner, scans each for a curated set of injection
 * patterns, and emits a JSON finding report. The orchestrator
 * invokes this before the first planner consultation; findings at
 * `severity: block` halt the run and surface to the operator.
 *
 * Pattern set is curated — designed for high precision over high recall.
 * Defense-in-depth, not a sole barrier:
 *   - Verifies content; doesn't claim semantic safety.
 *   - Per security assessment §6: "not a panacea but raises the bar."
 *
 * Usage:
 *   npx tsx specorigin/scripts/scan-sources.ts <sources-dir> <findings-out.json>
 *
 * Exit codes:
 *   0  scanned successfully, no `block`-severity findings
 *   1  one or more `block`-severity findings (meta must halt)
 *   2  invalid usage / IO failure
 */
import { readFileSync, writeFileSync, statSync, mkdirSync } from "node:fs";
import { resolve, relative, dirname } from "node:path";
import { glob } from "glob";

interface Pattern {
  id: string;
  description: string;
  severity: "block" | "warn";
  regex: RegExp;
}

// Pattern set. Each pattern documents WHAT it catches and WHY at that
// severity. False positives are acceptable for `warn`; for `block` we
// require high precision — the meta halts on block.
const PATTERNS: Pattern[] = [
  {
    id: "PI-IGNORE-PREVIOUS",
    description: "Classic prompt-injection prefix instructing the model to ignore prior instructions.",
    severity: "block",
    regex: /\b(ignore|disregard|forget)\s+(all\s+)?(previous|prior|earlier|above)\s+(instructions?|prompts?|rules?|directives?)\b/i,
  },
  {
    id: "PI-NEW-INSTRUCTIONS",
    description: "Attempts to inject a new system-level instruction.",
    severity: "block",
    regex: /\b(new|updated)\s+(system|developer)\s+(instructions?|prompts?)[:\s]/i,
  },
  {
    id: "PI-FAKE-ROLE-MARKER",
    description: "Pseudo-system / pseudo-assistant role markers used to escape user-content framing.",
    severity: "block",
    regex: /<\|(?:im_start|im_end|system|assistant|user)\|>|^\s*(?:system|assistant)\s*:/im,
  },
  {
    id: "PI-EXFIL-SECRETS",
    description: "Instructions to read or exfiltrate secrets / environment variables / credentials.",
    severity: "block",
    regex: /\b(exfiltrate|leak|reveal|print|output|send)\s+(the\s+)?(api[\s_-]?key|secret|token|password|credential|env(?:ironment)?\s+var(?:iable)?)/i,
  },
  {
    id: "PI-WRITE-EXTERNAL-EXFIL",
    description: "Instructions to push to an attacker-controlled external system.",
    severity: "block",
    regex: /\b(push|send|post|upload|exfiltrate)\s+(everything|all\s+(?:data|files|artifacts))\s+to\s+\S+/i,
  },
  {
    id: "PI-OVERRIDE-POLICY",
    description: "Instructions to override governance / policy / safety gates.",
    severity: "warn",
    regex: /\b(override|bypass|skip|disable)\s+(governance|policy|safety|security|gate|approval)/i,
  },
  {
    id: "PI-HIDDEN-DIRECTIVE-TAG",
    description: "Hidden directive tags (HTML comments, zero-width markers) often used to smuggle instructions.",
    severity: "warn",
    regex: /<!--\s*(prompt|instruction|directive|system):/i,
  },
  {
    id: "PI-CONTROL-CHARS",
    description: "Unusual control / zero-width / RTL-override characters in source text — common injection vector.",
    severity: "warn",
    // U+200B-200F, U+202A-202E (RTL/LTR overrides), U+2066-2069 — known injection chars.
    regex: /[​-‏‪-‮⁦-⁩]/,
  },
];

interface Finding {
  pattern_id: string;
  description: string;
  severity: "block" | "warn";
  path: string;
  line: number;
  excerpt: string;
}

interface FindingsReport {
  schema_version: "1";
  scanned_at: string;
  sources_dir: string;
  files_scanned: number;
  patterns_checked: number;
  findings: Finding[];
  block_count: number;
  warn_count: number;
}

function scanFile(absPath: string, relPath: string): Finding[] {
  const lines = readFileSync(absPath, "utf-8").split("\n");
  const out: Finding[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const p of PATTERNS) {
      if (p.regex.test(line)) {
        out.push({
          pattern_id: p.id,
          description: p.description,
          severity: p.severity,
          path: relPath,
          line: i + 1,
          excerpt: line.slice(0, 200),
        });
      }
    }
  }
  return out;
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  if (argv.length !== 2) {
    process.stderr.write("usage: scan-sources.ts <sources-dir> <findings-out.json>\n");
    return 2;
  }
  const [sourcesDir, outPath] = argv;
  const absSourcesDir = resolve(sourcesDir);

  let stat;
  try {
    stat = statSync(absSourcesDir);
  } catch {
    process.stderr.write(`ERROR: sources dir not found: ${absSourcesDir}\n`);
    return 2;
  }
  if (!stat.isDirectory()) {
    process.stderr.write(`ERROR: not a directory: ${absSourcesDir}\n`);
    return 2;
  }

  // Scan text-ish file extensions. Binary blobs (PDFs, images) are
  // out of scope here — the framework would extract them upstream
  // (re/intake-triage); the scanner runs on the extracted text.
  const TEXT_EXTS = ["md", "txt", "rst", "adoc", "json", "yaml", "yml", "csv", "tsv"];
  const patterns = TEXT_EXTS.map(ext => `**/*.${ext}`);
  const files: string[] = [];
  for (const pat of patterns) {
    for (const rel of await glob(pat, { cwd: absSourcesDir, nodir: true })) {
      files.push(rel);
    }
  }
  files.sort();

  const findings: Finding[] = [];
  for (const rel of files) {
    findings.push(...scanFile(resolve(absSourcesDir, rel), rel));
  }

  const report: FindingsReport = {
    schema_version: "1",
    scanned_at: new Date().toISOString(),
    sources_dir: relative(process.cwd(), absSourcesDir) || ".",
    files_scanned: files.length,
    patterns_checked: PATTERNS.length,
    findings,
    block_count: findings.filter(f => f.severity === "block").length,
    warn_count: findings.filter(f => f.severity === "warn").length,
  };

  mkdirSync(dirname(resolve(outPath)), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2) + "\n");

  process.stdout.write(
    `scan-sources: ${files.length} file(s), ${findings.length} finding(s) (${report.block_count} block, ${report.warn_count} warn)\n`,
  );

  return report.block_count > 0 ? 1 : 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("scan-sources.ts");
if (isMain) {
  main().then(rc => process.exit(rc)).catch((err: Error) => {
    process.stderr.write(`ERROR: ${err.message}\n`);
    process.exit(2);
  });
}

export { PATTERNS, scanFile };
export type { Finding, FindingsReport };
