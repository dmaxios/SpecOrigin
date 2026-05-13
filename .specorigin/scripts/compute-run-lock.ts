#!/usr/bin/env node
/**
 * Compute or verify a run.lock.json for one SpecOrigin run.
 *
 * Two modes:
 *   compute  — given a partial lock (everything except root_hash), compute
 *              canonical JSON, hash with root_hash elided, write the
 *              finalized lock to disk.
 *   verify   — read a lock, recompute the root hash with root_hash elided,
 *              compare. Also verifies meta_orchestrator_hash matches the
 *              current meta body (warns if the meta has been edited since
 *              the run; the lock is still valid for the original meta).
 *
 * Usage:
 *   npx tsx .specorigin/scripts/compute-run-lock.ts compute <partial-lock.json> <output-lock.json>
 *   npx tsx .specorigin/scripts/compute-run-lock.ts verify  <lock.json>
 *
 * Authoritative reference: RunLock.schema.yaml + security assessment §1.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const META_PATH = join(REPO_ROOT, ".specorigin", "meta", "meta-orchestrator.md");
const SCHEMA_PATH = join(REPO_ROOT, ".specorigin", "schemas", "RunLock.schema.yaml");

interface RunLock {
  schema_version: string;
  run_id: string;
  started_at: string;
  finished_at: string;
  meta_orchestrator_hash: string;
  planner_outputs: unknown[];
  approval: unknown;
  artifacts: unknown[];
  root_hash?: string;
}

/**
 * Canonical JSON: deterministic key ordering, no whitespace, UTF-8.
 * Required so two writers (e.g. the meta and a verifier) produce
 * byte-identical input to SHA-256 for a given object.
 */
function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return "[" + value.map(canonicalJson).join(",") + "]";
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const parts: string[] = [];
  for (const k of keys) {
    parts.push(JSON.stringify(k) + ":" + canonicalJson(obj[k]));
  }
  return "{" + parts.join(",") + "}";
}

function sha256Hex(s: string): string {
  return createHash("sha256").update(s, "utf-8").digest("hex");
}

function loadSchemaValidator() {
  const schema = yaml.load(readFileSync(SCHEMA_PATH, "utf-8"));
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  return ajv.compile(schema as object);
}

function computeRootHash(lock: RunLock): string {
  const { root_hash: _omit, ...rest } = lock;
  void _omit;
  return sha256Hex(canonicalJson(rest));
}

function currentMetaHash(): string {
  return sha256Hex(readFileSync(META_PATH, "utf-8"));
}

function cmdCompute(partialPath: string, outPath: string): number {
  const partial = JSON.parse(readFileSync(partialPath, "utf-8")) as RunLock;
  if (!partial.meta_orchestrator_hash) {
    partial.meta_orchestrator_hash = currentMetaHash();
  }
  partial.root_hash = computeRootHash(partial);

  const validator = loadSchemaValidator();
  if (!validator(partial)) {
    process.stderr.write("ERROR: run.lock.json failed schema validation:\n");
    for (const e of validator.errors ?? []) {
      process.stderr.write(`  - ${e.instancePath || "/"}: ${e.message}\n`);
    }
    return 1;
  }

  writeFileSync(outPath, JSON.stringify(partial, null, 2) + "\n");
  process.stdout.write(`OK: wrote ${outPath} with root_hash=${partial.root_hash}\n`);
  return 0;
}

function cmdVerify(lockPath: string): number {
  const lock = JSON.parse(readFileSync(lockPath, "utf-8")) as RunLock;
  const recorded = lock.root_hash;
  if (!recorded) {
    process.stderr.write("ERROR: lock has no root_hash\n");
    return 1;
  }
  const recomputed = computeRootHash(lock);
  if (recorded !== recomputed) {
    process.stderr.write("FAIL: root_hash mismatch — lock has been tampered with or is corrupt\n");
    process.stderr.write(`  recorded:   ${recorded}\n`);
    process.stderr.write(`  recomputed: ${recomputed}\n`);
    return 1;
  }

  const validator = loadSchemaValidator();
  if (!validator(lock)) {
    process.stderr.write("FAIL: lock is schema-invalid:\n");
    for (const e of validator.errors ?? []) {
      process.stderr.write(`  - ${e.instancePath || "/"}: ${e.message}\n`);
    }
    return 1;
  }

  const liveMetaHash = currentMetaHash();
  const metaMatches = lock.meta_orchestrator_hash === liveMetaHash;

  process.stdout.write("PASS: run.lock.json root_hash verified\n");
  process.stdout.write(`  root_hash=${recorded}\n`);
  process.stdout.write(`  meta_orchestrator_hash=${lock.meta_orchestrator_hash}\n`);
  if (!metaMatches) {
    process.stdout.write("  NOTE: meta-orchestrator.md has been edited since this run — the lock is still valid for the original meta, but the framework has evolved.\n");
  }
  return 0;
}

function main(): number {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "compute" && rest.length === 2) return cmdCompute(rest[0], rest[1]);
  if (cmd === "verify" && rest.length === 1) return cmdVerify(rest[0]);
  process.stderr.write("usage:\n");
  process.stderr.write("  compute-run-lock.ts compute <partial-lock.json> <out.json>\n");
  process.stderr.write("  compute-run-lock.ts verify  <lock.json>\n");
  return 2;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("compute-run-lock.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
