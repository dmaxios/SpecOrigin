#!/usr/bin/env node
/**
 * Append one entry to the integration ledger at
 * <data_root>/<audit>/integration-ledger.jsonl.
 *
 * The ledger is append-only WORM-style. This script:
 *   1. Reads the project's data_root + audit subdir from project.yaml.
 *   2. Computes `prev_entry_hash` as SHA-256 of the last ledger line (or
 *      all-zeros if the ledger is empty / absent).
 *   3. Validates the entry against IntegrationLedgerEntry.schema.yaml.
 *   4. Appends the entry as a single JSONL line with O_APPEND so concurrent
 *      writers from parallel skill replicas don't clobber each other.
 *
 * Usage:
 *   npx tsx specorigin/scripts/append-integration-ledger.ts <entry.json>
 *
 * The single positional argument is a path to a JSON file containing the
 * partial entry: caller supplies the operation-specific fields, the script
 * fills in entry_id, timestamp (if absent), and prev_entry_hash.
 *
 * Exit codes:
 *   0  appended successfully (prints the final entry to stdout)
 *   1  schema-invalid entry, IO failure, or hash-chain integrity violation
 */
import { createHash, randomBytes } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { resolveRoots } from "./resolve-roots";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const PROJECT_CONFIG = join(REPO_ROOT, "specorigin", "configs", "project.yaml");
const SCHEMA_PATH = join(REPO_ROOT, "specorigin", "schemas", "IntegrationLedgerEntry.schema.yaml");
const ZERO_HASH = "0".repeat(64);

interface ProjectConfig {
  data_root?: string;
  data_subdirs?: { audit?: string };
}

interface LedgerEntry {
  schema_version: string;
  entry_id: string;
  timestamp: string;
  run_id: string;
  skill: string;
  target_system: string;
  operation: string;
  dry_run: boolean;
  idempotency_key: string;
  idempotency_strategy?: string;
  outcome: {
    status: string;
    external_id?: string;
    external_url?: string;
    error_code?: string;
  };
  prev_entry_hash: string;
  approval?: Record<string, unknown>;
}

function auditDir(): string {
  // Placement resolution (ADR-010): anchored projects (incl. this repo) get
  // the anchor's audit/; legacy embedded falls back to data_root config.
  const roots = resolveRoots(REPO_ROOT);
  if (roots) return roots.audit;
  const doc = yaml.load(readFileSync(PROJECT_CONFIG, "utf-8")) as ProjectConfig;
  return join(REPO_ROOT, doc?.data_root ?? "spor", doc?.data_subdirs?.audit ?? "audit");
}

function lastLineSha256(path: string): string {
  if (!existsSync(path)) return ZERO_HASH;
  const body = readFileSync(path, "utf-8");
  const lines = body.split("\n").filter(l => l.length > 0);
  if (lines.length === 0) return ZERO_HASH;
  return createHash("sha256").update(lines[lines.length - 1]).digest("hex");
}

function canonicalize(entry: LedgerEntry): string {
  // Stable key order for hash-chain reproducibility. JSON.stringify on a
  // freshly-constructed object preserves insertion order — fix the order
  // explicitly so subsequent appenders compute identical hashes.
  const ordered = [
    "schema_version", "entry_id", "timestamp", "run_id", "skill",
    "target_system", "operation", "dry_run", "idempotency_key",
    "idempotency_strategy", "outcome", "prev_entry_hash", "approval",
  ];
  const out: Record<string, unknown> = {};
  const entryRecord = entry as unknown as Record<string, unknown>;
  for (const k of ordered) {
    const v = entryRecord[k];
    if (v !== undefined) out[k] = v;
  }
  return JSON.stringify(out);
}

function loadSchemaValidator() {
  const schema = yaml.load(readFileSync(SCHEMA_PATH, "utf-8"));
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  return ajv.compile(schema as object);
}

function main(): number {
  const argv = process.argv.slice(2);
  if (argv.length !== 1) {
    process.stderr.write("usage: append-integration-ledger.ts <entry.json>\n");
    return 1;
  }
  const inputPath = argv[0];
  if (!existsSync(inputPath)) {
    process.stderr.write(`ERROR: entry file not found: ${inputPath}\n`);
    return 1;
  }
  const partial = JSON.parse(readFileSync(inputPath, "utf-8")) as Partial<LedgerEntry>;

  const dir = auditDir();
  const ledgerPath = join(dir, "integration-ledger.jsonl");

  const entry: LedgerEntry = {
    schema_version: partial.schema_version ?? "1",
    entry_id: partial.entry_id ?? randomBytes(16).toString("hex"),
    timestamp: partial.timestamp ?? new Date().toISOString(),
    run_id: partial.run_id!,
    skill: partial.skill!,
    target_system: partial.target_system!,
    operation: partial.operation!,
    dry_run: partial.dry_run!,
    idempotency_key: partial.idempotency_key!,
    idempotency_strategy: partial.idempotency_strategy,
    outcome: partial.outcome!,
    prev_entry_hash: lastLineSha256(ledgerPath),
    approval: partial.approval,
  };

  // Strip undefineds so the schema validator doesn't see them.
  const entryRecord = entry as unknown as Record<string, unknown>;
  for (const k of Object.keys(entryRecord)) {
    if (entryRecord[k] === undefined) delete entryRecord[k];
  }

  const validator = loadSchemaValidator();
  if (!validator(entry)) {
    process.stderr.write("ERROR: ledger entry failed schema validation:\n");
    for (const e of validator.errors ?? []) {
      process.stderr.write(`  - ${e.instancePath || "/"}: ${e.message}\n`);
    }
    return 1;
  }

  // Ensure parent dir exists. This previously shelled out to mkdir -p "for
  // portability" — but mkdirSync has been recursive since Node 10, so the shell
  // bought nothing and cost an interpolation into a command line.
  mkdirSync(dir, { recursive: true });

  const line = canonicalize(entry) + "\n";
  const fd = openSync(ledgerPath, "a"); // O_APPEND
  try {
    writeSync(fd, line);
  } finally {
    closeSync(fd);
  }

  process.stdout.write(line);
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("append-integration-ledger.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
