#!/usr/bin/env node
/**
 * SpecOrigin canonical → runtime-specific build step.
 *
 * Reads canonical sources under `specorigin/` and emits runtime-specific
 * artifacts to `.github/` (Copilot) and `.claude/` (Claude Code) per ADR-001
 * §Runtime-Neutrality.
 *
 * Usage:
 *   npx tsx specorigin/scripts/build.ts [--source DIR] [--check] [--verbose]
 *
 * With --check, exits nonzero if any output would change. Used by CI to enforce
 * that generated artifacts stay in sync with `specorigin/`.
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

type ArtifactKind = "orchestrator" | "skill" | "command";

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
    { kind: "orchestrator", root: join(source, "orchestrator"), pattern: "**/*.md" },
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

function transformCommand(art: Artifact, cfg: BuildConfig, repoRoot: string): OutputFile[] {
  art = { ...art, body: expandIncludes(art.body, repoRoot) };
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
  const canonicalDir = dirname(art.absPath);
  outputs.push({
    runtime: "copilot",
    relPath: copilotPath,
    content: renderFrontmatter(copilotFm, rewriteRelativeLinks(art.body, canonicalDir, copilotPath, repoRoot)),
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
    content: renderFrontmatter(claudeFm, rewriteRelativeLinks(art.body, canonicalDir, claudePath, repoRoot)),
  });

  return outputs;
}

function transformAgent(
  art: Artifact,
  cfg: BuildConfig,
  artifactKind: "orchestrator",
  repoRoot: string,
): OutputFile[] {
  const fm = { ...art.frontmatter };
  const rawName = (fm.name as string | undefined) ?? art.relPath;
  // Agent file basename — strip "<scope>/" prefix and the ".planner" infix.
  const name = rawName.includes("/") ? rawName.split("/").join("-") : rawName;
  const description = (fm.description as string | undefined) ?? "";
  const tools = (fm.tools as string[] | undefined) ?? [];
  const model = fm.model as string | undefined;
  // Copilot Agent Mode frontmatter field (per
  // https://docs.github.com/en/copilot/reference/custom-agents-configuration):
  // when false, the agent cannot be manually selected by the user and can
  // only be accessed programmatically. Used to mark scope-planners as
  // dispatchable-only-by-orchestrator. Claude Code subagent
  // frontmatter does not have an equivalent field; the discipline lives in
  // body prose for that runtime.
  const userInvocable = fm["user-invocable"] as boolean | undefined;

  const outputs: OutputFile[] = [];

  // Copilot: .github/agents/<name>.agent.md
  const copilotFm: Record<string, unknown> = {
    description,
    mode: "agent",
  };
  if (model) copilotFm.model = model;
  if (userInvocable === false) copilotFm["user-invocable"] = false;
  const copilotTools = mapTools(tools, "copilot", cfg.tool_vocabulary);
  if (copilotTools.length > 0) copilotFm.tools = copilotTools;
  const copilotPath = join(
    cfg.targets.copilot.root,
    cfg.targets.copilot.paths.orchestrator,
    `${name}${cfg.targets.copilot.file_extensions.orchestrator}`,
  );
  const canonicalDir = dirname(art.absPath);
  outputs.push({
    runtime: "copilot",
    relPath: copilotPath,
    content: renderFrontmatter(copilotFm, rewriteRelativeLinks(art.body, canonicalDir, copilotPath, repoRoot)),
  });

  // Claude: .claude/agents/<name>.md
  const claudeFm: Record<string, unknown> = { name, description };
  if (model) claudeFm.model = model;
  const claudeTools = mapTools(tools, "claude", cfg.tool_vocabulary);
  if (claudeTools.length > 0) claudeFm.tools = claudeTools;
  const claudePath = join(
    cfg.targets.claude.root,
    cfg.targets.claude.paths.orchestrator,
    `${name}${cfg.targets.claude.file_extensions.orchestrator}`,
  );
  outputs.push({
    runtime: "claude",
    relPath: claudePath,
    content: renderFrontmatter(claudeFm, rewriteRelativeLinks(art.body, canonicalDir, claudePath, repoRoot)),
  });

  return outputs;
}

function transformMeta(art: Artifact, cfg: BuildConfig, repoRoot: string): OutputFile[] {
  art = { ...art, body: expandIncludes(art.body, repoRoot) };
  return transformAgent(art, cfg, "orchestrator", repoRoot);
}

/**
 * Expand `<!-- include: <name>.md -->` directives by inlining the
 * referenced template's content. Templates live at specorigin/templates/
 * — the canonical-sources tree, same boundary as everything else hand-edited.
 * Missing template → throw (loud failure beats silent passthrough).
 */
const INCLUDE_DIRECTIVE = /<!-- include: ([a-z0-9_-]+\.md) -->/g;
const includeCache = new Map<string, string>();

function expandIncludes(body: string, repoRoot: string): string {
  return body.replace(INCLUDE_DIRECTIVE, (_match, relPath: string) => {
    let cached = includeCache.get(relPath);
    if (cached === undefined) {
      const abs = join(repoRoot, "specorigin", "templates", relPath);
      if (!existsSync(abs)) {
        throw new Error(`include directive references missing template: specorigin/templates/${relPath}`);
      }
      cached = readFileSync(abs, "utf-8").trimEnd();
      includeCache.set(relPath, cached);
    }
    return cached;
  });
}

/**
 * Rewrite relative markdown links so they still resolve from the emitted
 * file's location. Canonical bodies are authored relative to their own
 * position under specorigin/ (correct for the hand-edited tree, and for
 * GitHub rendering of it); emissions land at a different depth in
 * .claude/ or .github/, where the same relative path points nowhere.
 *
 * Only links that resolve to something real inside the repo from the
 * canonical location are rewritten — an already-dangling link is left
 * untouched rather than silently re-pointed, so the audit that finds it
 * keeps finding it. Absolute, external, and anchor-only links pass through.
 *
 * Not applied to the copilot-instructions preamble: that template's links
 * are deliberately authored relative to the EMITTED file (they reference
 * emitted siblings like agents/*.agent.md, which have no canonical form).
 */
const MD_LINK = /\]\(([^)\s]+?)(\s+"[^"]*")?\)/g;

function rewriteRelativeLinks(
  body: string,
  canonicalDir: string,
  emittedRelPath: string,
  repoRoot: string,
): string {
  const emittedDir = dirname(join(repoRoot, emittedRelPath));
  return body.replace(MD_LINK, (match, target: string, title: string | undefined) => {
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(target)) return match;
    const [pathPart, anchor = ""] = target.split(/(?=#)/, 2) as [string, string?];
    if (pathPart === "") return match;
    const abs = resolve(canonicalDir, pathPart);
    if (!abs.startsWith(repoRoot + sep) || !existsSync(abs)) return match;
    let rewritten = relative(emittedDir, abs).split(sep).join("/");
    if (!rewritten.startsWith(".")) rewritten = `./${rewritten}`;
    if (pathPart.endsWith("/") && !rewritten.endsWith("/")) rewritten += "/";
    return `](${rewritten}${anchor}${title ?? ""})`;
  });
}

// Agent Skills spec standard frontmatter keys. Everything else is
// SpecOrigin-specific and folds under `metadata:` in runtime emissions —
// canonical sources stay flat (SpecOrigin's own contract, better authoring
// ergonomics); the fold is a build-step transform like tool vocabulary.
const SKILL_STANDARD_KEYS = new Set(["name", "description", "license", "allowed-tools", "compatibility"]);

function foldSkillFrontmatter(
  fm: Record<string, unknown>,
  runtime: "copilot" | "claude",
  cfg: BuildConfig,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const extra: Record<string, unknown> = {};
  // Agent Skills spec: name must be kebab-case (no slashes). The canonical
  // identity <scope>/<name> is internal contract — it travels under
  // metadata.canonical_name; the emitted name is its kebab form. Directory
  // nesting is preserved for human browsing: the in-repo runtime trees are
  // consumed by the orchestrator via file reads, not by the host skill
  // registry (full flatten + spor- prefix happens only in the plugin
  // build target, where a real registry is involved).
  if (typeof fm.name === "string" && fm.name.includes("/")) {
    out.name = fm.name.replace(/\//g, "-");
    extra.canonical_name = fm.name;
  }
  for (const [k, v] of Object.entries(fm)) {
    if (k === "name" && typeof out.name === "string") continue;
    if (k === "metadata" && typeof v === "object" && v !== null) {
      Object.assign(extra, v as Record<string, unknown>);
      continue;
    }
    if (k === "tools" && Array.isArray(v)) {
      // Generic verbs → runtime tool names, surfaced as the standard allowed-tools key.
      out["allowed-tools"] = v.map(verb => cfg.tool_vocabulary[String(verb)]?.[runtime] ?? String(verb));
      continue;
    }
    if (SKILL_STANDARD_KEYS.has(k)) out[k] = v;
    else extra[k] = v;
  }
  if (Object.keys(extra).length > 0) out.metadata = extra;
  return out;
}

function transformSkill(art: Artifact, cfg: BuildConfig, repoRoot: string): OutputFile[] {
  // Skills mirror to both runtime trees; include directives are expanded
  // against specorigin/templates/ and non-standard frontmatter is
  // folded under metadata (Agent Skills spec).
  const expandedBody = expandIncludes(art.body, repoRoot);
  // art.relPath looks like "skills/re/extract-requirements/SKILL.md".
  // Drop the leading "skills/" since the runtime path config provides the dest dir.
  const skillSubpath = art.relPath.split(sep).slice(1).join(sep); // "re/extract-requirements/SKILL.md"
  const canonicalDir = dirname(art.absPath);
  const copilotPath = join(cfg.targets.copilot.root, cfg.targets.copilot.paths.skills, skillSubpath);
  const claudePath = join(cfg.targets.claude.root, cfg.targets.claude.paths.skills, skillSubpath);
  return [
    {
      runtime: "copilot",
      relPath: copilotPath,
      content: renderFrontmatter(
        foldSkillFrontmatter(art.frontmatter, "copilot", cfg),
        rewriteRelativeLinks(expandedBody, canonicalDir, copilotPath, repoRoot),
      ),
    },
    {
      runtime: "claude",
      relPath: claudePath,
      content: renderFrontmatter(
        foldSkillFrontmatter(art.frontmatter, "claude", cfg),
        rewriteRelativeLinks(expandedBody, canonicalDir, claudePath, repoRoot),
      ),
    },
  ];
}

type TransformFn = (art: Artifact, cfg: BuildConfig, repoRoot: string) => OutputFile[];
const TRANSFORMS: Record<ArtifactKind, TransformFn> = {
  command: transformCommand,
  orchestrator: transformMeta,
  skill: transformSkill,
};

// --------------------------------------------------------------------------
// Synthesis — .github/copilot-instructions.md
// --------------------------------------------------------------------------

/**
 * Synthesize `.github/copilot-instructions.md` — the repo-wide system prompt
 * for GitHub Copilot (both Copilot CLI and Copilot Agent Mode in VS Code).
 *
 * Copilot CLI does not auto-discover `.github/agents/` or `.github/skills/`,
 * so this file is the *only* entry point through which Copilot CLI sees
 * SpecOrigin's framework. In VS Code Agent Mode, `.github/agents/` is
 * auto-discovered but there's still no top-level orientation telling the user
 * (or Copilot) that orchestrator is the entry point — this file fills
 * that gap.
 *
 * Prose template lives at `specorigin/templates/copilot-instructions-preamble.md`
 * with `<!-- INJECT: NAME -->` placeholders. The synthesizer renders dynamic
 * tables (planners, slash commands, skill scopes) from the artifact set and
 * substitutes them into the template.
 */
/**
 * Hook synthesis — emit specorigin/hooks.yaml into each runtime's hook surface.
 *
 * Hooks are the one genuinely runtime-shaped part of the framework (ADR-001
 * §Runtime-Neutrality): host-specific files, host-specific vocabulary. Declared
 * once canonically, emitted per runtime here.
 *
 * The two surfaces are NOT symmetric in one important way:
 *   .github/hooks/specorigin.json  — dedicated file, wholly generated.
 *   .claude/settings.json          — shared with hand-managed `permissions`,
 *                                    so this MERGES the `hooks` key and leaves
 *                                    every sibling key untouched. Generating
 *                                    the whole file would silently delete an
 *                                    operator's permission allowlist on the
 *                                    next build.
 *
 * Read-modify-write is idempotent, so `--check` stays meaningful: a second run
 * over unchanged inputs produces byte-identical output.
 */
interface HookDecl {
  id: string;
  event: string;
  runtime?: "both" | "claude-only" | "copilot-only";
  command: string;
  description?: string;
}

function synthesizeHooks(source: string, repoRoot: string): OutputFile[] {
  const hooksPath = join(source, "hooks.yaml");
  if (!existsSync(hooksPath)) return [];
  const doc = (yaml.load(readFileSync(hooksPath, "utf-8")) ?? {}) as { hooks?: HookDecl[] };
  const all = doc.hooks ?? [];
  const out: OutputFile[] = [];

  // Emitted commands are anchored to the project dir. A relative command dies
  // with ERR_MODULE_NOT_FOUND from any other CWD — and for the hooks that means
  // records are silently not written, which is strictly worse than a missing
  // display. The scripts' own try/catch cannot help: it lives inside a module
  // that, in that failure, is never loaded. `CLAUDE_PROJECT_DIR` is supplied by
  // Claude Code; the `:-.` fallback preserves today's behaviour anywhere it is
  // not, including Copilot.
  const anchored = (cmd: string) =>
    // SPECORIGIN_HOOK_DEBUG is temporary: two assumptions about where a slash
    // command becomes visible to a hook have been wrong, so one session
    // captures the real payload shape rather than a third guess. Remove once
    // the shape is settled — it writes a single overwritten file, never grows.
    `cd "\${CLAUDE_PROJECT_DIR:-.}" && SPECORIGIN_HOOK_DEBUG=.specorigin/audit ${cmd}`;

  const forRuntime = (rt: "claude" | "copilot") =>
    all.filter(h => {
      const tag = h.runtime ?? "both";
      return tag === "both" || tag === `${rt}-only`;
    });

  // --- Claude Code: merge into settings.json, preserving siblings ----------
  const claudeHooks = forRuntime("claude");
  const settingsRel = ".claude/settings.json";
  const settingsAbs = join(repoRoot, settingsRel);
  const settings = existsSync(settingsAbs)
    ? (JSON.parse(readFileSync(settingsAbs, "utf-8")) as Record<string, unknown>)
    : {};
  if (claudeHooks.length > 0) {
    const byEvent: Record<string, unknown[]> = {};
    for (const h of claudeHooks) {
      (byEvent[h.event] ??= []).push({
        hooks: [{ type: "command", command: anchored(h.command) }],
      });
    }
    settings.hooks = byEvent;
  } else {
    delete settings.hooks;
  }
  // Statusline — the only mechanical DISPLAY surface available to promptware,
  // and it is narrower than "Claude Code": the terminal CLI renders it, the
  // VS Code extension does not (anthropics/claude-code#55643). So the asymmetry
  // runs THROUGH Claude Code, not merely between Claude Code and Copilot, and
  // the indicator is invisible in an IDE session — where much development
  // happens. The record layer is unaffected and complete on every surface.
  // ADR-001 §Runtime-Neutrality: expose the asymmetry, do not imply parity.
  settings.statusLine = {
    type: "command",
    command: anchored("npx tsx specorigin/scripts/statusline-route.ts"),
  };

  out.push({ runtime: "claude", relPath: settingsRel, content: JSON.stringify(settings, null, 2) + "\n" });

  // --- Copilot / VS Code agent mode: dedicated, wholly generated ----------
  // Format note: VS Code agent hooks use the SAME shape as .claude/settings.json
  // — { hooks: { <Event>: [ { type: "command", command } ] } } — not a list of
  // {name, event, command} objects. An earlier revision emitted the latter and
  // Copilot silently ignored the file: a wrong-shaped hook config is not an
  // error anywhere, it is simply never invoked.
  const copilotHooks = forRuntime("copilot");
  if (copilotHooks.length > 0) {
    const byEvent: Record<string, unknown[]> = {};
    for (const h of copilotHooks) {
      (byEvent[h.event] ??= []).push({ type: "command", command: anchored(h.command) });
    }
    out.push({
      runtime: "copilot",
      relPath: ".github/hooks/specorigin.json",
      content: JSON.stringify({ hooks: byEvent }, null, 2) + "\n",
    });
  }

  return out;
}

function synthesizeCopilotInstructions(
  artifacts: Artifact[],
  _cfg: BuildConfig,
  repoRoot: string,
): OutputFile | null {
  const preamblePath = join(repoRoot, "specorigin", "templates", "copilot-instructions-preamble.md");
  if (!existsSync(preamblePath)) {
    // Synthesis is opt-in by preamble presence. Projects (and fixtures) that
    // don't want the instructions file simply omit the template. The framework's
    // own preamble is protected by bootstrap-check, so accidental deletion in
    // the canonical tree is caught there — not silently dropped.
    return null;
  }
  let template = readFileSync(preamblePath, "utf-8");

  // ---- Planners table ----
  const planners = artifacts
    .filter(a => a.kind === "skill" && /^skills\/[a-z]+\/plan\/SKILL\.md$/.test(a.relPath.split(sep).join("/")))
    .map(a => {
      const name = (a.frontmatter.name as string | undefined) ?? a.relPath;
      const description = (a.frontmatter.description as string | undefined) ?? "";
      const scope = name.includes("/") ? name.split("/")[0] : name;
      return { name, description, skillFile: `skills/${scope}/plan/SKILL.md` };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const plannersTable = [
    "## Planners",
    "",
    "| Planner | Description | Skill file |",
    "| --- | --- | --- |",
    ...planners.map(p => `| \`${p.name}\` | ${p.description} | [\`${p.skillFile}\`](${p.skillFile}) |`),
  ].join("\n");

  // ---- Slash commands table ----
  const commands = artifacts
    .filter(a => a.kind === "command")
    .map(a => {
      const name = (a.frontmatter.name as string | undefined) ?? a.relPath.split(sep).pop()!.replace(/\.md$/, "");
      const description = (a.frontmatter.description as string | undefined) ?? "";
      const promptFile = `prompts/${name}.prompt.md`;
      return { name, description, promptFile };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const commandsTable = [
    "## Slash commands",
    "",
    "In **VS Code Agent Mode** these show up in the Copilot command palette — invoke with `/<name>`.",
    "",
    "In **Copilot CLI** the `/` syntax is reserved for built-in commands; custom slash commands",
    "are not yet supported upstream (see [github/copilot-cli#618](https://github.com/github/copilot-cli/issues/618)",
    "and [#1113](https://github.com/github/copilot-cli/issues/1113)). To invoke these workflows in",
    "Copilot CLI, ask Copilot to **follow the procedure** from the prompt file path — e.g., \"run the",
    "`spor:plan` workflow on `docs/specorigin/sources/...` — read `.github/prompts/spor:plan.prompt.md` and",
    "execute its steps.\" See the *Notes for Copilot CLI users* section below.",
    "",
    "| Command | Description | Prompt file |",
    "| --- | --- | --- |",
    ...commands.map(c => `| \`/${c.name}\` | ${c.description} | [\`${c.promptFile}\`](${c.promptFile}) |`),
  ].join("\n");

  // ---- Skills index by scope ----
  // Group skill artifacts by scope prefix (e.g., "re", "arch"). Count + brief.
  const skillsByScope = new Map<string, { name: string; description: string }[]>();
  for (const a of artifacts) {
    if (a.kind !== "skill") continue;
    // relPath: "skills/re/extract-requirements/SKILL.md" → scope "re"
    const parts = a.relPath.split(sep);
    if (parts.length < 3) continue;
    const scope = parts[1];
    const name = (a.frontmatter.name as string | undefined) ?? `${scope}/${parts[2]}`;
    const description = (a.frontmatter.description as string | undefined) ?? "";
    if (!skillsByScope.has(scope)) skillsByScope.set(scope, []);
    skillsByScope.get(scope)!.push({ name, description });
  }
  const scopes = Array.from(skillsByScope.keys()).sort();

  const skillsIndex = [
    "## Skills (by scope)",
    "",
    "Full one-line index lives in [`specorigin/skills/MANIFEST.md`](../specorigin/skills/MANIFEST.md).",
    "Skill bodies (read on demand when a planner references them) live at",
    "`.github/skills/<scope>/<name>/SKILL.md`.",
    "",
    "| Scope | Skills | Purpose |",
    "| --- | ---: | --- |",
    ...scopes.map(s => {
      const count = skillsByScope.get(s)!.length;
      const purpose = SCOPE_PURPOSE[s] ?? "—";
      return `| \`${s}/\` | ${count} | ${purpose} |`;
    }),
  ].join("\n");

  // ---- Substitute placeholders ----
  template = template
    .replace("<!-- INJECT: planners-table -->", plannersTable)
    .replace("<!-- INJECT: slash-commands-table -->", commandsTable)
    .replace("<!-- INJECT: skills-index -->", skillsIndex);

  // Surface unsubstituted placeholders loudly — silent passthrough would
  // produce a stale instructions file with broken markers.
  const leftover = template.match(/<!-- INJECT:[^>]+-->/);
  if (leftover) {
    throw new Error(`copilot-instructions preamble has unsubstituted placeholder: ${leftover[0]}`);
  }

  return {
    runtime: "copilot",
    relPath: ".github/copilot-instructions.md",
    content: template,
  };
}

// Hand-curated 1-line purpose per scope. Keep in sync with planner descriptions
// in `specorigin/skills/MANIFEST.md` when scopes are added or repurposed.
const SCOPE_PURPOSE: Record<string, string> = {
  re: "Requirements engineering — extract, validate, score, derive BUCs",
  arch: "Architecture — components, contracts, data model, ADRs, fitness specs",
  sec: "Security — design review, threat model, secret scan, SAST/SCA wrappers",
  dev: "Development — task decomposition, coding policies, code emission",
  qa: "Quality assurance — test plan, acceptance criteria, test cases, test emission",
  ux: "User experience — personas, journeys, wireframes, a11y review",
  pm: "Project management — charter, schedule, risk register, status reports",
  integration: "Integration layer — push artifacts to GitHub / Jira / Confluence",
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

  const source = resolve(values.source ?? "specorigin");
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

  // Synthesis pass — emit Copilot's repo-wide instructions file from the
  // full artifact set. Runs after per-artifact transforms because it needs
  // every planner/command/skill in scope. Returns null when the project
  // does not ship a preamble template (e.g., the hello-world fixture), in
  // which case synthesis is skipped.
  const copilotInstructions = synthesizeCopilotInstructions(artifacts, cfg, repoRoot);
  if (copilotInstructions) {
    if (emit(copilotInstructions, repoRoot, values.check, values.verbose)) changedAny = true;
    emitted += 1;
  }

  // Hook synthesis — canonical hooks.yaml into each runtime's hook surface.
  for (const hookFile of synthesizeHooks(source, repoRoot)) {
    if (emit(hookFile, repoRoot, values.check, values.verbose)) changedAny = true;
    emitted += 1;
  }

  if (values.check) {
    if (changedAny) {
      process.stderr.write(
        "ERROR: generated artifacts are out of sync with specorigin/.\n" +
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
