#!/usr/bin/env node
/**
 * Tier-1 MEMBERSHIP conformance (ADR-018 D5).
 *
 * `validate-tier1-budget.ts` asserts Tier 1's **size**. Nothing asserted its
 * **membership** — which is exactly why a 157-row per-skill catalog sat for
 * months in a slot ADR-005's tier diagram declares as
 *
 *     • cross-scope MANIFEST.md (planners + scope summary lines)
 *
 * reaching 45.6 % of the whole Tier-1 budget without failing anything. A
 * sizing gate catches "too much of the right thing"; only a membership gate
 * catches "the wrong thing, in the right slot". The framework had the former.
 *
 * This test is the latter, and it fails in two directions:
 *
 *   1. A content CLASS not in ADR-005's declared list appears in Tier 1.
 *      (New file classes must be an ADR decision, not a drift.)
 *   2. A declared class appears in a SHAPE the declaration does not admit —
 *      concretely, the cross-scope manifest carrying per-skill rows again.
 *
 * Direction 2 is the one that would have caught the original drift, because
 * the file was always *declared*; it was its content that diverged.
 *
 * Scope note: this asserts the Tier-1 set only. Tier 2/3 membership is not
 * pinned — those are per-planner and per-skill by construction, and their
 * growth is bounded by the catalog, not by a shared prefix.
 */
import { readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const RESOLVER = join(REPO_ROOT, "specorigin", "scripts", "resolve-project-profiles.ts");
const CROSS_SCOPE_MANIFEST = join(REPO_ROOT, "specorigin", "skills", "MANIFEST.md");

/**
 * ADR-005 §Decision tier diagram, as amended by ADR-018 D2.
 * Adding a row here is an ADR decision. Adding a Tier-1 file without one fails.
 */
interface DeclaredClass {
  id: string;
  match: RegExp;
  required: boolean;
  /** ADR-005 line this class is declared by. */
  declaredBy: string;
}

const DECLARED_TIER1: DeclaredClass[] = [
  {
    id: "orchestrator-body",
    match: /specorigin[/\\]orchestrator[/\\]orchestrator\.md$/,
    required: true,
    declaredBy: "• meta-orchestrator body",
  },
  {
    id: "cross-scope-manifest",
    match: /specorigin[/\\]skills[/\\]MANIFEST\.md$/,
    required: true,
    declaredBy: "• cross-scope MANIFEST.md (planners + scope summary lines)",
  },
  {
    // ADR-005 writes this as `specorigin/configs/project.yaml`, which is the
    // EMBEDDED-mode path. Under ADR-010's three-roots model the project config
    // resolves from wherever the run's roots put it — in anchored mode that is
    // the target's `.specorigin/project.yaml`, which is what this repo resolves
    // to (ADR-010 D2 self-anchoring). The declared class is "the resolved
    // project config", not one literal path; matching on basename keeps this
    // test mode-agnostic rather than pinning it to one operation mode.
    id: "project-config",
    match: /(^|[/\\])project\.yaml$/,
    required: true,
    declaredBy: "• specorigin/configs/project.yaml (resolved at run start)",
  },
  {
    id: "framework-config",
    match: /configs[/\\]specorigin\.yaml$/,
    required: true,
    declaredBy: "• configs/specorigin.yaml (framework defaults)",
  },
  {
    id: "effective-profile",
    match: /-profile-effective\.json$/,
    required: false, // present only when the corresponding axis is pinned
    declaredBy: "• industry/tech/delivery-profile-effective.json (when pinned)",
  },
];

const failures: string[] = [];
const fail = (m: string): void => {
  failures.push(m);
  process.stderr.write(`  ✗ ${m}\n`);
};
const ok = (m: string): void => {
  process.stderr.write(`  ✓ ${m}\n`);
};

process.stderr.write("\ntier-1 membership conformance (ADR-018 D5)\n");

// ---------------------------------------------------------------------------
// 1. File-set membership — no undeclared content class in Tier 1
// ---------------------------------------------------------------------------

function resolveTier1Files(): string[] {
  const tmp = mkdtempSync(join(tmpdir(), "tier1-membership-"));
  try {
    const r = spawnSync("npx", ["tsx", RESOLVER, tmp], {
      cwd: REPO_ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf-8",
    });
    if (r.status !== 0) {
      fail(`resolver exited ${r.status}: ${r.stderr ?? ""}`);
      return [];
    }
    const summaryPath = join(tmp, "resolution-summary.json");
    if (!existsSync(summaryPath)) {
      fail("resolution-summary.json not written by resolver");
      return [];
    }
    const summary = JSON.parse(readFileSync(summaryPath, "utf-8")) as {
      cache_boundaries?: { tier_1?: { files?: string[] } };
    };
    return summary.cache_boundaries?.tier_1?.files ?? [];
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const tier1Files = resolveTier1Files();
if (tier1Files.length === 0) {
  fail("cache_boundaries.tier_1.files is empty — cannot assert membership");
}

const seen = new Set<string>();
for (const f of tier1Files) {
  const cls = DECLARED_TIER1.find(c => c.match.test(f));
  if (!cls) {
    fail(
      `undeclared Tier-1 content class: ${f}\n` +
        `      Tier 1 is re-read on every model call of every run. Adding a class is` +
        ` an ADR-005 decision — amend the tier diagram and this test together.`,
    );
    continue;
  }
  seen.add(cls.id);
}
for (const c of DECLARED_TIER1.filter(c => c.required)) {
  if (!seen.has(c.id)) fail(`declared Tier-1 class absent: ${c.id} (${c.declaredBy})`);
}
if (tier1Files.length > 0 && failures.length === 0) {
  ok(`${tier1Files.length} Tier-1 file(s), all in declared classes`);
}

// ---------------------------------------------------------------------------
// 2. Shape — the cross-scope manifest carries planners + scope lines, no catalog
// ---------------------------------------------------------------------------

if (!existsSync(CROSS_SCOPE_MANIFEST)) {
  fail("cross-scope MANIFEST.md missing");
} else {
  const body = readFileSync(CROSS_SCOPE_MANIFEST, "utf-8");

  for (const [heading, why] of [
    ["## Planners", "the declared planner list"],
    ["## Scopes", "the declared scope summary lines"],
    ["## Applicability", "read by `spor:list --aspect`"],
  ] as const) {
    if (body.includes(heading)) ok(`cross-scope manifest has ${heading} (${why})`);
    else fail(`cross-scope manifest missing ${heading} — ${why}`);
  }

  // The drift assertion. Every table row naming a skill must be a planner
  // (`<scope>/plan`) or a scope line (`<scope>/`). A row naming a work skill
  // means the per-skill catalog has come back into Tier 1.
  const rowNames = [...body.matchAll(/^\| `([^`]+)`/gm)].map(m => m[1]);
  const offenders = rowNames.filter(n => !/^[a-z]+\/(plan)?$/.test(n));
  if (offenders.length === 0) {
    ok(`no per-skill rows in the cross-scope manifest (${rowNames.length} rows, all planner/scope)`);
  } else {
    fail(
      `cross-scope manifest carries ${offenders.length} per-skill row(s) — ` +
        `e.g. ${offenders.slice(0, 3).join(", ")}\n` +
        `      ADR-005 declares this file as "planners + scope summary lines".` +
        ` Per-skill rows belong in the per-scope slices (Tier 2).`,
    );
  }

  if (/^### `[a-z]+\/` —/m.test(body) || body.includes("\n## Skills\n")) {
    fail("cross-scope manifest has per-scope skill sections — the pre-ADR-018 catalog shape");
  } else {
    ok("cross-scope manifest has no per-scope skill sections");
  }
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) process.exit(1);
