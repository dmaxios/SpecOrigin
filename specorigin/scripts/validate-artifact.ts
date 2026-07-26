#!/usr/bin/env node
/**
 * Validate a produced run artifact against a schema in `specorigin/schemas/`.
 *
 * WHY THIS DID NOT EXIST. `validate-schemas.ts` validates the schema files themselves,
 * the profiles, and every SKILL.md frontmatter — the framework's machinery. It has never
 * validated an artifact the framework *produces*. So a run could emit a fitness spec
 * declaring 11 blocking conditions that nothing can measure, an eval design with a
 * threshold and no sample size, or a threat model with unclassified controls, and every
 * gate would pass. The assurance sat on the inputs and stopped at the outputs.
 *
 * SCOPE, STATED RATHER THAN IMPLIED. This validates artifacts against the CURRENT
 * contract. It is deliberately not pointed at `tests/fixtures/expected/` — that tree is
 * measurement ground truth consumed by `measurement/baseline/run.ts --compare-ground-truth`,
 * frozen at an earlier contract (its fitness functions predate `method_status` entirely).
 * Validating it would fail on legacy shape rather than on a defect, and editing it would
 * move the baseline the cost claim is measured against.
 *
 * Usage:
 *   npx tsx specorigin/scripts/validate-artifact.ts <artifact.json> --schema <Name>
 *
 * Exit codes: 0 valid · 1 invalid · 2 usage / schema not found.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SCHEMA_DIR = join(REPO_ROOT, "specorigin", "schemas");

function main(argv: string[]): number {
  let artifactPath: string | null = null;
  let schemaName: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--schema" && i + 1 < argv.length) {
      schemaName = argv[i + 1];
      i++;
    } else if (argv[i] === "--help" || argv[i] === "-h") {
      process.stdout.write(
        "usage: validate-artifact.ts <artifact.json> --schema <Name>\n",
      );
      return 0;
    } else if (!artifactPath) {
      artifactPath = argv[i];
    }
  }
  if (!artifactPath || !schemaName) {
    process.stderr.write("usage: validate-artifact.ts <artifact.json> --schema <Name>\n");
    return 2;
  }

  const schemaPath = join(SCHEMA_DIR, `${schemaName}.schema.yaml`);
  if (!existsSync(schemaPath)) {
    process.stderr.write(
      `ERROR: no schema '${schemaName}' in specorigin/schemas/. ` +
        `Most scope artifacts have none yet — that absence is the finding, not this error.\n`,
    );
    return 2;
  }
  const resolved = resolve(artifactPath);
  if (!existsSync(resolved)) {
    process.stderr.write(`ERROR: artifact not found: ${resolved}\n`);
    return 2;
  }

  const schema = yaml.load(readFileSync(schemaPath, "utf-8"));
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(schema as object);

  let doc: unknown;
  try {
    doc = JSON.parse(readFileSync(resolved, "utf-8"));
  } catch (err) {
    process.stderr.write(`ERROR: artifact is not valid JSON: ${(err as Error).message}\n`);
    return 1;
  }

  if (validate(doc)) {
    process.stdout.write(`✓ ${artifactPath} valid against ${schemaName}\n`);
    return 0;
  }
  process.stderr.write(`✗ ${artifactPath} FAILED ${schemaName}:\n`);
  for (const e of validate.errors ?? []) {
    process.stderr.write(`  - ${e.instancePath || "/"}: ${e.message}\n`);
  }
  return 1;
}

process.exit(main(process.argv.slice(2)));
