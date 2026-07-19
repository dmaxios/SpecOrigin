#!/usr/bin/env node
/**
 * Plugin build target (ADR-010 D6 / WP5): emit the curated standalone-skill
 * pack as a Claude Code plugin directory.
 *
 * Channel rules (distinct from the in-repo runtime trees):
 *   - Only `standalone: true` skills ship — the envelope-bound catalog
 *     stays home (D5 eligibility is schema- and CI-enforced upstream).
 *   - Shared-namespace naming: skills flatten to one directory level and
 *     take the `spor-` prefix (`spor-sec-secret-scan`) — a plugin's skills
 *     land in the user's global skill namespace alongside every other
 *     installed pack, so names must carry their provenance. (If the host's
 *     plugin mechanism proves to auto-namespace skills by plugin name,
 *     the explicit prefix becomes redundant and may be dropped — the
 *     guarantee is namespacing, not the mechanism.)
 *   - Same conformance transforms as the runtime trees: include expansion,
 *     metadata fold, tools → allowed-tools (claude vocabulary), canonical
 *     identity in metadata.canonical_name.
 *   - The pack is generated output (never hand-edited), emitted under
 *     dist/plugin/spor/ (gitignored); the doctrine test regenerates and
 *     validates it rather than diffing a committed tree.
 *
 * Usage: npx tsx specorigin/scripts/build-plugin.ts [--out <dir>]
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SPECORIGIN = join(REPO_ROOT, "specorigin");
const STANDARD = new Set(["name", "description", "license", "allowed-tools", "compatibility"]);

function parse(text: string): { fm: Record<string, unknown>; body: string } {
  const m = /^---\s*\n([\s\S]*?)\n---/.exec(text);
  if (!m) return { fm: {}, body: text };
  return { fm: (yaml.load(m[1]) ?? {}) as Record<string, unknown>, body: text.slice(m[0].length) };
}

function expandIncludes(body: string): string {
  return body.replace(/<!-- include: (_shared\/[a-z0-9_-]+\.md) -->/g, (_m, rel: string) =>
    readFileSync(join(SPECORIGIN, "templates", rel), "utf-8").trimEnd(),
  );
}

async function main(): Promise<number> {
  const outIdx = process.argv.indexOf("--out");
  const outRoot = resolve(outIdx >= 0 ? process.argv[outIdx + 1] : join(REPO_ROOT, "dist", "plugin", "spor"));
  const vocab = (yaml.load(readFileSync(join(SPECORIGIN, "configs", "build.yaml"), "utf-8")) as {
    tool_vocabulary: Record<string, { claude?: string }>;
  }).tool_vocabulary;
  const version = (JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf-8")) as { version?: string }).version ?? "0.0.0";

  if (existsSync(outRoot)) rmSync(outRoot, { recursive: true, force: true });
  mkdirSync(join(outRoot, ".claude-plugin"), { recursive: true });

  const included: string[] = [];
  for (const rel of (await glob("skills/*/*/SKILL.md", { cwd: SPECORIGIN })).sort()) {
    const { fm, body } = parse(readFileSync(join(SPECORIGIN, rel), "utf-8"));
    if (fm.standalone !== true) continue;

    const canonical = String(fm.name);
    const packName = `spor-${canonical.replace(/\//g, "-")}`;
    const out: Record<string, unknown> = { name: packName, description: fm.description };
    const extra: Record<string, unknown> = { canonical_name: canonical };
    for (const [k, v] of Object.entries(fm)) {
      if (k === "name" || k === "description") continue;
      if (k === "tools" && Array.isArray(v)) {
        out["allowed-tools"] = v.map(verb => vocab[String(verb)]?.claude ?? String(verb));
        continue;
      }
      if (STANDARD.has(k)) out[k] = v;
      else extra[k] = v;
    }
    out.metadata = extra;

    const dir = join(outRoot, "skills", packName);
    mkdirSync(dir, { recursive: true });
    const rendered = yaml.dump(out, { sortKeys: false, lineWidth: -1, noArrayIndent: true }).trimEnd();
    writeFileSync(join(dir, "SKILL.md"), `---\n${rendered}\n---\n${expandIncludes(body)}`);
    included.push(packName);
  }

  writeFileSync(
    join(outRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify(
      {
        name: "spor",
        description: "SpecOrigin standalone skills — methodology-grounded SDLC capabilities, usable a la carte. The full governance envelope lives in the SpecOrigin framework.",
        version,
        author: { name: "SpecOrigin" },
      },
      null,
      2,
    ) + "\n",
  );
  writeFileSync(
    join(outRoot, "README.md"),
    `# spor — SpecOrigin standalone skills\n\nGenerated pack (v${version}); do not edit. ${included.length} skill(s):\n\n${included.map(n => `- \`${n}\``).join("\n")}\n\nEach skill degrades gracefully without the SpecOrigin envelope: parameters are derived interactively, governance checks are advisory. The full framework (planning, PLAN & APPROVE, gates, attestation) lives at the SpecOrigin repo.\n`,
  );

  process.stdout.write(`plugin pack: ${outRoot}\n  ${included.length} standalone skill(s): ${included.join(", ")}\n`);
  return 0;
}

main().then(rc => process.exit(rc)).catch(err => {
  process.stderr.write(`ERROR: ${(err as Error).message}\n`);
  process.exit(1);
});
