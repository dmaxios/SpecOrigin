#!/usr/bin/env node
/**
 * Per-artifact security-gate runner.
 *
 * Reads specorigin/configs/sec/artifact-gates.yaml, picks the gates whose
 * `applies_to` patterns match the given artifact path, and applies each
 * gate's check. Returns:
 *
 *   - exit 0 — all applicable block-severity gates pass (warn failures are
 *     reported to stdout but do not fail the run).
 *   - exit 1 — one or more block-severity gates failed.
 *
 * Per the 2026-05-13 security assessment §3.6 + §5: this moves the
 * per-artifact security rules (declared in orchestrator §Inline gates)
 * from prompt-procedural to rule-table-driven runtime invariants. A gate
 * mis-stated in YAML fails CI via tests/artifact-gates.test.ts; a gate
 * configured but not firing on a defective artifact fails this runner.
 *
 * Usage:
 *   npx tsx specorigin/scripts/per-artifact-security-gate.ts \
 *       <artifact-path> [--rules <rules.yaml>] [--gates SG-X,SG-Y]
 *
 *   --rules <path>   override the rule-table location (default:
 *                    specorigin/configs/sec/artifact-gates.yaml). Lets a
 *                    test point at a synthetic rule table without mutating
 *                    the real one.
 *   --gates <ids>    apply only the named gates (comma-separated). When
 *                    absent, every gate whose applies_to pattern matches
 *                    fires.
 *
 * The runner reads the artifact and runs each applicable gate's check:
 *   - jsonpath-required:  every jsonpath in spec.jsonpaths resolves to a
 *                         non-null/non-empty value in the artifact JSON.
 *   - jsonpath-forbidden: every jsonpath in spec.jsonpaths is absent/null.
 *   - text-required:      every substring in spec.substrings appears in
 *                         the artifact's text content.
 *   - text-forbidden:     no substring in spec.substrings appears in the
 *                         artifact's text content.
 *
 * JSONPath here is intentionally tiny — dotted paths with optional `[*]`
 * array iteration and `[?(@.field==value)]` filter syntax. Implemented
 * inline (no jsonpath library dependency) because the rule set is small
 * and the semantics are auditable.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { minimatch } from "minimatch";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const DEFAULT_RULES_PATH = join(REPO_ROOT, "specorigin", "configs", "sec", "artifact-gates.yaml");

interface GateSpec {
  jsonpaths?: string[];
  substrings?: string[];
}
interface Gate {
  gate_id: string;
  description: string;
  severity: "block" | "warn";
  applies_to: string[];
  check_type: "jsonpath-required" | "jsonpath-forbidden" | "text-required" | "text-forbidden";
  spec: GateSpec;
  rationale: string;
}
interface GatesConfig {
  version: string;
  gates: Gate[];
}

interface Args {
  artifactPath: string;
  rulesPath: string;
  selectedGates: string[] | null;
  /** Fail an artifact no class-specific gate covers. Opt-in: today most artifact classes
   * have no rule, so defaulting this on would fail nearly every run. The report is
   * unconditional — enforcement waits until the coverage it reveals is authored. */
  requireCoverage: boolean;
}

function parseArgs(argv: string[]): Args {
  let artifactPath: string | null = null;
  let rulesPath = DEFAULT_RULES_PATH;
  let selectedGates: string[] | null = null;
  let requireCoverage = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--rules" && i + 1 < argv.length) {
      rulesPath = resolve(argv[i + 1]);
      i++;
    } else if (argv[i] === "--gates" && i + 1 < argv.length) {
      selectedGates = argv[i + 1].split(",").map(s => s.trim()).filter(Boolean);
      i++;
    } else if (argv[i] === "--require-coverage") {
      requireCoverage = true;
    } else if (argv[i] === "--help" || argv[i] === "-h") {
      process.stdout.write(
        "usage: per-artifact-security-gate.ts <artifact-path> [--rules <path>] [--gates <ids>] " +
          "[--require-coverage]\n",
      );
      process.exit(0);
    } else if (!artifactPath) {
      artifactPath = argv[i];
    }
  }
  if (!artifactPath) throw new Error("artifact-path is required");
  return { artifactPath, rulesPath, selectedGates, requireCoverage };
}

function pathMatchesGlob(path: string, pattern: string): boolean {
  // We use minimatch for glob matching to handle ** + * correctly.
  return minimatch(path, pattern, { dot: true });
}

/**
 * Minimal JSONPath resolver for our rule table.
 * Supported:
 *   - dotted paths: a.b.c
 *   - array iteration: a[*].b   (returns array of resolved values)
 *   - filter on direct child: a[?(@.field==value)]  (returns matching items)
 * Returns an array of resolved values (possibly empty).
 */
function resolveJsonpath(root: unknown, path: string): unknown[] {
  const segments = parseSegments(path);
  let current: unknown[] = [root];
  for (const seg of segments) {
    const next: unknown[] = [];
    for (const v of current) {
      if (seg.kind === "field" && seg.name !== undefined) {
        if (v !== null && typeof v === "object" && !Array.isArray(v)) {
          const val = (v as Record<string, unknown>)[seg.name];
          if (val !== undefined) next.push(val);
        }
      } else if (seg.kind === "wildcard") {
        if (Array.isArray(v)) {
          for (const item of v) next.push(item);
        }
      } else if (seg.kind === "filter") {
        if (Array.isArray(v) && seg.field !== undefined && seg.value !== undefined) {
          for (const item of v) {
            if (item !== null && typeof item === "object" && !Array.isArray(item)) {
              const fieldVal = (item as Record<string, unknown>)[seg.field];
              if (matchesFilterValue(fieldVal, seg.value)) next.push(item);
            }
          }
        }
      }
    }
    current = next;
  }
  return current;
}

interface PathSegment {
  kind: "field" | "wildcard" | "filter";
  name?: string;
  field?: string;
  value?: string;
}

function parseSegments(path: string): PathSegment[] {
  const segments: PathSegment[] = [];
  let i = 0;
  while (i < path.length) {
    if (path[i] === ".") { i++; continue; }
    if (path[i] === "[") {
      const close = path.indexOf("]", i);
      if (close === -1) throw new Error(`unterminated bracket in path: ${path}`);
      const inner = path.slice(i + 1, close).trim();
      if (inner === "*") {
        segments.push({ kind: "wildcard" });
      } else if (inner.startsWith("?(@.")) {
        // ?(@.field==value)
        const m = inner.match(/^\?\(@\.([a-zA-Z_][\w]*)==(.+)\)$/);
        if (!m) throw new Error(`unsupported filter syntax: ${inner}`);
        const value = m[2].replace(/^'(.*)'$/, "$1").replace(/^"(.*)"$/, "$1");
        segments.push({ kind: "filter", field: m[1], value });
      } else {
        throw new Error(`unsupported bracket syntax: [${inner}]`);
      }
      i = close + 1;
      continue;
    }
    // Field name: consume to next . or [
    let end = i;
    while (end < path.length && path[end] !== "." && path[end] !== "[") end++;
    const name = path.slice(i, end);
    if (name.length > 0) segments.push({ kind: "field", name });
    i = end;
  }
  return segments;
}

function matchesFilterValue(fieldVal: unknown, declaredValue: string): boolean {
  if (declaredValue === "true") return fieldVal === true;
  if (declaredValue === "false") return fieldVal === false;
  if (declaredValue === "null") return fieldVal === null;
  if (/^-?\d+(\.\d+)?$/.test(declaredValue)) return fieldVal === Number(declaredValue);
  return fieldVal === declaredValue;
}

interface GateResult {
  gate_id: string;
  severity: "block" | "warn";
  pass: boolean;
  message?: string;
}

function applyGate(gate: Gate, artifactPath: string, content: string): GateResult {
  const json = (() => {
    try { return JSON.parse(content); } catch { return null; }
  })();

  switch (gate.check_type) {
    case "jsonpath-required": {
      if (json === null) {
        return {
          gate_id: gate.gate_id, severity: gate.severity, pass: false,
          message: `${gate.gate_id}: artifact is not JSON; cannot apply jsonpath-required check`,
        };
      }
      for (const path of gate.spec.jsonpaths ?? []) {
        const resolved = resolveJsonpath(json, path);
        const nonEmpty = resolved.filter(v => v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0));
        if (nonEmpty.length === 0) {
          return {
            gate_id: gate.gate_id, severity: gate.severity, pass: false,
            message: `${gate.gate_id} (${gate.severity}): required jsonpath '${path}' resolves to empty/missing in ${artifactPath}. Rationale: ${gate.rationale.trim()}`,
          };
        }
      }
      return { gate_id: gate.gate_id, severity: gate.severity, pass: true };
    }
    case "jsonpath-forbidden": {
      if (json === null) {
        return { gate_id: gate.gate_id, severity: gate.severity, pass: true };
      }
      for (const path of gate.spec.jsonpaths ?? []) {
        const resolved = resolveJsonpath(json, path);
        const present = resolved.filter(v => v !== null && v !== undefined);
        if (present.length > 0) {
          return {
            gate_id: gate.gate_id, severity: gate.severity, pass: false,
            message: `${gate.gate_id} (${gate.severity}): forbidden jsonpath '${path}' is present in ${artifactPath}. Rationale: ${gate.rationale.trim()}`,
          };
        }
      }
      return { gate_id: gate.gate_id, severity: gate.severity, pass: true };
    }
    case "text-required": {
      for (const sub of gate.spec.substrings ?? []) {
        if (!content.includes(sub)) {
          return {
            gate_id: gate.gate_id, severity: gate.severity, pass: false,
            message: `${gate.gate_id} (${gate.severity}): required substring '${sub}' not found in ${artifactPath}. Rationale: ${gate.rationale.trim()}`,
          };
        }
      }
      return { gate_id: gate.gate_id, severity: gate.severity, pass: true };
    }
    case "text-forbidden": {
      for (const sub of gate.spec.substrings ?? []) {
        if (content.includes(sub)) {
          return {
            gate_id: gate.gate_id, severity: gate.severity, pass: false,
            message: `${gate.gate_id} (${gate.severity}): forbidden substring '${sub}' present in ${artifactPath}. Rationale: ${gate.rationale.trim()}`,
          };
        }
      }
      return { gate_id: gate.gate_id, severity: gate.severity, pass: true };
    }
  }
}

function main(): number {
  let args: Args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    return 2;
  }

  if (!existsSync(args.rulesPath)) {
    process.stderr.write(`ERROR: rules file not found: ${args.rulesPath}\n`);
    return 2;
  }
  const rules = yaml.load(readFileSync(args.rulesPath, "utf-8")) as GatesConfig;

  if (!existsSync(args.artifactPath)) {
    process.stderr.write(`ERROR: artifact not found: ${args.artifactPath}\n`);
    return 2;
  }
  const content = readFileSync(args.artifactPath, "utf-8");
  const artifactRel = relative(REPO_ROOT, args.artifactPath);

  let applicable = rules.gates.filter(g =>
    g.applies_to.some(p => pathMatchesGlob(artifactRel, p) || pathMatchesGlob(args.artifactPath, p)),
  );
  if (args.selectedGates) {
    const set = new Set(args.selectedGates);
    applicable = applicable.filter(g => set.has(g.gate_id));
  }

  // A gate whose applies_to is a catch-all (**/…) covers every artifact in the repo and
  // therefore says nothing about THIS artifact's class. Counting it as coverage is how
  // "1 gate(s) applied, 1 pass" came to read as "security-gated" when the only thing
  // checked was that a threat model contained no passwords.
  // A catch-all matches every artifact regardless of class. Every pattern now carries a
  // `**/` prefix (artifact paths are repo-relative, patterns are run-relative), so the
  // prefix itself no longer distinguishes anything: what matters is whether the REMAINDER
  // names a path — `**/*.json` is a catch-all, `**/arch/agent-topology/topology.json` is
  // not.
  const isCatchAll = (pattern: string): boolean => {
    const tail = pattern.replace(/^\*\*\//, "");
    return !tail.includes("/") && tail.startsWith("*");
  };
  const isUniversal = (g: Gate): boolean => g.applies_to.every(isCatchAll);
  const specific = applicable.filter(g => !isUniversal(g));
  const covered = specific.length > 0;

  if (applicable.length === 0) {
    process.stdout.write(
      `per-artifact-security-gate: ${artifactRel} — NOT COVERED (no gate matches this artifact class)\n`,
    );
    return args.requireCoverage ? 1 : 0;
  }

  const results = applicable.map(g => applyGate(g, args.artifactPath, content));
  let blockFails = 0;
  let warnFails = 0;
  for (const r of results) {
    if (r.pass) {
      process.stdout.write(`  ✓ ${r.gate_id} (${r.severity})\n`);
    } else if (r.severity === "block") {
      process.stdout.write(`  ✗ ${r.message}\n`);
      blockFails++;
    } else {
      process.stdout.write(`  ⚠ ${r.message}\n`);
      warnFails++;
    }
  }
  const coverageNote = covered
    ? `${specific.length} class-specific`
    : "NOT COVERED — only catch-all gates matched; nothing checked this artifact's class";
  process.stdout.write(
    `\nper-artifact-security-gate: ${applicable.length} gate(s) applied (${coverageNote}) — ` +
      `${results.filter(r => r.pass).length} pass, ${blockFails} block, ${warnFails} warn\n`,
  );
  if (blockFails > 0) return 1;
  return !covered && args.requireCoverage ? 1 : 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("per-artifact-security-gate.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}

export { applyGate, resolveJsonpath, parseSegments };
export type { Gate, GatesConfig, GateResult };
