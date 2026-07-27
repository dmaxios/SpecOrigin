#!/usr/bin/env node
/**
 * Structural-doctrine pinning for the 12 near-duplicate gate skills:
 *   - `<scope>/governance-check` × 6 (re, arch, dev, qa, ux, pm)
 *   - `<scope>/clarification-handler` × 7 (re, arch, dev, qa, ux, pm, sec)
 *
 * Per security assessment §4: "14 backdoor surfaces for a governance bypass.
 * A malicious or careless edit to sec/governance-check that loosens a gate is
 * harder to spot when it must be visually compared against six near-identical
 * siblings."
 *
 * Until the broader text-factoring refactor lands, the security mitigation
 * is structural-drift detection: every per-scope file MUST carry the same
 * load-bearing doctrine elements. A divergent sibling fails this test, so a
 * silent gut to one scope's gate cannot survive CI.
 *
 * Pinned doctrine (per skill family):
 *
 *   governance-check (block → fail; gate, not fix-it pass):
 *     - frontmatter `name: <scope>/governance-check`
 *     - "**final action**" wording (intent assertion)
 *     - "This is a **gate**, not a fix-it pass" (irrevocability)
 *     - "Verdict" section
 *     - "all `block`-severity policies pass" → pass wording
 *     - "any `block`-severity policy fails" → fail wording
 *     - "Promotion refused" wording
 *     - includes path-discipline.md
 *
 *   clarification-handler:
 *     - frontmatter `name: <scope>/clarification-handler`
 *     - a user-input "action" field driving the handler
 *     - "defer" and "dismiss" actions (stable across all scopes; these are the
 *       two "no-mutation" outcomes that preserve audit traceability)
 *     - at least one "accept"-class action (textual variants accepted —
 *       accept_fix / accept_proposal — pinning structural intent, not wording)
 *     - at least one "manual edit"-class action (manual_edit / manual_value)
 *     - includes path-discipline.md
 *
 * Out of scope: full text factoring to a single skeleton block (genuine
 * per-scope policy-table differences make that a hygiene refactor, not a
 * one-shot change). This test guards the structural surface meanwhile.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const SKILLS_DIR = join(REPO_ROOT, "specorigin", "skills");

// The two families cover different scope sets, and the asymmetry is deliberate.
//
// governance-check — six scopes. sec/ is *consulted*, not gate-bearing: its gate
// is sec/policy-check, invoked from the consulting scope's plan. Adding a
// seventh governance-check would add a bypass surface without adding a gate.
//
// clarification-handler — seven scopes, sec/ included. A handler is a
// resolution-and-record mechanism, not a gate, and the "consulted, not
// gate-bearing" argument does not carry across: sec/ owns artifacts
// (threat-model.json, access-control.json, findings sets) that no peer scope's
// handler declares competence over, and resolving them from a peer handler
// would breach the scope isolation audit-read-set.ts enforces.
// See docs/studies/2026-07-27-pevv-capability-classification.md §5.4.
const GOVERNANCE_SCOPES = ["re", "arch", "dev", "qa", "ux", "pm"];
const CLARIFICATION_SCOPES = ["re", "arch", "dev", "qa", "ux", "pm", "sec"];

const failures: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  process.stderr.write(`  ✗ ${msg}\n`);
}
function ok(msg: string): void {
  process.stderr.write(`  ✓ ${msg}\n`);
}

process.stderr.write("\ngovernance-check + clarification-handler doctrine pinning\n");

interface DoctrinePin {
  description: string;
  test: (body: string, scope: string) => boolean;
}

const GOVERNANCE_PINS: DoctrinePin[] = [
  {
    description: "frontmatter name is '<scope>/governance-check'",
    test: (body, scope) => new RegExp(`^name:\\s*${scope}/governance-check\\b`, "m").test(body),
  },
  {
    description: "intent: skill is the 'final action' of the scope plan",
    test: body => /\*\*final action\*\*/i.test(body),
  },
  {
    description: "gate-not-fix-it: 'This is a **gate**, not a fix-it pass'",
    test: body => /This is a \*\*gate\*\*, not a fix-it pass/i.test(body),
  },
  {
    description: "Verdict section heading present",
    test: body => /^###?\s+Verdict\b/m.test(body),
  },
  {
    description: "pass wording cites 'block-severity policies pass'",
    test: body => /all\s+`block`-severity policies pass/i.test(body),
  },
  {
    description: "fail wording cites 'block-severity policy fails'",
    test: body => /any\s+`block`-severity policy fails/i.test(body),
  },
  {
    description: "fail wording cites 'Promotion (is) refused'",
    test: body => /Promotion (?:is )?refused/i.test(body),
  },
  {
    description: "includes path-discipline.md",
    test: body => body.includes("<!-- include: path-discipline.md -->"),
  },
];

const CLARIFICATION_PINS: DoctrinePin[] = [
  {
    description: "frontmatter name is '<scope>/clarification-handler'",
    test: (body, scope) => new RegExp(`^name:\\s*${scope}/clarification-handler\\b`, "m").test(body),
  },
  {
    description: "exposes an 'action' field driving the handler",
    test: body => /\baction\b\s*[:∈]/i.test(body),
  },
  {
    description: "supports an 'accept'-class action (accept_fix or accept_proposal)",
    test: body => /\baccept_(fix|proposal)\b/.test(body),
  },
  {
    description: "supports a 'manual edit'-class action (manual_edit or manual_value)",
    test: body => /\bmanual_(edit|value)\b/.test(body),
  },
  {
    description: "supports 'defer' action (no-mutation, recorded)",
    test: body => /\bdefer\b/.test(body),
  },
  {
    description: "supports 'dismiss' action (won't-fix / acceptable, recorded)",
    test: body => /\bdismiss\b/.test(body),
  },
  {
    description: "includes path-discipline.md",
    test: body => body.includes("<!-- include: path-discipline.md -->"),
  },
];

let coveredGov = 0;
let coveredCla = 0;

for (const scope of GOVERNANCE_SCOPES) {
  const govPath = join(SKILLS_DIR, scope, "governance-check", "SKILL.md");
  if (!existsSync(govPath)) {
    fail(`${scope}/governance-check/SKILL.md missing`);
    continue;
  }
  const body = readFileSync(govPath, "utf-8");
  coveredGov++;
  for (const pin of GOVERNANCE_PINS) {
    if (pin.test(body, scope)) {
      ok(`${scope}/governance-check: ${pin.description}`);
    } else {
      fail(`${scope}/governance-check: ${pin.description}`);
    }
  }
}

for (const scope of CLARIFICATION_SCOPES) {
  const claPath = join(SKILLS_DIR, scope, "clarification-handler", "SKILL.md");
  if (!existsSync(claPath)) {
    fail(`${scope}/clarification-handler/SKILL.md missing`);
    continue;
  }
  const body = readFileSync(claPath, "utf-8");
  coveredCla++;
  for (const pin of CLARIFICATION_PINS) {
    if (pin.test(body, scope)) {
      ok(`${scope}/clarification-handler: ${pin.description}`);
    } else {
      fail(`${scope}/clarification-handler: ${pin.description}`);
    }
  }
}

// sec/ must NOT acquire a governance-check: that would add a bypass surface
// without adding a gate (see the scope-set comment above).
if (existsSync(join(SKILLS_DIR, "sec", "governance-check", "SKILL.md"))) {
  fail("sec/governance-check exists — sec/ is consulted, not gate-bearing; its gate is sec/policy-check");
} else {
  ok("sec/ has no governance-check (consulted, not gate-bearing)");
}

if (coveredGov === GOVERNANCE_SCOPES.length) {
  ok(`pinned ${coveredGov}/${GOVERNANCE_SCOPES.length} governance-check skills`);
} else {
  fail(`only ${coveredGov}/${GOVERNANCE_SCOPES.length} governance-check skills present`);
}
if (coveredCla === CLARIFICATION_SCOPES.length) {
  ok(`pinned ${coveredCla}/${CLARIFICATION_SCOPES.length} clarification-handler skills`);
} else {
  fail(`only ${coveredCla}/${CLARIFICATION_SCOPES.length} clarification-handler skills present`);
}

process.stderr.write(`\n${failures.length === 0 ? "PASS" : `FAIL (${failures.length} failures)`}\n`);
if (failures.length > 0) {
  process.exit(1);
}
