#!/usr/bin/env node
/**
 * Auto-sync `.specorigin/` to runtime targets on file change.
 *
 * Polling-based watcher (no fsevents/inotify dependency). Polls every
 * `--interval` seconds for mtime changes under the source tree; on any change,
 * re-runs `specorigin build`.
 *
 * Usage:
 *   npx tsx .specorigin/scripts/watch.ts [--source DIR] [--interval SECONDS]
 */
import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { join, resolve, relative, sep } from "node:path";
import { parseArgs } from "node:util";
import { glob } from "glob";

interface Snapshot {
  [path: string]: number; // mtime in ms
}

async function snapshot(source: string): Promise<Snapshot> {
  const snap: Snapshot = {};
  const files = await glob("**/*", { cwd: source, dot: false, nodir: true });
  for (const f of files) {
    if (relative(source, join(source, f)).split(sep).some(p => p.startsWith("."))) continue;
    const abs = join(source, f);
    try {
      snap[abs] = statSync(abs).mtimeMs;
    } catch {
      // file vanished between glob and stat; ignore
    }
  }
  return snap;
}

function snapshotsEqual(a: Snapshot, b: Snapshot): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const k of aKeys) if (a[k] !== b[k]) return false;
  return true;
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      source: { type: "string" },
      interval: { type: "string" },
    },
  });

  const source = resolve(values.source ?? ".specorigin");
  const intervalMs = Math.round(Number(values.interval ?? 0.5) * 1000);

  const buildScript = join(source, "scripts", "build.ts");
  process.stderr.write(`watching ${source} (interval ${intervalMs}ms) — Ctrl-C to stop\n`);

  // Initial build.
  spawnSync("npx", ["tsx", buildScript, "--source", source], { stdio: "inherit" });

  let last = await snapshot(source);

  // Loop.
  await new Promise<void>(_resolve => {
    const tick = async () => {
      const current = await snapshot(source);
      if (!snapshotsEqual(current, last)) {
        process.stderr.write("change detected — rebuilding\n");
        spawnSync("npx", ["tsx", buildScript, "--source", source], { stdio: "inherit" });
        last = current;
      }
      setTimeout(tick, intervalMs);
    };
    setTimeout(tick, intervalMs);
    // Promise never resolves; runs until Ctrl-C.
  });

  return 0;
}

main().then(rc => process.exit(rc));
