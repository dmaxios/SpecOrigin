#!/usr/bin/env node
/**
 * Three-roots resolver (ADR-010 D1/D2).
 *
 * Resolves the framework root, workspace root, and data-root placement map
 * for a given start directory:
 *
 *   1. Walk up from the start dir looking for the target anchor
 *      `.specorigin/project.yaml` (git-style discovery). Found → mode
 *      "anchored": the anchor's directory is the workspace root; the
 *      placement map nests inside it per ADR-010 D2 (declaration + audit at
 *      the anchor root, variable state under state/, human artifacts under
 *      docs/specorigin/).
 *   2. No anchor → legacy embedded fallback: `specorigin/configs/project.yaml`
 *      at the framework root (the repo this script lives in). Mode
 *      "embedded": all three roots coincide; data paths derive from the
 *      legacy `data_root`/`data_subdirs` conventions.
 *
 * The framework root is always the repo containing this script — the
 * framework is the tool, never discovered.
 *
 * Usage:
 *   npx tsx specorigin/scripts/resolve-roots.ts [start-dir]
 *
 * Prints the resolution as JSON on stdout. Exit 0 on success, 1 when no
 * anchor and no legacy config is found, 2 on invocation error.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");

// The canonical dir name is an architectural constant (never configurable).
export const CANONICAL_DIR = join(FRAMEWORK_ROOT, "specorigin");

// Central placement declaration (configs/paths.yaml) — THE single place
// layout defaults change. Hardcoded fallback keeps stripped installs working.
type TokenMap = Record<string, string>;
function placementDefaults(mode: "anchored" | "embedded"): TokenMap {
  const fallback: Record<string, TokenMap> = {
    anchored: { "runs-root": ".specorigin/state/runs", "archive-dir": ".specorigin/state/archive", "audit-dir": ".specorigin/audit", "artifacts-dir": "docs/specorigin", "sources-dir": "docs/specorigin/sources" },
    embedded: { "runs-root": "spor/runs", "archive-dir": "spor/archive", "audit-dir": "spor/audit", "artifacts-dir": "spor/artifacts", "sources-dir": "spor/sources" },
  };
  try {
    const doc = yaml.load(readFileSync(join(FRAMEWORK_ROOT, "specorigin", "configs", "paths.yaml"), "utf-8")) as { tokens?: Record<string, TokenMap> };
    return { ...fallback[mode], ...(doc?.tokens?.[mode] ?? {}) };
  } catch {
    return fallback[mode];
  }
}

export interface RootsResolution {
  mode: "anchored" | "embedded";
  framework_root: string;
  workspace_root: string;
  anchor: string | null;          // .specorigin dir (anchored) or null
  declaration: string;            // project.yaml path in effect
  audit: string;
  state_runs: string;
  state_archive: string;
  docs_artifacts: string;
  docs_sources: string;
  framework: { version: string | null; root_hash: string | null };
}

function frameworkIdentity(): { version: string | null; root_hash: string | null } {
  let version: string | null = null;
  let root_hash: string | null = null;
  try {
    version = (JSON.parse(readFileSync(join(FRAMEWORK_ROOT, "package.json"), "utf-8")) as { version?: string }).version ?? null;
  } catch { /* absent in stripped installs */ }
  try {
    root_hash = (JSON.parse(readFileSync(join(FRAMEWORK_ROOT, "specorigin", "bootstrap.lock.json"), "utf-8")) as { framework_root_hash?: string }).framework_root_hash ?? null;
  } catch { /* lock absent */ }
  return { version, root_hash };
}

/** Walk up from startDir to filesystem root looking for .specorigin/project.yaml. */
export function findAnchor(startDir: string): string | null {
  let dir = resolve(startDir);
  for (;;) {
    const candidate = join(dir, ".specorigin", "project.yaml");
    if (existsSync(candidate)) return join(dir, ".specorigin");
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function resolveRoots(startDir: string): RootsResolution | null {
  const fw = frameworkIdentity();
  const anchor = findAnchor(startDir);
  if (anchor) {
    const workspace = dirname(anchor);
    const t = placementDefaults("anchored");
    return {
      mode: "anchored",
      framework_root: FRAMEWORK_ROOT,
      workspace_root: workspace,
      anchor,
      declaration: join(anchor, "project.yaml"),
      audit: join(workspace, t["audit-dir"]),
      state_runs: join(workspace, t["runs-root"]),
      state_archive: join(workspace, t["archive-dir"]),
      docs_artifacts: join(workspace, t["artifacts-dir"]),
      docs_sources: join(workspace, t["sources-dir"]),
      framework: fw,
    };
  }

  // Legacy embedded fallback: framework repo is the workspace.
  const legacy = join(FRAMEWORK_ROOT, "specorigin", "configs", "project.yaml");
  if (!existsSync(legacy)) return null;
  const cfg = (yaml.load(readFileSync(legacy, "utf-8")) ?? {}) as {
    data_root?: string;
    data_subdirs?: Record<string, string>;
  };
  const dataRoot = join(FRAMEWORK_ROOT, cfg.data_root ?? "spor");
  const sub = (k: string, d: string) => join(dataRoot, cfg.data_subdirs?.[k] ?? d);
  return {
    mode: "embedded",
    framework_root: FRAMEWORK_ROOT,
    workspace_root: FRAMEWORK_ROOT,
    anchor: null,
    declaration: legacy,
    audit: sub("audit", "audit"),
    state_runs: sub("runs", "runs"),
    state_archive: sub("archive", "archive"),
    docs_artifacts: sub("artifacts", "artifacts"),
    docs_sources: sub("sources", "sources"),
    framework: fw,
  };
}

function main(): number {
  const startDir = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
  if (!existsSync(startDir)) {
    process.stderr.write(`ERROR: start dir not found: ${startDir}\n`);
    return 2;
  }
  const roots = resolveRoots(startDir);
  if (!roots) {
    process.stderr.write("ERROR: no .specorigin/ anchor found (walk-up) and no legacy embedded config — run bootstrap-anchor.ts to create one (requires explicit consent).\n");
    return 1;
  }
  process.stdout.write(JSON.stringify(roots, null, 2) + "\n");
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  (process.argv[1] ?? "").endsWith("resolve-roots.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
