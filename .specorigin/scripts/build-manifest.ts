#!/usr/bin/env node
/**
 * Generate .specorigin/skills/MANIFEST.md from the on-disk tree.
 *
 * Walks `.specorigin/planners/*.planner.md` and `.specorigin/skills/<scope>/<skill>/SKILL.md`,
 * parses the frontmatter (`name`, `description`), looks up status from the
 * sidecar `.specorigin/configs/skill-statuses.yaml`, and emits a structured
 * MANIFEST.md matching the format the meta-orchestrator + planners read.
 *
 * Per ADR-005 §Implementation notes, this script also emits per-scope manifest
 * slices at `.specorigin/skills/<scope>/MANIFEST.md` so scope-planners can
 * cache their slice at Tier 2 of the prompt-cache strategy.
 *
 * Usage:
 *   npx tsx .specorigin/scripts/build-manifest.ts            # emit
 *   npx tsx .specorigin/scripts/build-manifest.ts --check    # CI gate
 *
 * Per assessment §7.4: MANIFEST.md generation is the planned model; hand-edit
 * is no longer the steady state. CI lint becomes a regression guard for the
 * generator, not the source of truth.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import yaml from "js-yaml";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SKILLS_ROOT = join(REPO_ROOT, ".specorigin", "skills");
const PLANNERS_ROOT = join(REPO_ROOT, ".specorigin", "planners");
const STATUSES_PATH = join(REPO_ROOT, ".specorigin", "configs", "skill-statuses.yaml");
const CROSS_SCOPE_MANIFEST = join(SKILLS_ROOT, "MANIFEST.md");

const SCOPES = ["re", "arch", "sec", "dev", "qa", "ux", "pm"] as const;
type Scope = (typeof SCOPES)[number];

const SCOPE_TITLES: Record<Scope, string> = {
  re: "requirements engineering",
  arch: "architecture",
  sec: "security",
  dev: "development",
  qa: "quality assurance",
  ux: "user experience",
  pm: "project management",
};

interface Entry {
  name: string;
  description: string;
  status: string;
}

interface Frontmatter {
  name?: string;
  description?: string;
  [key: string]: unknown;
}

function parseFrontmatter(content: string): Frontmatter {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const doc = yaml.load(match[1]);
  return (typeof doc === "object" && doc !== null ? doc : {}) as Frontmatter;
}

function loadStatuses(): Record<string, string> {
  if (!existsSync(STATUSES_PATH)) {
    throw new Error(`skill-statuses.yaml not found at ${STATUSES_PATH}`);
  }
  const doc = yaml.load(readFileSync(STATUSES_PATH, "utf-8"));
  if (typeof doc !== "object" || doc === null) {
    throw new Error(`skill-statuses.yaml is not a mapping`);
  }
  return doc as Record<string, string>;
}

function loadEntry(absPath: string, expectedName?: string): Entry | null {
  const fm = parseFrontmatter(readFileSync(absPath, "utf-8"));
  if (!fm.name || !fm.description) {
    process.stderr.write(`  WARN: ${absPath} missing name or description in frontmatter\n`);
    return null;
  }
  if (expectedName && fm.name !== expectedName) {
    process.stderr.write(
      `  WARN: ${absPath} has frontmatter name '${fm.name}' but expected '${expectedName}'\n`,
    );
  }
  return { name: fm.name, description: fm.description, status: "" };
}

function loadAllEntries(statuses: Record<string, string>): { planners: Entry[]; skills: Map<Scope, Entry[]> } {
  const planners: Entry[] = [];
  const skills = new Map<Scope, Entry[]>();
  for (const scope of SCOPES) skills.set(scope, []);

  // Planners: .specorigin/planners/<scope>.planner.md
  for (const scope of SCOPES) {
    const p = join(PLANNERS_ROOT, `${scope}.planner.md`);
    if (existsSync(p)) {
      const e = loadEntry(p, `${scope}/planner`);
      if (e) {
        e.status = statuses[e.name] ?? "?";
        planners.push(e);
      }
    }
  }

  // Skills: .specorigin/skills/<scope>/<skill>/SKILL.md
  const skillPaths = glob.sync(join(SKILLS_ROOT, "*", "*", "SKILL.md"));
  for (const p of skillPaths) {
    const rel = p.slice(SKILLS_ROOT.length + 1);
    const scope = rel.split("/")[0] as Scope;
    if (!SCOPES.includes(scope)) continue;
    const e = loadEntry(p);
    if (e) {
      e.status = statuses[e.name] ?? "?";
      skills.get(scope)!.push(e);
    }
  }

  // Sort skills alphabetically by name within each scope for stable output.
  for (const scope of SCOPES) {
    skills.get(scope)!.sort((a, b) => a.name.localeCompare(b.name));
  }
  return { planners, skills };
}

// --------------------------------------------------------------------------
// Output rendering
// --------------------------------------------------------------------------

function renderTable(headers: string[], rows: string[][]): string {
  if (rows.length === 0) return "";
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map(r => r[i].length)));
  const pad = (s: string, w: number) => s + " ".repeat(w - s.length);
  const line = (cells: string[]) =>
    `| ${cells.map((c, i) => pad(c, widths[i])).join(" | ")} |`;
  const sep = `| ${widths.map(w => "-".repeat(w)).join(" | ")} |`;
  return [line(headers), sep, ...rows.map(line)].join("\n");
}

function renderCrossScopeManifest(planners: Entry[], skills: Map<Scope, Entry[]>): string {
  const plannerRows = planners.map(p => [`\`${p.name}\``, p.description, p.status]);
  const skillRowsByScope = new Map<Scope, string[][]>();
  for (const scope of SCOPES) {
    const rows = skills.get(scope)!.map(e => [`\`${e.name}\``, e.description, e.status]);
    skillRowsByScope.set(scope, rows);
  }

  let out = "# SpecOrigin cross-scope manifest\n\n";
  out += "The meta-orchestrator and scope-planners read this file to discover what is available without pre-loading every planner spec or SKILL.md body. **Name + one-line description per entry.** Detailed bodies are loaded only when needed.\n\n";
  out += "The manifest is the lightweight discovery surface; chaining logic lives in planners, not here.\n\n";
  out += "**Per-scope slices:** for prompt-cache Tier 2 reuse (per [ADR-005](../../docs/decisions/ADR-005-prompt-cache-strategy.md)), per-scope slice manifests live at `.specorigin/skills/<scope>/MANIFEST.md`. Each scope-planner reads its own slice rather than this cross-scope index.\n\n";
  out += "**Profiles:** customization artifacts for industry + technology + delivery axes are catalogued in [`profiles/MANIFEST.md`](../profiles/MANIFEST.md). Planners read project pinning from `.specorigin/configs/project.yaml` and inject `parameters.industry_profile_path` / `parameters.tech_profile_path` / `parameters.delivery_profile_path` into actions whose skills declare profile sensitivity.\n\n";
  out += "## Planners\n\n";
  out += renderTable(["Planner", "Description", "Status"], plannerRows);
  out += "\n\n## Skills\n\n";
  for (const scope of SCOPES) {
    const rows = skillRowsByScope.get(scope)!;
    if (rows.length === 0) continue;
    out += `### \`${scope}/\` — ${SCOPE_TITLES[scope]}\n\n`;
    out += renderTable(["Skill", "Description", "Status"], rows);
    out += "\n\n";
  }
  out += "## Update protocol\n\n";
  out += "- **Generated.** This file is emitted by `.specorigin/scripts/build-manifest.ts` from each SKILL.md / planner.md frontmatter plus statuses sidecar `.specorigin/configs/skill-statuses.yaml`. Hand-editing is detected by `npm run build:check` and fails CI.\n";
  out += "- Adding a skill/planner: author the SKILL.md/planner.md, register its status in `skill-statuses.yaml`, run `npm run build` (or specifically `npm run build:manifest`).\n";
  out += "- Status values: SDLC scope version — `vN` (live), `vN.M` (incremental addition within version N), `vN (stub)` (placeholder authored, real content in flight), `vN (planned)` (scope identified, authoring deferred), `vN (deferred)`, or `superseded by <ref>`. The clean-room project-plan phases (0–6) are tracked separately in [README.md](../../README.md) and ADR-001 — they're not used in this manifest's status field.\n";
  return out;
}

function renderScopeSlice(scope: Scope, planner: Entry | undefined, skills: Entry[]): string {
  let out = `# \`${scope}/\` scope manifest (slice)\n\n`;
  out += `This is the **scope slice** of the cross-scope manifest, emitted by \`.specorigin/scripts/build-manifest.ts\` for prompt-cache Tier 2 reuse (per [ADR-005](../../../docs/decisions/ADR-005-prompt-cache-strategy.md)). The \`${scope}/planner\` reads this slice rather than the full cross-scope MANIFEST so its Tier 2 cache prefix stays compact and stable across consultations.\n\n`;
  if (planner) {
    out += "## Planner\n\n";
    out += renderTable(
      ["Planner", "Description", "Status"],
      [[`\`${planner.name}\``, planner.description, planner.status]],
    );
    out += "\n\n";
  }
  out += `## \`${scope}/\` skills\n\n`;
  out += renderTable(
    ["Skill", "Description", "Status"],
    skills.map(e => [`\`${e.name}\``, e.description, e.status]),
  );
  out += "\n\n";
  out += "## Update protocol\n\n";
  out += "Generated from each SKILL.md / planner.md frontmatter + `.specorigin/configs/skill-statuses.yaml`. See the cross-scope [`MANIFEST.md`](../MANIFEST.md) for the update workflow.\n";
  return out;
}

// --------------------------------------------------------------------------
// Main
// --------------------------------------------------------------------------

function main(args: string[]): number {
  const check = args.includes("--check");
  const statuses = loadStatuses();
  const { planners, skills } = loadAllEntries(statuses);

  const outputs: { path: string; content: string }[] = [];

  // Cross-scope manifest
  outputs.push({
    path: CROSS_SCOPE_MANIFEST,
    content: renderCrossScopeManifest(planners, skills),
  });

  // Per-scope slices
  for (const scope of SCOPES) {
    const scopeSkills = skills.get(scope)!;
    if (scopeSkills.length === 0) continue;
    const planner = planners.find(p => p.name === `${scope}/planner`);
    const path = join(SKILLS_ROOT, scope, "MANIFEST.md");
    outputs.push({
      path,
      content: renderScopeSlice(scope, planner, scopeSkills),
    });
  }

  // Emit (or check).
  let drift = 0;
  for (const { path, content } of outputs) {
    const existing = existsSync(path) ? readFileSync(path, "utf-8") : "";
    if (existing !== content) {
      drift += 1;
      if (check) {
        process.stderr.write(`  drift: ${path.slice(REPO_ROOT.length + 1)}\n`);
      } else {
        writeFileSync(path, content);
      }
    }
  }

  if (check) {
    if (drift > 0) {
      process.stderr.write(
        `\nERROR: ${drift} manifest file(s) drift from canonical sources. Run \`npm run build:manifest\` and commit.\n`,
      );
      return 1;
    }
    process.stderr.write(`manifest check OK (${outputs.length} file(s) verified)\n`);
    return 0;
  }
  process.stderr.write(`manifest generated (${outputs.length} file(s) emitted)\n`);
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("build-manifest.ts");
if (isMain) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
