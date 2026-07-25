#!/usr/bin/env node
/**
 * Emitted-link integrity test.
 *
 * Canonical bodies under `specorigin/` author relative markdown links from
 * their own position (correct in the hand-edited tree and when GitHub
 * renders it). Emissions land at a different depth under `.claude/` and
 * `.github/`, where those same paths point nowhere — so `build.ts`
 * rewrites them per emitted location (`rewriteRelativeLinks`).
 *
 * Threats pinned:
 *   1. The rewrite is dropped from one transform (skills rewritten, commands
 *      not) — that runtime tree silently ships dead links again. This is how
 *      the pre-2026-07-25 state looked: 32 dead links per surface, invisible
 *      because nothing asserted on them.
 *   2. A canonical body gains a link to a file that does not exist. The
 *      rewriter deliberately leaves unresolvable links untouched (it must not
 *      invent a target), so this test is what catches them.
 *   3. A canonical file is deleted/renamed while links to it remain.
 *
 * Scope note: links are checked in BOTH trees. Canonical is the source of
 * truth for authoring; emitted is what a runtime actually reads.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..");

// Markdown inline links: ](target) with an optional "title".
const MD_LINK = /\]\(([^)\s]+?)(?:\s+"[^"]*")?\)/g;
// Skip protocol-qualified (http:, mailto:), anchor-only, and root-absolute.
const SKIP = /^(?:[a-z][a-z0-9+.-]*:|#|\/)/i;

let failed = 0;
function check(label: string, cond: boolean, detail?: string) {
  if (cond) {
    process.stdout.write(`  ok  ${label}\n`);
  } else {
    process.stdout.write(`  FAIL ${label}${detail ? ` — ${detail}` : ""}\n`);
    failed += 1;
  }
}

function danglingLinks(files: string[]): string[] {
  const dangling: string[] = [];
  for (const abs of files) {
    const body = readFileSync(abs, "utf-8");
    for (const m of body.matchAll(MD_LINK)) {
      const target = m[1];
      if (SKIP.test(target)) continue;
      const pathPart = target.split("#")[0];
      if (pathPart === "") continue;
      if (!existsSync(resolve(dirname(abs), pathPart))) {
        dangling.push(`${abs.slice(repoRoot.length + 1)} → ${target}`);
      }
    }
  }
  return dangling;
}

async function main(): Promise<number> {
  process.stdout.write("emitted-link integrity\n");

  const trees: Array<[string, string]> = [
    ["canonical specorigin/", "specorigin/**/*.md"],
    ["emitted .claude/", ".claude/{agents,commands,skills}/**/*.md"],
    ["emitted .github/", ".github/{agents,prompts,skills}/**/*.md"],
  ];

  for (const [label, pattern] of trees) {
    const files = (await glob(pattern, { cwd: repoRoot, absolute: true, nodir: true }))
      // The copilot preamble is authored relative to its EMITTED location
      // (.github/copilot-instructions.md) because it references emitted
      // siblings with no canonical form — excluded here, covered by the
      // copilot-instructions emission test instead.
      .filter(f => !f.endsWith(join("templates", "copilot-instructions-preamble.md")));
    const dangling = danglingLinks(files);
    check(
      `${label}: ${files.length} file(s), every relative link resolves`,
      dangling.length === 0,
      dangling.slice(0, 8).join("; ") + (dangling.length > 8 ? ` … +${dangling.length - 8} more` : ""),
    );
  }

  // The generated instructions file: same guarantee, its own emission path.
  const instructions = join(repoRoot, ".github", "copilot-instructions.md");
  if (existsSync(instructions)) {
    const dangling = danglingLinks([instructions]);
    check(
      ".github/copilot-instructions.md: every relative link resolves",
      dangling.length === 0,
      dangling.slice(0, 8).join("; "),
    );
  }

  // Positive control: the rewrite actually happened. A canonical body links
  // ../configs/paths.yaml (one level up from specorigin/orchestrator/); the
  // emission two levels deep under .claude/agents/ must NOT carry that path
  // verbatim, or the rewriter was bypassed.
  const emittedOrchestrator = join(repoRoot, ".claude", "agents", "orchestrator.md");
  if (existsSync(emittedOrchestrator)) {
    const body = readFileSync(emittedOrchestrator, "utf-8");
    check(
      "rewrite applied: emitted orchestrator carries no canonical-depth link",
      !body.includes("](../configs/"),
      "found a raw ../configs/ link — rewriteRelativeLinks was skipped for agents",
    );
  }

  process.stdout.write(failed === 0 ? "\nall assertions passed\n" : `\n${failed} assertion(s) failed\n`);
  return failed === 0 ? 0 : 1;
}

main().then(code => process.exit(code));
