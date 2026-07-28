---
mode: agent
description: Dispatch skills against an approved plan.
tools:
- run_subagent
- read_file
- create_file
- run_in_terminal
---
# `/spor:execute`

**Path tokens.** Prompt surfaces never hardcode data paths (ADR-010 D1). Tokens resolve via `specorigin/scripts/resolve-roots.ts` from the defaults in [`specorigin/configs/paths.yaml`](../../specorigin/configs/paths.yaml) — anchored targets map to the `.specorigin/` placement map, legacy embedded to the `data_root` layout: `<runs-root>` (all runs), `<run-dir>` (= `<runs-root>/<run-id>`), `<sources-dir>`, `<artifacts-dir>` (promoted, human-facing), `<audit-dir>` (WORM), `<archive-dir>`. `<framework-root>` is the framework repo itself (absolute; from the same resolver) — file-access references to canonical framework files are always `<framework-root>/specorigin/…`, never CWD-relative: in workbench mode the session runs in the *target*, where a bare `specorigin/` does not exist. The orchestrator resolves once at bootstrap and supplies concrete paths at dispatch. Emitted *code* is staged under `<run-dir>/<scope>/<skill-name>/` and lands in the workspace source tree only via governed integration — never under `<artifacts-dir>` or `.specorigin/`.
**Route attribution (ADR-019).** Announce what answered, once per turn, before anything else:

```
▸ [SpecOrigin] · governed · re/plan → 6 actions · run 20260728-141203-inventory-api
▸ [SpecOrigin] · operational · spor:show
▸ [Native AI] · no SpecOrigin skill covers this · ungoverned
```

| Class | Announce it when | Cite |
| --- | --- | --- |
| `governed` | a plan was approved and dispatched | the primary planner + run id |
| `operational` | a `spor:*` command ran — tooling, no methodology | the command |
| `native` | you declined to dispatch (see *Declining to dispatch*) | the reason |

`standalone` is recorded by the skill, not here. `degraded` is reserved until [ADR-014](../../docs/decisions/ADR-014-dependency-modes-and-coverage.md) lands, so **a run with unsatisfied soft edges currently announces as `governed`** — say so if it matters to the reader.

Record every announced turn: `npx tsx <framework-root>/specorigin/scripts/append-routing-ledger.ts <record.json> --audit-dir <audit-dir>`.

**Banner and record are written together or neither is.** A banner naming a run id whose run-dir does not exist is a claim with nothing behind it; a routed turn with no record is indistinguishable from an unrouted one, which is the whole inference the ledger exists to support. **One banner per turn, never per action** — PLAN & APPROVE already itemizes the actions.

Dispatch the skills in an approved `PlannerOutput` against the project. Honours the action ordering and `dependencies[]` declared by the planner; fires inline cross-cutting gates per the configured policy.

## Procedure

1. Locate the approved plan (default: most recent `<run-dir>/plan.json`; or accept `--plan PATH`).
2. Validate the plan against `schemas/PlannerOutput.schema.yaml`. Refuse to proceed if invalid.
3. For each `action` in `actions[]`, in dependency-respecting order:
   - Resolve the skill reference (`<scope>/<name>`) to a SKILL.md under `<framework-root>/specorigin/skills/`.
   - Decide dispatch mode:
     - **Inline** when the skill is light (per its `When to Use` / `Prerequisites`).
     - **Single-shot subagent** when the skill is heavy (large input volume or independent context budget needed).
     - **Parallel subagent replicas** when the skill processes N independent input units (orchestrator-dispatched fan-out, not within-skill).
   - Derive `parameters.output_dir = <run-dir>/<scope>/<skill-name>/` and pass it alongside the skill's declared parameters — the writing agent must never reconstruct the path itself. Action ids name plan-graph nodes, never folders. Fan-out skills (`dev/emit-*`, `qa/emit-tests`) append their id subfolder *inside* the skill folder; for other repeated dispatches of one skill, suffix the skill folder with a qualifier (e.g. `compliance-check-re`).
   - Pass the remaining `parameters` per the skill's input schema; record all output under `output_dir`.
4. After each action completes, fire any inline gates declared in the plan's `gates[]` (e.g., security sidecar). On `veto` verdict, pause execution and re-invoke the relevant scope-planner with veto context for a replan; do not proceed without user approval of the revised plan.
5. On `failure` after `max_attempts`, emit a structured error per the skill's `Error Handling` section and stop.
6. On full completion, verify the run tree: `npx tsx <framework-root>/specorigin/scripts/validate-run-layout.ts <run-dir>` — flags any folder not matching a declared skill path (catches improvised action-id dirs regardless of origin). Surface violations to the user before summarizing.
7. Emit a run summary to `<run-dir>/summary.md`.
8. Collect run telemetry (script-first — never narrate token figures yourself):

   ```bash
   npx tsx <framework-root>/specorigin/scripts/collect-run-telemetry.ts <run-dir> \
       --transcript <session-transcript.jsonl> --since <run-start-ISO>
   ```

   Emits `<run-dir>/run-telemetry.json` (per `schemas/RunTelemetry.schema.yaml`): wall-clock timing, API-reported token consumption, control-flow counts. Omit `--transcript` when the runtime exposes no usage metadata — the collector records `tokens.available: false` rather than fabricated zeros.

## Notes

- The orchestrator never carries scope-specific reasoning during execution. If a skill asks for a decision the action did not parameterize, the meta requests a planner re-invocation rather than improvising.
- `--dry-run` flag (not yet wired) will simulate dispatch without invoking skills, for plan inspection.
