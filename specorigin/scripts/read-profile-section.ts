#!/usr/bin/env node
/**
 * Read a single skill-scoped defaults slice from a merged effective profile.
 *
 * Skills that consume profile defaults (`dev/coding-standard`,
 * `dev/dependency-policy`, `pm/charter` et al.) only need their own
 * `defaults.<scope>.<this-skill>.*` subsection, not the entire merged
 * profile (which can be several hundred lines once industry + tech +
 * delivery axes are composed). This helper extracts that slice cheaply.
 *
 * Per assessment §3.3.7 + §3.4.5: caps per-skill profile-load tokens to
 * the slice the skill actually uses.
 *
 * Usage as a library:
 *
 *   import { readProfileSection } from "./specorigin/scripts/read-profile-section";
 *   const slice = readProfileSection(
 *     ".specorigin/state/runs/<run-id>/_context/tech-profile-effective.json",
 *     "dev.coding-standard",
 *   );
 *   if (slice) { ... }  // skill-specific shape; null when no defaults exist
 *
 * Usage as a CLI (debugging):
 *
 *   npx tsx specorigin/scripts/read-profile-section.ts \
 *       .specorigin/state/runs/<run-id>/_context/tech-profile-effective.json \
 *       dev.coding-standard
 */
import { existsSync, readFileSync } from "node:fs";

/**
 * Returns the `defaults.<skillId>` object from a merged effective-profile JSON,
 * or `null` when the profile has no defaults for that skill.
 *
 * `skillId` format: `<scope>.<skill>` (e.g. `dev.coding-standard`, `pm.charter`).
 */
export function readProfileSection(
  profilePath: string,
  skillId: string,
): Record<string, unknown> | null {
  if (!existsSync(profilePath)) {
    throw new Error(`profile not found at ${profilePath}`);
  }
  // ADR-018 D2 (T5a): `defaults` lives in a Tier-3 sidecar beside the Tier-1
  // effective profile, so it is not resident in every model call. Prefer the
  // sidecar; fall back to the effective file for profiles written before the
  // split (and for any caller passing an unsplit profile directly).
  const sidecar = profilePath.replace(/\.json$/, "-defaults.json");
  const source = existsSync(sidecar) ? sidecar : profilePath;
  const profile = JSON.parse(readFileSync(source, "utf-8")) as {
    defaults?: Record<string, Record<string, unknown>>;
  };
  return profile.defaults?.[skillId] ?? null;
}

/**
 * Convenience: read sections from multiple profile axes and return the merged
 * slice (per-axis last-write-wins; pass profiles in resolution order:
 * industry → tech → delivery, so delivery-axis values override industry/tech).
 *
 * Each axis path may be `null` (e.g. when no delivery profile is pinned); skipped.
 */
export function readMergedSections(
  paths: Array<string | null>,
  skillId: string,
): Record<string, unknown> {
  let merged: Record<string, unknown> = {};
  for (const p of paths) {
    if (p === null) continue;
    const slice = readProfileSection(p, skillId);
    if (slice) merged = { ...merged, ...slice };
  }
  return merged;
}

// --------------------------------------------------------------------------
// CLI
// --------------------------------------------------------------------------

function main(args: string[]): number {
  if (args.length < 2) {
    process.stderr.write(
      "usage: read-profile-section.ts <profile-path> <skill-id>\n" +
        "  e.g. read-profile-section.ts .specorigin/state/runs/.../tech-profile-effective.json dev.coding-standard\n",
    );
    return 2;
  }
  const [profilePath, skillId] = args;
  try {
    const slice = readProfileSection(profilePath, skillId);
    if (slice === null) {
      process.stdout.write("null\n");
    } else {
      process.stdout.write(JSON.stringify(slice, null, 2) + "\n");
    }
    return 0;
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    return 1;
  }
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("read-profile-section.ts");
if (isMain) {
  process.exit(main(process.argv.slice(2)));
}
