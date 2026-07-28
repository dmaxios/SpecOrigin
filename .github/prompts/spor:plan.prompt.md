---
mode: agent
description: Invoke planner(s) and compose an action list for user approval (PLAN & APPROVE).
tools:
- run_subagent
- read_file
- create_file
---
# `/spor:plan`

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

Run a PLAN round: pick a primary scope-planner for the user's intent, allow it to consult peer planners per declared trigger rules, and present the composed action list to the user for approval.

## Procedure

1. Read the user's stated goal (free-form prompt argument or interactive question).
2. Read `<framework-root>/specorigin/configs/specorigin.yaml` for cross-scope policy (caps, retry, consultation rules).
3. Identify the **primary planning skill** for the goal:
   - Build/extend a system → `re/plan` (or `arch/plan` if requirements are settled).
   - Standalone security review → `sec/plan`.
   - (v2/v3 scopes resolve via the same logic once implemented.)
4. Dispatch the primary planning skill (`<framework-root>/specorigin/skills/<scope>/plan/SKILL.md`) — **inline** for light single-scope goals, **isolated subagent** when planning is state-rich — with:
   - `user_goal` (from step 1)
   - `phase_context` (current run state, prior artifacts on disk)
   - `available_skills` (the primary planner's scope slice — not the cross-scope manifest)
5. Honour cross-planner consultations the primary's `consults:` frontmatter declares (per ADR-001 §Cross-Planner-Consultation; 1-hop limit). Consultations are **always isolated dispatches — never inline** (ADR-011 D3).
6. Compose the result as a `PlannerOutput` (per `schemas/PlannerOutput.schema.yaml`).
7. Present the action list to the user with the rationale for each action and any open clarifications.
8. Wait for explicit user approval. Do **not** dispatch any skill in this command — execution is a separate step (`/spor:execute`).

## Notes

- If the planner's `clarifications_needed[]` is non-empty, surface those questions before requesting approval.
- If the planner emits low confidence, surface the confidence signals so the user can decide whether to refine the goal.
- Save the approved plan to `<run-dir>/plan.json` for the executor to consume.
