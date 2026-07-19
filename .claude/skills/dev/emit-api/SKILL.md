---
name: dev-emit-api
description: Emit API endpoint code (REST / gRPC / GraphQL) from arch/interface-contract + system-use-cases + error-catalog + access-control-model. Subagent-delegated; brief.md is the canonical artifact.
metadata:
  canonical_name: dev/emit-api
  layer: bridge
  consumes:
  - dev/decompose-tasks/tasks.json
  - arch/emit-api-specs/manifest.json
  - arch/interface-contract/interfaces.json
  - arch/system-use-cases/system-use-cases.json
  - arch/error-catalog/error-catalog.json
  - sec/access-control-model/access-control.json
  - dev/coding-standard/standard.json
  - dev/error-handling-policy/policy.json
  delegation: subagent
  max_iterations: 5
  produces:
  - dev/emit-api/<task-id>/brief.md
  kind: capability
  exec: llm
---
# `dev/emit-api`

## When to Use

Use this skill to emit **API endpoint code** — controller / route-handler / gRPC service implementations — from the project's structured specs. The skill is dispatched once per task in `tasks.json` whose `target_type` is `api`.

This is the **first subagent-delegated Wave B skill** — (brief-as-canonical-artifact), the skill emits a `brief.md` plus dispatches a downstream code-gen agent (Claude Agent SDK subagent, or analogous) to generate the actual source files. The brief is the framework's canonical deliverable; the emitted source code is captured but flagged as downstream-derived. Quality gates split into two checks: brief completeness (framework's responsibility) and code consistency with brief (subagent's responsibility).

Position: after all upstream specs are complete + `arch/emit-api-specs` has emitted the OpenAPI/AsyncAPI/Protobuf documents. Dispatched per task by `dev/plan` once `dev/decompose-tasks` has assigned `target_type: api` to a task.

Do **not** use this skill for:
- Tasks with `target_type` other than `api` (those route to sibling `dev/emit-*` skills)
- Endpoint *design* — that's `arch/interface-contract` upstream. This skill *implements* what the contract already specifies.
- Non-API server-side logic — that's `dev/emit-business-logic` (orchestrations, use cases) or `dev/emit-worker` (background jobs)

## Prerequisites

- `parameters.run_id`
- `parameters.task_id` — the specific `TSK-XXXX` from `tasks.json` to emit. Skills are dispatched per-task; one task per invocation.
- `parameters.tasks_path` — `tasks.json` (read the task's `target_metadata`)
- `parameters.api_specs_manifest_path` — `arch/emit-api-specs/manifest.json` (locate the spec file for the endpoint)
- `parameters.interfaces_path` — `InterfaceContracts`
- `parameters.system_use_cases_path` — `SystemUseCaseSet`
- `parameters.error_catalog_path` — `ErrorCatalog`
- `parameters.access_control_path` — `AccessControlModel`
- `parameters.coding_standard_path` — `CodingStandard`
- `parameters.error_handling_policy_path` — `ErrorHandlingPolicy`
- `parameters.tech_profile_effective_path` — effective tech profile (drives target language + framework)
- `parameters.scaffold_project_path` — `dev/scaffold-project/manifest.json` (locate the project skeleton the emitted code lands in)
- `parameters.target_dir` (optional) — where to emit code. Default: derived from scaffold-project's resolved language conventions.

**Path discipline.** Read only the paths explicitly listed above as parameters. Do not browse the filesystem for "relevant" context — even if other paths exist and seem related, they are not your input. In particular, do not read `tests/fixtures/expected/<scope>/<fixture>/` (measurement ground truth) or unrelated artifact / run paths. Trust the parameters; browsing risks short-circuiting the skill's actual job and invalidating any measurement run.

**Path tokens.** Skills are root-agnostic (ADR-010 D1): `<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>` resolve via `specorigin/scripts/resolve-roots.ts` — embedded mode maps them to the legacy `spor/` layout, anchored (workbench) mode to the target's `.specorigin/` placement map. The orchestrator supplies concrete paths at dispatch (`parameters.output_dir` = `<run-dir>/<scope>/<skill-name>/`); never hardcode a data root.

## Skill Execution

**Methodology** — primary references: the resolved tech profile's framework conventions (e.g. ASP.NET Controllers + actions; FastAPI APIRouter + Pydantic dependencies; Spring `@RestController` + DI; Express/Fastify route handlers). The framework's value is consistent multi-stack interpretation of one set of specs. Full catalog: `docs/methodology/dev-scope.md`.

### Brief assembly (the canonical-artifact step)

Build `brief.md` — the structured prompt the downstream subagent consumes. The brief is the framework's deliverable; if the subagent produces bad code from a good brief, that's a subagent failure (not a framework failure). If the brief is incomplete, that's a framework failure.

The brief MUST include:

1. **Task metadata** — `task_id`, `name`, `acceptance` criteria from `tasks.json`.
2. **Endpoint contract** — full interface definition from `interfaces.json` (path, method, request/response schemas, error responses, auth requirement); plus the corresponding emitted OpenAPI/AsyncAPI/Protobuf snippet from `arch/emit-api-specs`.
3. **Behavioral spec** — the relevant SUC's primary + alternative + exception flows from `system-use-cases.json`. The subagent codes against the SUC behavior; the contract defines the wire format.
4. **Error responses** — the catalog entries referenced by the endpoint, with HTTP status + user message + retry semantics.
5. **Auth enforcement** — the role(s) from `access-control-model.json` allowed to call this endpoint, plus any ABAC access rules (ownership / self-service).
6. **Coding-standard guardrails** — the project's coding-standard summary + error-handling pattern (typed errors / Result-union / exception classes) per `error-handling-policy.json`.
7. **Tech-stack context** — language, framework, file-targeting conventions, where the emitted file lands in the scaffold-project tree.
8. **Existing-code context** — when the scaffold has component-placeholder code already, the brief includes the relevant placeholders so the subagent extends rather than overwrites.

### Subagent dispatch

Once the brief is assembled, dispatch a code-gen subagent. On the Anthropic runtime this uses the Claude Agent SDK (`Agent` tool with `subagent_type` matching the project's code-gen agent definition). On other runtimes the dispatch shape differs but the brief format is identical. The subagent is given:

- `brief.md` content as its task prompt
- Read access to: the project skeleton (`scaffold-project/`), the upstream spec artifacts referenced in the brief
- Write access to: only the target file(s) declared in the brief

The subagent's output (the emitted source file(s)) is captured into the run directory and flagged as `downstream_derived: true` in the manifest.

### Iteration cap

Per-task subagent dispatch has bounds:
- `max_iterations` (default `5`) — how many compile/test fix loops the subagent can do
- `timeout_minutes` (default `15`) — wall-clock cap
- `max_file_writes` (default `10`) — bounds runaway emission

If bounds exceeded, the subagent returns whatever it has + a `partial_complete` status; the brief.md remains canonical and a follow-up dispatch (or a manual intervention) is needed.

**Dispatch mode hint:** *heavy* (subagent-delegated). One subagent per task.

## Outputs

| Output             | Path                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Canonical brief    | `<run-dir>/dev/emit-api/<task-id>/brief.md`                       |
| Bridge manifest    | `<run-dir>/dev/emit-api/<task-id>/manifest.json`                  |
| Summary            | `<run-dir>/dev/emit-api/<task-id>/summary.md`                     |
| Subagent transcript | `<run-dir>/dev/emit-api/<task-id>/subagent-transcript.jsonl`     |
| Emitted source     | `<scaffold-project-target-dir>/<resolved-by-language>/...` (downstream)    |

The emitted source files land in the scaffold-project tree (so they're directly runnable); the manifest records their paths + a `downstream_derived: true` flag.

`manifest.json` shape (Wave B subagent contract):

```json
{
  "run_id": "...",
  "generated_at": "ISO-8601",
  "layer": "bridge",
  "skill": "dev/emit-api",
  "wave": "B",
  "delegation": "subagent",
  "brief_canonical": true,
  "task_id": "TSK-0042",
  "inputs": {
    "tasks": "<run-dir>/.../tasks.json",
    "api_specs_manifest": "<run-dir>/.../arch/emit-api-specs/manifest.json",
    "interfaces": "<run-dir>/.../interfaces.json",
    "system_use_cases": "<run-dir>/.../system-use-cases.json",
    "error_catalog": "<run-dir>/.../error-catalog.json",
    "access_control": "<run-dir>/.../access-control.json",
    "coding_standard": "<run-dir>/.../standard.json",
    "error_handling_policy": "<run-dir>/.../policy.json",
    "tech_profile_effective": "<run-dir>/.../tech-profile-effective.json"
  },
  "outputs": [
    {
      "path": "brief.md",
      "format": "markdown",
      "canonical": true,
      "downstream_derived": false,
      "source_hash": "sha256:..."
    },
    {
      "path": "<scaffold-project>/src/order-service/orders.controller.ts",
      "format": "source-typescript",
      "canonical": false,
      "downstream_derived": true,
      "emitted_by": "subagent",
      "subagent_iteration_count": 2
    }
  ],
  "subagent": {
    "dispatch_target": "claude-agent-sdk:code-writer",
    "iterations_used": 2,
    "max_iterations": 5,
    "duration_minutes": 4.3,
    "status": "complete"
  },
  "quality_gate": {
    "brief_completeness_check": "pass",
    "code_consistency_check": "pass",
    "validator_runs": ["typecheck", "lint", "test"],
    "validator_results": "pass"
  }
}
```

Note: `delegation: "subagent"`, `brief_canonical: true` — the Wave B subagent contract markers.

`summary.md` is ≤ 150 words: brief assembly status; subagent dispatch outcome; emitted file count; iteration count; quality-gate status.

## Error Handling

- **Inputs missing or schema-invalid** — fail.
- **Task's `target_type` is not `api`** — fail with `{ error: "wrong_target_type", task_id, actual_type, expected: "api" }`.
- **No interface contract matches the task's endpoint metadata** — fail with `{ error: "orphan_task", task_id, missing_interface }`.
- **Brief assembly fails** — fail with `{ error: "brief_incomplete", missing_sections }`. Framework defect; subagent never dispatched.
- **Subagent dispatch fails** — emit the brief; record `subagent.status: "dispatch_failed"`; downstream operator can re-dispatch manually.
- **Subagent exceeds iteration cap** — emit `partial_complete`; whatever code the subagent produced is captured; manifest records `status: "partial"`.
- **Code-consistency check fails** — record in manifest as `quality_gate.code_consistency_check: "fail"` with the divergence; do not retry (subagent failure, not framework failure; needs human review).

## Definition of Done

1. `brief.md` exists and contains all 8 required sections (task metadata, endpoint contract, behavioral spec, error responses, auth enforcement, coding-standard guardrails, tech-stack context, existing-code context).
2. Subagent dispatched (or explicit dispatch-failure recorded).
3. If subagent completed: emitted source file(s) exist in the scaffold-project tree; `downstream_derived: true` flag set per emitted file.
4. Quality gate ran: brief_completeness_check executed; code_consistency_check executed (if code emitted).
5. `manifest.json` matches Wave B subagent contract shape.
6. `subagent-transcript.jsonl` captured for audit trail.

## Quality gate splitting (brief vs code)

The two quality gates are independent:

| Gate | Owner | What it checks |
| --- | --- | --- |
| **brief_completeness_check** | Framework | Brief has all 8 required sections; references valid (interface id exists; SUC id exists; etc.) |
| **code_consistency_check** | Subagent | Emitted source matches brief: function signatures match interface contract; error responses use catalog codes; auth middleware references access-control roles |

A failure in brief_completeness is a *framework* defect — re-run the framework with corrected upstream specs. A failure in code_consistency is a *subagent* defect — typically needs human review; re-dispatching alone may not fix it. Separating the gates makes failure modes diagnosable.

## Wave B subagent contract established

This is the **first subagent-delegated Wave B skill** and establishes the contract that 7 sibling skills inherit (`dev/emit-view`, `dev/emit-ui`, `dev/emit-business-logic`, `dev/emit-data-access`, `dev/emit-worker`, `dev/emit-state`, `qa/emit-tests`). Each sibling:

- Receives a per-task dispatch with `target_type` matching its specialty
- Assembles a `brief.md` with task-type-specific sections (e.g. emit-view's brief includes wireframe-spec + content-strategy; emit-business-logic's brief includes SUCs + state-models)
- Dispatches a subagent with iteration cap
- Emits the brief as canonical + captures subagent output as downstream-derived
- Runs split quality gates
- Records the Wave B subagent manifest shape

The brief shape per sibling differs in *content sections*; the manifest contract is identical.

## Downstream / dependency notes

`dev/emit-api` depends transitively on a lot — it sits at the conjunction of arch/+sec/+dev/ outputs. When any upstream spec is incomplete, the brief assembly will fail-fast with the missing-input error. This intentional brittleness surfaces framework drift early rather than letting the subagent invent missing context.

Sibling skills (yet to author): `dev/emit-view`, `dev/emit-ui`, `dev/emit-business-logic`, `dev/emit-data-access`, `dev/emit-worker`, `dev/emit-state`, `dev/emit-lib` (likely inline despite being in this family — shared types are templated).
