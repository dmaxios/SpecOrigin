#!/usr/bin/env node
/**
 * Validate the `consumes:` DAG across all SKILL.md files.
 *
 * Checks performed:
 *   1. Every entry in a skill's `consumes:` list resolves to an existing
 *      producer skill (path prefix `<scope>/<skill-id>/...` must match a
 *      SKILL.md whose frontmatter `name:` field is `<scope>/<skill-id>`).
 *   2. The producer-consumer graph has no cycles.
 *
 * Out of scope (today):
 *   - Verifying the file portion of a consumes path exists at runtime (would
 *     require executing producers).
 *   - Flagging spec skills with no consumers (some are intentionally terminal).
 *
 * Usage: `tsx .specorigin/scripts/validate-consumes-dag.ts` — non-zero exit on
 * any defect with the offending skill + path named.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SKILLS_ROOT = `${REPO_ROOT}/.specorigin/skills`;

interface SkillNode {
  name: string;
  path: string;
  consumes: string[];
  produces: string[];
}

interface Frontmatter {
  name?: string;
  consumes?: unknown;
  produces?: unknown;
  [key: string]: unknown;
}

function parseFrontmatter(content: string): Frontmatter {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const doc = yaml.load(match[1]);
  return (typeof doc === "object" && doc !== null ? doc : {}) as Frontmatter;
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

function loadSkills(): SkillNode[] {
  const paths = [
    ...glob.sync(`${SKILLS_ROOT}/*/*/SKILL.md`),
    ...glob.sync(`${SKILLS_ROOT}/*/*/*/SKILL.md`),
  ];
  const skills: SkillNode[] = [];
  for (const p of paths) {
    const fm = parseFrontmatter(readFileSync(p, "utf-8"));
    if (!fm.name) continue;
    skills.push({
      name: fm.name,
      path: p,
      consumes: asStringArray(fm.consumes),
      produces: asStringArray(fm.produces),
    });
  }
  return skills;
}

/**
 * A consumes entry `<a>/<b>/<rest>` resolves to producer `<a>/<b>` for
 * top-level scopes, or `<a>/<b>/<c>` when `<a>` is `integration` (target-grouped).
 * Returns null when the path is too short to identify a producer.
 */
function inferProducerId(consumesPath: string): string | null {
  const segments = consumesPath.split("/");
  if (segments[0] === "integration") {
    return segments.length >= 4 ? segments.slice(0, 3).join("/") : null;
  }
  return segments.length >= 3 ? segments.slice(0, 2).join("/") : null;
}

interface Defect {
  kind: "missing_producer" | "cycle" | "duplicate_producer" | "consumer_filename_typo";
  message: string;
}

function findCycles(skills: SkillNode[], index: Map<string, SkillNode>): string[][] {
  // DFS with stack-tracking to find any cycle paths.
  const cycles: string[][] = [];
  const visited = new Set<string>();
  const onStack: string[] = [];
  const onStackSet = new Set<string>();

  function dfs(node: SkillNode) {
    if (onStackSet.has(node.name)) {
      const start = onStack.indexOf(node.name);
      cycles.push([...onStack.slice(start), node.name]);
      return;
    }
    if (visited.has(node.name)) return;
    visited.add(node.name);
    onStack.push(node.name);
    onStackSet.add(node.name);
    for (const c of node.consumes) {
      const producerId = inferProducerId(c);
      if (!producerId) continue;
      const producer = index.get(producerId);
      if (producer) dfs(producer);
    }
    onStack.pop();
    onStackSet.delete(node.name);
  }

  for (const s of skills) dfs(s);
  // De-duplicate cycles (canonicalize by min-rotation).
  const seen = new Set<string>();
  const unique: string[][] = [];
  for (const c of cycles) {
    const rotated = canonicalCycle(c);
    const key = rotated.join("→");
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(rotated);
    }
  }
  return unique;
}

function canonicalCycle(cycle: string[]): string[] {
  // Drop the trailing repeat then rotate so the lexicographically smallest node leads.
  const body = cycle.slice(0, -1);
  let best = 0;
  for (let i = 1; i < body.length; i++) {
    if (body[i] < body[best]) best = i;
  }
  return [...body.slice(best), ...body.slice(0, best), body[best]];
}

function validate(): number {
  const skills = loadSkills();
  const index = new Map<string, SkillNode>();
  for (const s of skills) index.set(s.name, s);

  // Build the produces map: declared canonical artifact path → producing skill.
  // Per security assessment §4.4: this map is the authoritative producer
  // registry; the prefix-inference is a fallback for skills that haven't yet
  // declared `produces:`. Duplicate claims are a defect — two skills declaring
  // the same artifact path means the audit graph is ambiguous about which
  // skill's output the run.lock should anchor.
  const producesMap = new Map<string, SkillNode[]>();
  for (const s of skills) {
    for (const path of s.produces) {
      const existing = producesMap.get(path) ?? [];
      existing.push(s);
      producesMap.set(path, existing);
    }
  }

  const defects: Defect[] = [];

  // (0) Duplicate-producer check (only over declared `produces:`).
  for (const [path, producers] of producesMap) {
    if (producers.length > 1) {
      defects.push({
        kind: "duplicate_producer",
        message: `  ${producers.map(p => p.name).join(", ")}: all declare 'produces: ${path}' — only one skill may produce a given canonical artifact`,
      });
    }
  }

  // (1) Missing-producer check. Prefer declared-producer resolution; fall back
  // to prefix inference for skills that haven't migrated to `produces:` yet.
  for (const s of skills) {
    for (const c of s.consumes) {
      // (1a) Exact-match against declared producers — strongest check.
      if (producesMap.has(c)) continue;

      // (1b) Fall back to prefix inference.
      const producerId = inferProducerId(c);
      if (!producerId) {
        defects.push({
          kind: "missing_producer",
          message: `  ${s.name}: consumes path '${c}' is too short (need at least <scope>/<skill-id>/<file>)`,
        });
        continue;
      }
      const producer = index.get(producerId);
      if (!producer) {
        const hint = suggestNearest(producerId, index);
        const suffix = hint ? `  (did you mean '${hint}'?)` : "";
        defects.push({
          kind: "missing_producer",
          message: `  ${s.name}: consumes '${c}' but producer '${producerId}' has no SKILL.md${suffix}`,
        });
        continue;
      }

      // (1c) Consumer-filename-typo check. If the inferred producer HAS
      // declared `produces:`, then the consumer's path must match one of
      // those declarations exactly. Mismatch = right scope/skill but
      // wrong filename — a class of typo that prefix inference alone
      // cannot detect.
      if (producer.produces.length > 0) {
        const filenameSuggestion = producer.produces
          .map(p => `'${p}'`)
          .join(", ");
        defects.push({
          kind: "consumer_filename_typo",
          message: `  ${s.name}: consumes '${c}' but '${producer.name}' declares produces: [${filenameSuggestion}] — no exact match (likely a filename typo)`,
        });
      }
    }
  }

  // (2) Cycle check.
  const cycles = findCycles(skills, index);
  for (const cycle of cycles) {
    defects.push({
      kind: "cycle",
      message: `  cycle: ${cycle.join(" → ")}`,
    });
  }

  if (defects.length === 0) {
    process.stderr.write(
      `consumes-DAG check OK (${skills.length} skills, ${countEdges(skills)} edges)\n`,
    );
    return 0;
  }

  process.stderr.write(`\nERROR: consumes-DAG validation found ${defects.length} defect(s):\n\n`);
  const byKind = new Map<string, Defect[]>();
  for (const d of defects) {
    if (!byKind.has(d.kind)) byKind.set(d.kind, []);
    byKind.get(d.kind)!.push(d);
  }
  for (const [kind, list] of byKind) {
    process.stderr.write(`${kind} (${list.length}):\n`);
    for (const d of list) process.stderr.write(`${d.message}\n`);
    process.stderr.write("\n");
  }
  return 1;
}

function countEdges(skills: SkillNode[]): number {
  return skills.reduce((acc, s) => acc + s.consumes.length, 0);
}

function suggestNearest(target: string, index: Map<string, SkillNode>): string | null {
  // Cheap edit-distance: find a name within distance 2 sharing the same scope prefix.
  const scope = target.split("/")[0];
  let best: { name: string; dist: number } | null = null;
  for (const name of index.keys()) {
    if (!name.startsWith(`${scope}/`)) continue;
    const d = levenshtein(target, name);
    if (d <= 2 && (best === null || d < best.dist)) {
      best = { name, dist: d };
    }
  }
  return best?.name ?? null;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("validate-consumes-dag.ts");
if (isMain) {
  try {
    process.exit(validate());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
