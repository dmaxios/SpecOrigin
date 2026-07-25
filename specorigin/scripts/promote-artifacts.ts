#!/usr/bin/env node
/**
 * Promote an accepted run artifact into the human-facing docs tree
 * (ADR-010 D7) — the deterministic half of the JUDGE act.
 *
 * Doctrine:
 *   - ZERO content transformation. The promoted file is a byte-identical
 *     copy of the run artifact (verified by SHA-256 before/after); anything
 *     else breaks the attestation chain. Rendering/assembly is the render-*
 *     bridge skills' job, before JUDGE.
 *   - Superseded versions are archived (state/archive/), never overwritten.
 *   - Provenance travels: a sidecar `<name>.provenance.json` records the
 *     run id, source path, sha256, and the run-lock root hash when present.
 *   - Every promotion appends one record to the audit ledger
 *     (audit/promotion-log.jsonl) — evidence, not state.
 *   - Selecting WHAT to promote is the user's JUDGE decision; this script
 *     only executes it.
 *
 * Destination resolution: --dest <rel-dir> wins; otherwise the producing
 * skill's `promotes_to:` frontmatter (looked up from the framework root by
 * the <scope>/<skill> segments of the artifact path).
 *
 * Usage:
 *   npx tsx specorigin/scripts/promote-artifacts.ts <artifact-path> [--dest <rel-dir>] [--run-id <id>]
 *
 * Exit 0 promoted; 1 error; 2 usage.
 */
import { createHash } from "node:crypto";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveRoots } from "./resolve-roots";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");

function sha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

function frontmatterField(skillPath: string, field: string): string | null {
  if (!existsSync(skillPath)) return null;
  const text = readFileSync(skillPath, "utf-8");
  const m = /^---\s*\n([\s\S]*?)\n---/.exec(text);
  if (!m) return null;
  const line = new RegExp(`^${field}:\\s*(.+)$`, "m").exec(m[1]);
  return line ? line[1].trim() : null;
}

function main(): number {
  const args = process.argv.slice(2);
  const destFlag = args.indexOf("--dest");
  const dest = destFlag >= 0 ? args[destFlag + 1] : null;
  const runIdFlag = args.indexOf("--run-id");
  let runId = runIdFlag >= 0 ? args[runIdFlag + 1] : null;
  const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--dest" && args[i - 1] !== "--run-id");
  if (positional.length !== 1) {
    process.stderr.write("usage: promote-artifacts.ts <artifact-path> [--dest <rel-dir>] [--run-id <id>]\n");
    return 2;
  }
  const artifactPath = resolve(positional[0]);
  if (!existsSync(artifactPath)) {
    process.stderr.write(`ERROR: artifact not found: ${artifactPath}\n`);
    return 1;
  }

  const roots = resolveRoots(dirname(artifactPath));
  if (!roots) {
    process.stderr.write("ERROR: cannot resolve roots for the artifact (no anchor, no embedded config)\n");
    return 1;
  }

  // Locate the artifact inside the runs tree: <state_runs>/<run-id>/<scope>/<skill>/...
  const relFromRuns = relative(roots.state_runs, artifactPath);
  const segments = relFromRuns.split(sep);
  const insideRuns = !relFromRuns.startsWith("..") && segments.length >= 4;
  if (!runId && insideRuns) runId = segments[0];
  const scope = insideRuns ? segments[1] : null;
  const skill = insideRuns ? segments[2] : null;

  // Destination: --dest wins; else the producing skill's promotes_to.
  let destRel = dest;
  if (!destRel && scope && skill) {
    destRel = frontmatterField(
      join(FRAMEWORK_ROOT, "specorigin", "skills", scope, skill, "SKILL.md"),
      "promotes_to",
    );
  }
  if (!destRel) {
    process.stderr.write("ERROR: no destination — pass --dest or declare promotes_to: in the producing skill's frontmatter\n");
    return 2;
  }

  const content = readFileSync(artifactPath);
  const hash = sha256(content);
  // Scope-organized artifacts tree (<artifacts-dir>/<scope>/<promotes_to>/):
  // the scope comes from the run path; --dest is scope-local like promotes_to.
  const destDir = join(roots.docs_artifacts, scope ?? "", destRel);
  const destPath = join(destDir, basename(artifactPath));
  mkdirSync(destDir, { recursive: true });

  // Archive a differing predecessor — promotion supersedes, never overwrites.
  let archived: string | null = null;
  if (existsSync(destPath)) {
    const prev = readFileSync(destPath);
    const prevHash = sha256(prev);
    if (prevHash === hash) {
      process.stdout.write(`no-op: ${destPath} already holds identical content (sha256 ${hash.slice(0, 12)}…)\n`);
      return 0;
    }
    mkdirSync(roots.state_archive, { recursive: true });
    archived = join(roots.state_archive, `${basename(artifactPath)}.${prevHash.slice(0, 12)}`);
    renameSync(destPath, archived);
  }

  copyFileSync(artifactPath, destPath);
  const promotedHash = sha256(readFileSync(destPath));
  if (promotedHash !== hash) {
    process.stderr.write("FATAL: promoted bytes differ from source — aborting (attestation chain would break)\n");
    return 1;
  }

  // Run-lock binding when the run carries one.
  let runLockRootHash: string | null = null;
  if (runId) {
    const lockPath = join(roots.state_runs, runId, "run.lock.json");
    if (existsSync(lockPath)) {
      try {
        runLockRootHash = (JSON.parse(readFileSync(lockPath, "utf-8")) as { root_hash?: string }).root_hash ?? null;
      } catch { /* malformed lock — provenance stays null */ }
    }
  }

  const record = {
    schema_version: "1",
    promoted_at: new Date().toISOString(),
    run_id: runId,
    source: relative(roots.workspace_root, artifactPath),
    destination: relative(roots.workspace_root, destPath),
    sha256: hash,
    run_lock_root_hash: runLockRootHash,
    superseded_archived_to: archived ? relative(roots.workspace_root, archived) : null,
    framework: roots.framework,
  };
  writeFileSync(`${destPath}.provenance.json`, JSON.stringify(record, null, 2) + "\n");
  mkdirSync(roots.audit, { recursive: true });
  appendFileSync(join(roots.audit, "promotion-log.jsonl"), JSON.stringify(record) + "\n");

  process.stdout.write(
    `promoted: ${record.source} -> ${record.destination}\n` +
      `  sha256 ${hash.slice(0, 12)}…  lock ${runLockRootHash ? "bound" : "absent"}${archived ? `  superseded → ${record.superseded_archived_to}` : ""}\n`,
  );
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  (process.argv[1] ?? "").endsWith("promote-artifacts.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
