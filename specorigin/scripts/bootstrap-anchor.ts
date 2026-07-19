#!/usr/bin/env node
/**
 * Create the `.specorigin/` target anchor in a (separated) target project
 * (ADR-010 D2).
 *
 * Consent-gated by design: creating files in a target one was asked to
 * *analyze* is a write, and writes get consent. Without `--yes` this script
 * refuses and creates NOTHING — the orchestrator surfaces the offer to the
 * user; only an explicit approval re-invokes with the flag.
 *
 * Layout created (placement map, ADR-010 D2):
 *   <target>/.specorigin/project.yaml     — declaration incl. framework pin
 *   <target>/.specorigin/audit/           — WORM evidence (committed)
 *   <target>/.specorigin/state/runs/      — gitignored working state
 *   <target>/.specorigin/state/archive/
 *   <target>/.specorigin/.gitignore       — the one ignore line (state/runs/)
 *   <target>/docs/specorigin/sources/     — human-facing artifact tree
 *
 * The framework pin records which framework bootstrapped the anchor
 * (version + bootstrap-lock root hash) — the declaration-side counterpart
 * of RunLock.framework_ref, consumed by upgrade/compat checks.
 *
 * Usage:
 *   npx tsx specorigin/scripts/bootstrap-anchor.ts <target-dir> --yes
 *
 * Exit 0 created; 1 refused (no --yes) or target missing; 2 usage;
 * 3 anchor already exists (nothing touched).
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");

function main(): number {
  const args = process.argv.slice(2);
  const yes = args.includes("--yes");
  const target = args.filter(a => a !== "--yes")[0];
  if (!target) {
    process.stderr.write("usage: bootstrap-anchor.ts <target-dir> --yes\n");
    return 2;
  }
  const targetDir = resolve(target);
  if (!existsSync(targetDir)) {
    process.stderr.write(`ERROR: target dir not found: ${targetDir}\n`);
    return 1;
  }
  const anchor = join(targetDir, ".specorigin");
  if (existsSync(join(anchor, "project.yaml"))) {
    process.stderr.write(`anchor already exists: ${join(anchor, "project.yaml")} — nothing touched\n`);
    return 3;
  }
  if (!yes) {
    process.stderr.write(
      `REFUSED: would create ${anchor} in the target, but no --yes consent flag was given.\n` +
        "Creating files in a target is a write; re-invoke with --yes after explicit user approval (ADR-010 D2).\n",
    );
    return 1;
  }

  let version: string | null = null;
  let rootHash: string | null = null;
  try {
    version = (JSON.parse(readFileSync(join(FRAMEWORK_ROOT, "package.json"), "utf-8")) as { version?: string }).version ?? null;
  } catch { /* ok */ }
  try {
    rootHash = (JSON.parse(readFileSync(join(FRAMEWORK_ROOT, "specorigin", "bootstrap.lock.json"), "utf-8")) as { framework_root_hash?: string }).framework_root_hash ?? null;
  } catch { /* ok */ }

  mkdirSync(join(anchor, "audit"), { recursive: true });
  mkdirSync(join(anchor, "state", "runs"), { recursive: true });
  mkdirSync(join(anchor, "state", "archive"), { recursive: true });
  mkdirSync(join(targetDir, "docs", "specorigin", "sources"), { recursive: true });

  const projectYaml = [
    "# SpecOrigin target anchor — declaration (ADR-010 D2).",
    "# Machine-facing state lives under state/ (safe to wipe); audit/ is",
    "# append-only WORM evidence (never wiped); human-facing artifacts land",
    "# under docs/specorigin/.",
    'version: "1"',
    "",
    "project:",
    `  name: ${basename(targetDir).toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^[^a-z]+/, "") || "project"}`,
    "",
    "# Framework pin — which framework bootstrapped this anchor. The",
    "# declaration-side counterpart of RunLock.framework_ref.",
    "framework:",
    `  version: ${version ? `"${version}"` : "null"}`,
    `  root_hash: ${rootHash ? `"${rootHash}"` : "null"}`,
    "",
  ].join("\n");
  writeFileSync(join(anchor, "project.yaml"), projectYaml);
  writeFileSync(join(anchor, ".gitignore"), "state/runs/\n");
  writeFileSync(join(anchor, "audit", ".gitkeep"), "");
  writeFileSync(join(anchor, "state", "archive", ".gitkeep"), "");

  process.stdout.write(`created anchor: ${anchor}\n  framework pin: version=${version ?? "?"} root_hash=${rootHash?.slice(0, 12) ?? "?"}…\n`);
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  (process.argv[1] ?? "").endsWith("bootstrap-anchor.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
