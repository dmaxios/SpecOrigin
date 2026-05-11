#!/usr/bin/env node
/**
 * SpecOrigin canonical → runtime-specific build step.
 *
 * Reads canonical sources under `.specorigin/` and emits runtime-specific
 * artifacts to `.github/` (Copilot) and `.claude/` (Claude Code) per ADR-001
 * §Runtime-Neutrality.
 *
 * Usage:
 *   npx tsx .specorigin/scripts/build.ts [--source DIR] [--check] [--verbose]
 *
 * With --check, exits nonzero if any output would change. Used by CI to enforce
 * that generated artifacts stay in sync with `.specorigin/`.
 *
 * Phase 0 scope: commands transformation is implemented end-to-end. Meta,
 * planner, and skill transforms are scaffolded — they pass through unchanged
 * for now and are filled in as those artifact types accumulate in Phase 1+.
 */
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { dirname, join, relative, resolve, sep } from "node:path";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { glob } from "glob";
import yaml from "js-yaml";

// --------------------------------------------------------------------------
// Models
// --------------------------------------------------------------------------

type ArtifactKind = "meta" | "planner" | "skill" | "command";

interface Artifact {
  kind: ArtifactKind;
  relPath: string; // relative to source root
  absPath: string;
  frontmatter: Record<string, unknown>;
  body: string;
}

interface OutputFile {
  runtime: "copilot" | "claude";
  relPath: string; // relative to repo root
  content: string;
}

interface BuildConfig {
  version: string;
  targets: {
    copilot: TargetConfig;
    claude: TargetConfig;
  };
  tool_vocabulary: Record<string, { copilot?: string; claude?: string }>;
  copilot_managed_subpaths_only?: boolean;
  copilot_excludes?: string[];
  claude_excludes?: string[];
}

interface TargetConfig {
  root: string;
  paths: Record<string, string>;
  file_extensions: Record<string, string>;
}

// --------------------------------------------------------------------------
// Frontmatter parsing
// --------------------------------------------------------------------------

const FRONTMATTER_RE = /^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/;

function parseFrontmatter(text: string): { frontmatter: Record<string, unknown>; body: string } {
  const m = FRONTMATTER_RE.exec(text);
  if (!m) {
    return { frontmatter: {}, body: text };
  }
  const fm = (yaml.load(m[1]) ?? {}) as unknown;
  if (typeof fm !== "object" || fm === null || Array.isArray(fm)) {
    throw new Error(`Frontmatter must be a mapping, got ${typeof fm}`);
  }
  return { frontmatter: fm as Record<string, unknown>, body: m[2] };
}

function renderFrontmatter(fm: Record<string, unknown>, body: string): string {
  if (Object.keys(fm).length === 0) {
    return body;
  }
  const rendered = yaml.dump(fm, { sortKeys: false, lineWidth: -1, noArrayIndent: true }).trimEnd();
  return `---\n${rendered}\n---\n${body}`;
}

// --------------------------------------------------------------------------
// Discovery
// --------------------------------------------------------------------------

async function discoverArtifacts(source: string): Promise<Artifact[]> {
  const artifacts: Artifact[] = [];
  const groups: { kind: ArtifactKind; root: string; pattern: string }[] = [
    { kind: "meta", root: join(source, "meta"), pattern: "**/*.md" },
    { kind: "planner", root: join(source, "planners"), pattern: "**/*.planner.md" },
    { kind: "skill", root: join(source, "skills"), pattern: "**/SKILL.md" },
    { kind: "command", root: join(source, "commands"), pattern: "**/*.md" },
  ];

  for (const { kind, root, pattern } of groups) {
    if (!existsSync(root)) continue;
    const matches = await glob(pattern, { cwd: root, dot: false, nodir: true });
    matches.sort();
    for (const m of matches) {
      const absPath = join(root, m);
      const relPath = relative(source, absPath);
      // Skip hidden parts (e.g., .gitkeep would never match, but .anything is excluded as a safety net)
      if (relPath.split(sep).some(part => part.startsWith("."))) continue;
      const text = readFileSync(absPath, "utf-8");
      const { frontmatter, body } = parseFrontmatter(text);
      artifacts.push({ kind, relPath, absPath, frontmatter, body });
    }
  }
  return artifacts;
}

// --------------------------------------------------------------------------
// Transforms
// --------------------------------------------------------------------------

function mapTools(
  tools: string[],
  runtime: "copilot" | "claude",
  vocab: BuildConfig["tool_vocabulary"],
): string[] {
  return tools.map(t => vocab[t]?.[runtime] ?? t);
}

function transformCommand(art: Artifact, cfg: BuildConfig, _repoRoot: string): OutputFile[] {
  const fm = { ...art.frontmatter };
  const name = (fm.name as string | undefined) ?? art.relPath.split(sep).pop()!.replace(/\.md$/, "");
  const description = (fm.description as string | undefined) ?? "";
  const tools = (fm.tools as string[] | undefined) ?? [];

  const outputs: OutputFile[] = [];

  // Copilot: .github/prompts/<name>.prompt.md
  const copilotFm: Record<string, unknown> = {
    mode: "agent",
    description,
  };
  const copilotTools = mapTools(tools, "copilot", cfg.tool_vocabulary);
  if (copilotTools.length > 0) {
    copilotFm.tools = copilotTools;
  }
  const copilotPath = join(
    cfg.targets.copilot.root,
    cfg.targets.copilot.paths.commands,
    `${name}${cfg.targets.copilot.file_extensions.commands}`,
  );
  outputs.push({
    runtime: "copilot",
    relPath: copilotPath,
    content: renderFrontmatter(copilotFm, art.body),
  });

  // Claude: .claude/commands/<name>.md
  const claudeFm: Record<string, unknown> = { description };
  const claudeTools = mapTools(tools, "claude", cfg.tool_vocabulary);
  if (claudeTools.length > 0) {
    claudeFm["allowed-tools"] = claudeTools;
  }
  const claudePath = join(
    cfg.targets.claude.root,
    cfg.targets.claude.paths.commands,
    `${name}${cfg.targets.claude.file_extensions.commands}`,
  );
  outputs.push({
    runtime: "claude",
    relPath: claudePath,
    content: renderFrontmatter(claudeFm, art.body),
  });

  return outputs;
}

function transformAgent(
  art: Artifact,
  cfg: BuildConfig,
  artifactKind: "meta" | "planner",
): OutputFile[] {
  const fm = { ...art.frontmatter };
  const rawName = (fm.name as string | undefined) ?? art.relPath;
  // Agent file basename — strip "<scope>/" prefix and the ".planner" infix.
  const name = rawName.includes("/") ? rawName.split("/").join("-") : rawName;
  const description = (fm.description as string | undefined) ?? "";
  const tools = (fm.tools as string[] | undefined) ?? [];
  const model = fm.model as string | undefined;

  const outputs: OutputFile[] = [];

  // Copilot: .github/agents/<name>.agent.md
  const copilotFm: Record<string, unknown> = {
    description,
    mode: "agent",
  };
  if (model) copilotFm.model = model;
  const copilotTools = mapTools(tools, "copilot", cfg.tool_vocabulary);
  if (copilotTools.length > 0) copilotFm.tools = copilotTools;
  const copilotPath = join(
    cfg.targets.copilot.root,
    cfg.targets.copilot.paths[artifactKind === "meta" ? "meta" : "planners"],
    `${name}${cfg.targets.copilot.file_extensions[artifactKind === "meta" ? "meta" : "planners"]}`,
  );
  outputs.push({
    runtime: "copilot",
    relPath: copilotPath,
    content: renderFrontmatter(copilotFm, art.body),
  });

  // Claude: .claude/agents/<name>.md
  const claudeFm: Record<string, unknown> = { name, description };
  if (model) claudeFm.model = model;
  const claudeTools = mapTools(tools, "claude", cfg.tool_vocabulary);
  if (claudeTools.length > 0) claudeFm.tools = claudeTools;
  const claudePath = join(
    cfg.targets.claude.root,
    cfg.targets.claude.paths[artifactKind === "meta" ? "meta" : "planners"],
    `${name}${cfg.targets.claude.file_extensions[artifactKind === "meta" ? "meta" : "planners"]}`,
  );
  outputs.push({
    runtime: "claude",
    relPath: claudePath,
    content: renderFrontmatter(claudeFm, art.body),
  });

  return outputs;
}

function transformMeta(art: Artifact, cfg: BuildConfig, _repoRoot: string): OutputFile[] {
  return transformAgent(art, cfg, "meta");
}

function transformPlanner(art: Artifact, cfg: BuildConfig, _repoRoot: string): OutputFile[] {
  return transformAgent(art, cfg, "planner");
}

/**
 * Expand `<!-- include: _shared/<name>.md -->` directives by inlining the
 * referenced template's content. Templates live at repo-root/templates/.
 * Missing template → throw (loud failure beats silent passthrough).
 */
const INCLUDE_DIRECTIVE = /<!-- include: (_shared\/[a-z0-9_-]+\.md) -->/g;
const includeCache = new Map<string, string>();

function expandIncludes(body: string, repoRoot: string): string {
  return body.replace(INCLUDE_DIRECTIVE, (_match, relPath: string) => {
    let cached = includeCache.get(relPath);
    if (cached === undefined) {
      const abs = join(repoRoot, "templates", relPath);
      if (!existsSync(abs)) {
        throw new Error(`include directive references missing template: templates/${relPath}`);
      }
      cached = readFileSync(abs, "utf-8").trimEnd();
      includeCache.set(relPath, cached);
    }
    return cached;
  });
}

function transformSkill(art: Artifact, cfg: BuildConfig, repoRoot: string): OutputFile[] {
  // Skills are runtime-neutral per ADR-001 §Roles-and-contracts. Mirror the
  // canonical SKILL.md to both runtime trees with no frontmatter rewrite.
  // Path: .specorigin/skills/<scope>/<name>/SKILL.md →
  //       <runtime-root>/skills/<scope>/<name>/SKILL.md
  // Include directives are expanded against templates/_shared/ — runtime
  // artifacts contain the full expanded text, no include syntax.
  const expandedBody = expandIncludes(art.body, repoRoot);
  const original = renderFrontmatter(art.frontmatter, expandedBody);
  // art.relPath looks like "skills/re/extract-requirements/SKILL.md".
  // Drop the leading "skills/" since the runtime path config provides the dest dir.
  const skillSubpath = art.relPath.split(sep).slice(1).join(sep); // "re/extract-requirements/SKILL.md"
  return [
    {
      runtime: "copilot",
      relPath: join(cfg.targets.copilot.root, cfg.targets.copilot.paths.skills, skillSubpath),
      content: original,
    },
    {
      runtime: "claude",
      relPath: join(cfg.targets.claude.root, cfg.targets.claude.paths.skills, skillSubpath),
      content: original,
    },
  ];
}

type TransformFn = (art: Artifact, cfg: BuildConfig, repoRoot: string) => OutputFile[];
const TRANSFORMS: Record<ArtifactKind, TransformFn> = {
  command: transformCommand,
  meta: transformMeta,
  planner: transformPlanner,
  skill: transformSkill,
};

// --------------------------------------------------------------------------
// Emission
// --------------------------------------------------------------------------

function emit(out: OutputFile, repoRoot: string, checkMode: boolean, verbose: boolean): boolean {
  const target = join(repoRoot, out.relPath);
  const existing = existsSync(target) ? readFileSync(target, "utf-8") : null;
  const changed = existing !== out.content;

  if (checkMode) {
    if (changed && verbose) {
      process.stderr.write(`  [check] would change: ${out.relPath}\n`);
    }
    return changed;
  }

  if (changed) {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, out.content, "utf-8");
    if (verbose) process.stderr.write(`  wrote: ${out.relPath}\n`);
  } else if (verbose) {
    process.stderr.write(`  unchanged: ${out.relPath}\n`);
  }
  return changed;
}

// --------------------------------------------------------------------------
// CLI
// --------------------------------------------------------------------------

async function main(argv: string[]): Promise<number> {
  const { values } = parseArgs({
    args: argv,
    options: {
      source: { type: "string" },
      "repo-root": { type: "string" },
      check: { type: "boolean", default: false },
      verbose: { type: "boolean", short: "v", default: false },
    },
  });

  const source = resolve(values.source ?? ".specorigin");
  const repoRoot = resolve(values["repo-root"] ?? dirname(source));

  if (!existsSync(source)) {
    process.stderr.write(`ERROR: source not found: ${source}\n`);
    return 2;
  }

  const cfgPath = join(source, "configs", "build.yaml");
  if (!existsSync(cfgPath)) {
    process.stderr.write(`ERROR: build config missing: ${cfgPath}\n`);
    return 2;
  }
  const cfg = yaml.load(readFileSync(cfgPath, "utf-8")) as BuildConfig;

  const artifacts = await discoverArtifacts(source);
  if (values.verbose) {
    process.stderr.write(`discovered ${artifacts.length} artifact(s) under ${source}\n`);
  }

  let changedAny = false;
  let emitted = 0;
  for (const art of artifacts) {
    const transform = TRANSFORMS[art.kind];
    if (!transform) {
      if (values.verbose) process.stderr.write(`  skip (unknown kind): ${art.relPath}\n`);
      continue;
    }
    for (const out of transform(art, cfg, repoRoot)) {
      if (emit(out, repoRoot, values.check, values.verbose)) changedAny = true;
      emitted += 1;
    }
  }

  if (values.check) {
    if (changedAny) {
      process.stderr.write(
        "ERROR: generated artifacts are out of sync with .specorigin/.\n" +
          "Run `npm run build` and commit the result.\n",
      );
      return 1;
    }
    process.stderr.write(`check OK (${emitted} output(s) verified)\n`);
    return 0;
  }

  process.stderr.write(`build OK (${emitted} output(s) emitted)\n`);
  return 0;
}

main(process.argv.slice(2)).then(rc => process.exit(rc));
