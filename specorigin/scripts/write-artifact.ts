#!/usr/bin/env node
/**
 * Central artifact-write choke-point (ADR-008 Phase 2 direction; WP3.5).
 *
 * Turns three post-hoc prompt-procedural gates into one preventive act:
 *   1. Schema validation BEFORE the write (invalid content never lands).
 *   2. Root discipline: the destination MUST lie under the resolved run
 *      root (ADR-010 D3 data-root boundary) — writes outside it are
 *      refused, whatever the caller intended.
 *   3. Attestation registration: the artifact's sha256 is appended to
 *      <run-dir>/_context/artifacts.jsonl, the input set compute-run-lock
 *      assembles the run-lock from.
 *
 * Scope: schema'd JSON artifacts (where validate-before-write is a strict
 * improvement). Prose files (summary.md etc.) may still be written
 * directly under output_dir — the run-layout validator covers them.
 *
 * Usage:
 *   npx tsx specorigin/scripts/write-artifact.ts <dest-path> --from <content-file> [--schema <Name.schema.yaml>]
 *
 * Exit 0 written+registered; 1 refused (root violation / schema-invalid);
 * 2 usage.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { resolveRoots } from "./resolve-roots";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");

function main(): number {
  const args = process.argv.slice(2);
  const fromIdx = args.indexOf("--from");
  const schemaIdx = args.indexOf("--schema");
  const from = fromIdx >= 0 ? args[fromIdx + 1] : null;
  const schemaName = schemaIdx >= 0 ? args[schemaIdx + 1] : null;
  const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--from" && args[i - 1] !== "--schema");
  if (positional.length !== 1 || !from) {
    process.stderr.write("usage: write-artifact.ts <dest-path> --from <content-file> [--schema <Name.schema.yaml>]\n");
    return 2;
  }
  const dest = resolve(positional[0]);
  if (!existsSync(from)) {
    process.stderr.write(`ERROR: content file not found: ${from}\n`);
    return 1;
  }
  const content = readFileSync(from);

  // Root discipline: destination must lie under the resolved run root.
  const roots = resolveRoots(dirname(dest));
  if (!roots) {
    process.stderr.write("REFUSED: cannot resolve roots for destination\n");
    return 1;
  }
  const relFromRuns = relative(roots.state_runs, dest);
  if (relFromRuns.startsWith("..") || relFromRuns.split(sep).length < 2) {
    process.stderr.write(`REFUSED: destination is outside the run root (${roots.state_runs}) — data-root writes only (ADR-010 D3)\n`);
    return 1;
  }
  const runId = relFromRuns.split(sep)[0];

  // Schema validation BEFORE the write.
  if (schemaName) {
    const schemaPath = join(FRAMEWORK_ROOT, "specorigin", "schemas", schemaName);
    if (!existsSync(schemaPath)) {
      process.stderr.write(`ERROR: schema not found: ${schemaPath}\n`);
      return 1;
    }
    let doc: unknown;
    try {
      doc = JSON.parse(content.toString("utf-8"));
    } catch {
      process.stderr.write("REFUSED: --schema given but content is not valid JSON\n");
      return 1;
    }
    const ajv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(yaml.load(readFileSync(schemaPath, "utf-8")) as object);
    if (!validate(doc)) {
      process.stderr.write("REFUSED: content fails schema validation (nothing written):\n");
      for (const e of validate.errors ?? []) process.stderr.write(`  - ${e.instancePath || "/"}: ${e.message}\n`);
      return 1;
    }
  }

  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, content);
  const hash = createHash("sha256").update(content).digest("hex");

  // Attestation registration for run-lock assembly.
  const ctxDir = join(roots.state_runs, runId, "_context");
  mkdirSync(ctxDir, { recursive: true });
  const record = {
    path: relative(join(roots.state_runs, runId), dest),
    sha256: hash,
    schema: schemaName,
    written_at: new Date().toISOString(),
  };
  appendFileSync(join(ctxDir, "artifacts.jsonl"), JSON.stringify(record) + "\n");

  process.stdout.write(`wrote ${dest}\n  sha256 ${hash.slice(0, 12)}…  schema ${schemaName ?? "(none)"}  registered in _context/artifacts.jsonl\n`);
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  (process.argv[1] ?? "").endsWith("write-artifact.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
