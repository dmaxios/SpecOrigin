#!/usr/bin/env node
/**
 * Append one record to the routing ledger at <audit-dir>/routing.jsonl.
 *
 * The routing ledger records, per operator turn, what answered: the framework
 * under its governance envelope (`governed`), the framework outside it
 * (`standalone`), framework tooling (`operational`), or the host model
 * directly (`native`). It is the turn-layer counterpart to the artifact-layer
 * provenance the framework already keeps.
 *
 * This script:
 *   1. Resolves the audit dir — --audit-dir if given, else the .specorigin/
 *      anchor, else the legacy data_root config.
 *   2. Resolves the session id by ordered probe (see resolveSession) and
 *      records WHICH SOURCE supplied it.
 *   3. Validates the record against RoutingRecord.schema.yaml.
 *   4. Appends it as one JSONL line with O_APPEND, so concurrent writers are
 *      line-atomic on POSIX.
 *
 * No hash chain — deliberately. See the schema header: this ledger attests
 * the framework's own dispatch decisions, not external writes, and a chain
 * would imply a guarantee a session-scoped local file cannot make.
 *
 * Usage:
 *   npx tsx specorigin/scripts/append-routing-ledger.ts <record.json> [--audit-dir <path>]
 *
 * The caller supplies the route-specific fields; the script fills
 * schema_version, ts (if absent), session_id and session_id_source.
 *
 * Exit codes:
 *   0  appended (prints the final record to stdout)
 *   1  schema-invalid record, or IO failure
 *   2  no audit dir at all — reachable only when the framework install is
 *      broken (resolveRoots() returns null solely when the framework's own
 *      project.yaml is missing). Distinct from 1 on purpose: absence-as-evidence
 *      means a silent no-op would let an unrecorded turn read as an unrouted
 *      one, so the caller must tell "nowhere to write" from "refused to write
 *      this".
 *
 * NOTE — an unanchored TARGET does not reach exit 2. resolveRoots() falls back
 * to embedded mode with the framework repo as the workspace, so a separated
 * target that omits --audit-dir writes its routing records into the framework
 * repo. ADR-010 §Consequences forbids exactly that ("no project data ever
 * accumulates in the framework repo"). The conductor already supplies concrete
 * paths at dispatch (orchestrator.md §Project-data bootstrap) and must pass
 * --audit-dir for separated targets; the resolver-wide fix is out of scope here
 * and is recorded as an open item in the route-attribution execution plan.
 */
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { resolveRoots } from "./resolve-roots";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SCHEMA_PATH = join(REPO_ROOT, "specorigin", "schemas", "RoutingRecord.schema.yaml");
const LEDGER_NAME = "routing.jsonl";

interface ProjectConfig {
  data_root?: string;
  data_subdirs?: { audit?: string };
}

export type SessionSource = "harness" | "actions-run" | "mcp-process" | "none";

export interface SessionResolution {
  session_id?: string;
  session_id_source: SessionSource;
}

/**
 * Ordered probe for a session id. The framework has no session concept of its
 * own; the host may or may not offer one, and which host answered is itself
 * worth recording — a Copilot stream and a Claude session are otherwise
 * indistinguishable in the ledger while meaning different things.
 *
 *   CLAUDE_CODE_SESSION_ID  → harness      (Claude Code; matches the transcript basename)
 *   GITHUB_RUN_ID           → actions-run  (Copilot coding agent; a workflow run, not a
 *                                           conversation, but it groups correctly)
 *   —                       → none         (Copilot agent mode / CLI expose neither)
 *
 * `mcp-process` is not probed: it is set explicitly by the stdio MCP adapter,
 * where one process IS one session, so synthesising an id is correct there and
 * wrong everywhere else.
 */
export function resolveSession(env: NodeJS.ProcessEnv = process.env): SessionResolution {
  const harness = env.CLAUDE_CODE_SESSION_ID?.trim();
  if (harness) return { session_id: harness, session_id_source: "harness" };
  const actions = env.GITHUB_RUN_ID?.trim();
  if (actions) return { session_id: actions, session_id_source: "actions-run" };
  return { session_id_source: "none" };
}

/**
 * --audit-dir wins; else the .specorigin/ anchor; else the legacy data_root
 * config. null means there is nowhere to write — see the exit-2 contract.
 *
 * `startDir` is a parameter rather than a constant because the anchor is
 * resolved by walking up from it: the conductor already resolves roots once
 * per run and supplies concrete paths at dispatch (orchestrator.md §Project-data
 * bootstrap), so a caller that knows its workspace should say so.
 */
export function auditDir(override?: string, startDir: string = REPO_ROOT): string | null {
  if (override) return override;
  const roots = resolveRoots(startDir);
  if (roots) return roots.audit;
  const config = join(startDir, "specorigin", "configs", "project.yaml");
  if (!existsSync(config)) return null;
  const doc = yaml.load(readFileSync(config, "utf-8")) as ProjectConfig;
  if (!doc?.data_root) return null;
  return join(startDir, doc.data_root, doc.data_subdirs?.audit ?? "audit");
}

function loadSchemaValidator() {
  const schema = yaml.load(readFileSync(SCHEMA_PATH, "utf-8"));
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  return ajv.compile(schema as object);
}

/** Stable key order so ledger lines diff cleanly and read consistently. */
function canonicalize(record: Record<string, unknown>): string {
  const ordered = [
    "schema_version", "ts", "route", "session_id", "session_id_source",
    "turn_id", "planner", "run_id", "action_count", "skill", "command",
    "agent", "reason", "intent_summary",
  ];
  const out: Record<string, unknown> = {};
  for (const k of ordered) {
    if (record[k] !== undefined) out[k] = record[k];
  }
  // An earlier revision asserted in a comment that a key missing from `ordered`
  // could not be dropped, because additionalProperties: false would have
  // rejected it first. That reasoning held only while the two lists agreed —
  // adding `turn_id` to the schema made the drop immediately reachable, and it
  // was silent. Now the disagreement is the error.
  const dropped = Object.keys(record).filter(k => !ordered.includes(k));
  if (dropped.length > 0) {
    throw new Error(
      `canonicalize() has no position for schema-valid field(s): ${dropped.join(", ")}. ` +
        "Add them to `ordered` — a field the schema accepts must not vanish on write.",
    );
  }
  return JSON.stringify(out);
}

export function buildRecord(
  partial: Record<string, unknown>,
  env: NodeJS.ProcessEnv = process.env,
): Record<string, unknown> {
  const session = resolveSession(env);
  const record: Record<string, unknown> = {
    schema_version: "1",
    ts: (partial.ts as string) ?? new Date().toISOString(),
    ...partial,
    // Session identity is resolved here, never accepted from the caller: a
    // record that could claim its own provenance would defeat the point of
    // recording the source at all.
    session_id: session.session_id,
    session_id_source: session.session_id_source,
  };
  for (const k of Object.keys(record)) {
    if (record[k] === undefined) delete record[k];
  }
  return record;
}

function main(): number {
  const argv = process.argv.slice(2);
  const dirFlag = argv.indexOf("--audit-dir");
  const override = dirFlag >= 0 ? argv[dirFlag + 1] : undefined;
  if (dirFlag >= 0 && !override) {
    process.stderr.write("ERROR: --audit-dir requires a path\n");
    return 1;
  }
  // Guard on dirFlag >= 0: with the flag absent dirFlag is -1, and a naive
  // `i !== dirFlag + 1` then drops index 0 — the record path itself.
  const positional = argv.filter((_, i) => dirFlag < 0 || (i !== dirFlag && i !== dirFlag + 1));
  if (positional.length !== 1) {
    process.stderr.write("usage: append-routing-ledger.ts <record.json> [--audit-dir <path>]\n");
    return 1;
  }
  if (!existsSync(positional[0])) {
    process.stderr.write(`ERROR: record file not found: ${positional[0]}\n`);
    return 1;
  }

  const record = buildRecord(JSON.parse(readFileSync(positional[0], "utf-8")));

  const validator = loadSchemaValidator();
  if (!validator(record)) {
    process.stderr.write("ERROR: routing record failed schema validation:\n");
    for (const e of validator.errors ?? []) {
      process.stderr.write(`  - ${e.instancePath || "/"}: ${e.message}\n`);
    }
    return 1;
  }

  const dir = auditDir(override);
  if (!dir) {
    process.stderr.write(
      "ERROR: no audit dir could be resolved — the framework install looks broken.\n" +
      "       Absence of a record otherwise reads as 'not routed by the framework', so this\n" +
      "       exits 2 rather than no-op'ing. Pass --audit-dir to record explicitly.\n",
    );
    return 2;
  }
  mkdirSync(dir, { recursive: true });

  const line = canonicalize(record) + "\n";
  const fd = openSync(join(dir, LEDGER_NAME), "a"); // O_APPEND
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
  process.argv[1]?.endsWith("append-routing-ledger.ts");
if (isMain) {
  try {
    process.exit(main());
  } catch (err) {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
