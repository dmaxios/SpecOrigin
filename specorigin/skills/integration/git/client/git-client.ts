#!/usr/bin/env node
/**
 * Deterministic git client for integration/git/* skills (ADR-010 D3 / WP4).
 * Not a skill — imported via `consumes_helper: git/client`.
 *
 * The ONLY path by which the framework touches a target's code tree.
 * Safety invariants (enforced here, not in prompts):
 *   - Branch namespace: every write operates on a `spor/`-prefixed branch
 *     (configurable prefix); base branches are never written directly.
 *   - Idempotency: ensure-branch is keyed by branch name (exists → skip);
 *     commit-paths is keyed by content (empty staged diff → skip) — safe
 *     re-runs after partial failure per ADR-007.
 *   - dry-run enumerates the operation into the manifest record without
 *     touching the repo.
 *   - Every operation prints one manifest record (JSON line) on stdout;
 *     the invoking skill collects records into manifest.json and appends
 *     ledger entries via append-integration-ledger.ts.
 *
 * Usage:
 *   git-client.ts ensure-branch --target <dir> --branch specorigin/<x> [--base main] [--dry-run]
 *   git-client.ts commit-paths  --target <dir> --branch specorigin/<x> --paths a,b --message "…" [--dry-run]
 *   git-client.ts open-pr       --target <dir> --branch specorigin/<x> --title "…" [--base main] [--dry-run]
 *
 * Exit 0 (incl. skips); 1 operation error (no retry — surface to operator); 2 usage.
 */
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

interface Rec {
  target_system: "git";
  operation: string;
  dry_run: boolean;
  idempotency_key: string;
  outcome: "created" | "skipped" | "planned" | "failed";
  detail: string;
}

function arg(args: string[], flag: string): string | null {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : null;
}
function git(target: string, cmd: string): string {
  return execSync(`git -C ${target} ${cmd}`, { stdio: "pipe" }).toString().trim();
}
function emit(rec: Rec): void {
  process.stdout.write(JSON.stringify(rec) + "\n");
}

function main(): number {
  const [op, ...args] = process.argv.slice(2);
  const target = arg(args, "--target");
  const branch = arg(args, "--branch");
  const dryRun = args.includes("--dry-run");
  const base = arg(args, "--base") ?? "main";
  const prefix = arg(args, "--branch-prefix") ?? "specorigin/";

  if (!op || !target || !branch) {
    process.stderr.write("usage: git-client.ts <ensure-branch|commit-paths|open-pr> --target <dir> --branch <name> [...]\n");
    return 2;
  }
  const targetDir = resolve(target);
  if (!existsSync(targetDir)) {
    process.stderr.write(`ERROR: target not found: ${targetDir}\n`);
    return 1;
  }
  if (!branch.startsWith(prefix)) {
    emit({ target_system: "git", operation: op, dry_run: dryRun, idempotency_key: branch, outcome: "failed", detail: `branch outside the ${prefix} namespace — framework writes are namespace-bound` });
    return 1;
  }

  try {
    if (op === "ensure-branch") {
      const exists = execSync(`git -C ${targetDir} branch --list ${branch}`, { stdio: "pipe" }).toString().trim() !== "";
      if (exists) {
        emit({ target_system: "git", operation: op, dry_run: dryRun, idempotency_key: branch, outcome: "skipped", detail: "branch exists (idempotent)" });
        return 0;
      }
      if (dryRun) {
        emit({ target_system: "git", operation: op, dry_run: true, idempotency_key: branch, outcome: "planned", detail: `would create ${branch} from ${base}` });
        return 0;
      }
      git(targetDir, `branch ${branch} ${base}`);
      emit({ target_system: "git", operation: op, dry_run: false, idempotency_key: branch, outcome: "created", detail: `created ${branch} from ${base}` });
      return 0;
    }

    if (op === "commit-paths") {
      const paths = (arg(args, "--paths") ?? "").split(",").filter(Boolean);
      const message = arg(args, "--message") ?? "spor: promoted artifacts";
      if (paths.length === 0) {
        process.stderr.write("ERROR: --paths required\n");
        return 2;
      }
      if (dryRun) {
        emit({ target_system: "git", operation: op, dry_run: true, idempotency_key: `${branch}:${paths.join("|")}`, outcome: "planned", detail: `would commit ${paths.length} path(s) on ${branch}` });
        return 0;
      }
      const prev = git(targetDir, "rev-parse --abbrev-ref HEAD");
      git(targetDir, `checkout -q ${branch}`);
      try {
        git(targetDir, `add -- ${paths.join(" ")}`);
        const staged = execSync(`git -C ${targetDir} diff --cached --quiet || echo dirty`, { stdio: "pipe" }).toString().trim();
        if (staged !== "dirty") {
          emit({ target_system: "git", operation: op, dry_run: false, idempotency_key: `${branch}:${paths.join("|")}`, outcome: "skipped", detail: "no content change (idempotent by content)" });
          return 0;
        }
        // A commit needs an author. Without a configured identity git fails with a raw
        // "Command failed", which reaches the ledger as an opaque `failed` record — the
        // shape this client exists to avoid. Deliberately NOT defaulted to a synthetic
        // identity: this writes into someone else's repository, and inventing an author
        // there is a decision the operator makes, not the framework.
        const identity = execSync(
          `git -C ${targetDir} config user.email >/dev/null 2>&1 && ` +
            `git -C ${targetDir} config user.name >/dev/null 2>&1 && echo ok || echo missing`,
          { stdio: "pipe", shell: "/bin/bash" },
        ).toString().trim();
        if (identity !== "ok") {
          emit({
            target_system: "git",
            operation: op,
            dry_run: false,
            idempotency_key: `${branch}:${paths.join("|")}`,
            outcome: "failed",
            detail:
              "no git identity configured for this repository — set user.name and user.email " +
              "(git -C <target> config user.email …). Not defaulted: committing under an " +
              "invented author in a target repository is the operator's decision.",
          });
          return 1;
        }
        git(targetDir, `commit -q -m ${JSON.stringify(message)}`);
        const sha = git(targetDir, "rev-parse HEAD");
        emit({ target_system: "git", operation: op, dry_run: false, idempotency_key: `${branch}:${paths.join("|")}`, outcome: "created", detail: `commit ${sha.slice(0, 12)} on ${branch}` });
        return 0;
      } finally {
        git(targetDir, `checkout -q ${prev}`);
      }
    }

    if (op === "open-pr") {
      const title = arg(args, "--title") ?? `spor: ${branch}`;
      if (dryRun) {
        emit({ target_system: "git", operation: op, dry_run: true, idempotency_key: branch, outcome: "planned", detail: `would open PR ${branch} -> ${base} via gh` });
        return 0;
      }
      const out = execSync(`gh pr create --head ${branch} --base ${base} --title ${JSON.stringify(title)} --body "Promoted SpecOrigin artifacts."`, { cwd: targetDir, stdio: "pipe" }).toString().trim();
      emit({ target_system: "git", operation: op, dry_run: false, idempotency_key: branch, outcome: "created", detail: out });
      return 0;
    }

    process.stderr.write(`ERROR: unknown operation ${op}\n`);
    return 2;
  } catch (err) {
    emit({ target_system: "git", operation: op, dry_run: dryRun, idempotency_key: branch, outcome: "failed", detail: (err as Error).message.split("\n")[0] });
    return 1;
  }
}

process.exit(main());
