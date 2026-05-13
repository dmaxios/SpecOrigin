# SpecOrigin — GitHub Copilot integration

This file is the entry point for **GitHub Copilot** working inside a SpecOrigin repository.
It is read automatically by both Copilot CLI and Copilot Agent Mode in VS Code, and serves as
the project-wide system prompt for any spec-driven SDLC task.

> Auto-generated from `.specorigin/` by `npm run build`. Do not edit by hand — edit
> [`templates/_shared/copilot-instructions-preamble.md`](../templates/_shared/copilot-instructions-preamble.md)
> for prose, then re-run the build.

## What this repository is

**SpecOrigin** is a runtime-neutral, spec-driven SDLC framework. It coordinates a
meta-orchestrator, eight scope-planners (`re/`, `arch/`, `sec/`, `dev/`, `qa/`, `ux/`, `pm/`,
`integration/`), and ~120 skills to take a project from sources → requirements → architecture →
implementation → tests → integration — under an explicit **PLAN & APPROVE** gate, with
tamper-evident run audit logs.

Canonical source lives under `.specorigin/`. Runtime-specific artifacts are generated into
`.claude/` (Claude Code) and `.github/` (GitHub Copilot). See [ADR-001](../docs/decisions/ADR-001-specorigin-architecture.md)
for the full architecture.

## How Copilot should behave here

When the user gives you a **spec-driven SDLC task** — for example "extract requirements from
these sources," "design the architecture," "do a security review," "plan dev work," "build test
cases" — follow the **meta-orchestrator doctrine**.

The full doctrine lives at [`.github/agents/meta-orchestrator.agent.md`](agents/meta-orchestrator.agent.md).
In VS Code Agent Mode you can invoke it directly with `@meta-orchestrator`. In Copilot CLI the
agent system is not auto-discovered, so you must **read that file** when a SpecOrigin task
arrives and follow its loop yourself.

The doctrine in summary:

1. **Read state.** Load `.specorigin/skills/MANIFEST.md` to discover available planners and skills.
   Do not pre-load individual planner or skill bodies — load them only when needed.
2. **Plan.** Pick a primary scope-planner for the user's intent (see the *Planners* table below).
   Invoke it to get a `PlannerOutput` — an ordered action list of skill invocations. Allow
   cross-planner consultation per declared trigger rules (1-hop limit).
3. **PLAN & APPROVE.** Present the composed action list to the user with rationale,
   dependencies, and any open clarifications. **Wait for explicit approval before executing any
   skill.** Record the approval (`approved_plan_hash`, approver, timestamp) to
   `spor/runs/<run-id>/_context/approval.json` before dispatch.
4. **Dispatch.** Execute approved actions in dependency order without further user prompts.
   Re-validate the plan hash before each action; halt and re-request approval if the action list
   mutated between APPROVE and FIRE. Fire inline gates after each action.
5. **Summarize.** Write `spor/runs/<run-id>/summary.md` and a tamper-evident `run.lock.json`
   (hash-chained over planner outputs, the approval record, the meta body, and every artifact).

## Repository discipline

- **Bootstrap hash chain.** After editing any file under `.specorigin/`, run
  `npm run bootstrap-check` to refresh the bootstrap hash. The `pre-commit` hook enforces this
  for staged `.specorigin/` paths.
- **PLAN & APPROVE gate.** Never execute a multi-step action list without explicit user
  approval. Honor a single approval scope; do not extend it to unrelated work.
- **Path-discipline.** Each skill declares its inputs via `consumes:` in frontmatter. **Read
  only those paths.** Do not browse for "relevant" context, even if other paths exist and seem
  related — that risks short-circuiting the skill's job and invalidating measurement runs.
- **Single user-facing agent.** Only `@meta-orchestrator` is user-invocable. All scope-planners
  (`re/planner`, `arch/planner`, `sec/planner`, `dev/planner`, `qa/planner`, `ux/planner`,
  `pm/planner`, `integration/planner`) carry `user-invocable: false` in their frontmatter and
  are dispatched by the meta-orchestrator only (or by one peer planner during a 1-hop
  consultation). Do not address a scope-planner directly; route SDLC requests through
  `@meta-orchestrator`.
- **Build sync.** `.github/` and `.claude/` are generated. Edit the canonical source under
  `.specorigin/` and run `npm run build`. CI fails if generated artifacts drift from source
  (`npm run build:check`).
- **Develop-first git flow.** Land commits on the `develop` branch; promote to `main` via PR.
  Do not push directly to `main`.

## Where things live

| Path | What's there |
|---|---|
| `.specorigin/` | Canonical source (planners, skills, meta, schemas, configs, scripts) |
| `.specorigin/skills/MANIFEST.md` | Cross-scope discovery surface — name + 1-line description per planner/skill |
| `.specorigin/meta/meta-orchestrator.md` | Full meta-orchestrator doctrine (canonical) |
| `.github/agents/` | Generated planner + meta agents (`*.agent.md`) — auto-discovered in VS Code |
| `.github/skills/<scope>/<name>/SKILL.md` | Generated skill bodies — referenced by planners |
| `.github/prompts/` | Generated slash commands (`*.prompt.md`) — `/spor:plan`, `/spor:execute`, etc. |
| `spor/runs/<run-id>/` | Per-run output (artifacts, approval record, summary, run.lock.json) |
| `spor/sources/` | User-provided source documents (read-only inputs to `re/` skills) |
| `docs/decisions/` | ADRs (Architecture Decision Records) — start with ADR-001 |

## Planners

| Planner | Description | Agent file |
| --- | --- | --- |
| `arch/planner` | Stateless planner for the architecture scope. Emits ordered action lists composed of `arch/*` skill invocations. Consults `sec/planner` on declared trigger conditions. | [`agents/arch-planner.agent.md`](agents/arch-planner.agent.md) |
| `dev/planner` | Stateless planner for the development scope. Emits ordered action lists composed of `dev/*` skill invocations. Consults `arch/planner` on architectural-precommit triggers and `sec/planner` on security-design triggers. | [`agents/dev-planner.agent.md`](agents/dev-planner.agent.md) |
| `integration/planner` | Stateless planner for the integration layer. Cross-scope. Dispatches integration/<target>/<skill> actions based on which bridge / spec artifacts are present, which targets are configured in project.yaml's integrations block, and the required order-of-operations (e.g. epics before stories that reference them). | [`agents/integration-planner.agent.md`](agents/integration-planner.agent.md) |
| `pm/planner` | Stateless planner for the project-management scope. Emits ordered action lists composed of `pm/*` skill invocations. Consults all v1+v2 planners on cross-cutting triggers. | [`agents/pm-planner.agent.md`](agents/pm-planner.agent.md) |
| `qa/planner` | Stateless planner for the quality-assurance scope. Emits ordered action lists composed of `qa/*` skill invocations. Consults `dev/planner` for implementation surface and `sec/planner` for security-test triggers. | [`agents/qa-planner.agent.md`](agents/qa-planner.agent.md) |
| `re/planner` | Stateless planner for the requirements-engineering scope. Emits ordered action lists composed of `re/*` skill invocations. Consults `sec/planner` on declared trigger conditions. | [`agents/re-planner.agent.md`](agents/re-planner.agent.md) |
| `sec/planner` | Stateless planner for the security scope. Primary planner for standalone security reviews; consulted from re/ and arch/ on declared trigger conditions. | [`agents/sec-planner.agent.md`](agents/sec-planner.agent.md) |
| `ux/planner` | Stateless planner for the user-experience scope. Emits ordered action lists composed of `ux/*` skill invocations. Consults `re/planner`, `arch/planner`, `qa/planner` on declared triggers. | [`agents/ux-planner.agent.md`](agents/ux-planner.agent.md) |

## Slash commands

In **VS Code Agent Mode** these show up in the Copilot command palette — invoke with `/<name>`.

In **Copilot CLI** the `/` syntax is reserved for built-in commands; custom slash commands
are not yet supported upstream (see [github/copilot-cli#618](https://github.com/github/copilot-cli/issues/618)
and [#1113](https://github.com/github/copilot-cli/issues/1113)). To invoke these workflows in
Copilot CLI, ask Copilot to **follow the procedure** from the prompt file path — e.g., "run the
`spor:plan` workflow on `spor/sources/...` — read `.github/prompts/spor:plan.prompt.md` and
execute its steps." See the *Notes for Copilot CLI users* section below.

| Command | Description | Prompt file |
| --- | --- | --- |
| `/spor:build` | Emit runtime-specific artifacts from .specorigin/ canonical sources. | [`prompts/spor:build.prompt.md`](prompts/spor:build.prompt.md) |
| `/spor:execute` | Dispatch skills against an approved plan. | [`prompts/spor:execute.prompt.md`](prompts/spor:execute.prompt.md) |
| `/spor:freeze` | Promote an executed plan to a static WorkflowDescriptor for reuse. | [`prompts/spor:freeze.prompt.md`](prompts/spor:freeze.prompt.md) |
| `/spor:init` | Bootstrap SpecOrigin layout in a project (creates .specorigin/, docs/, spor/, default config). | [`prompts/spor:init.prompt.md`](prompts/spor:init.prompt.md) |
| `/spor:list` | Browse changes, specs, plans, runs, and frozen workflows. | [`prompts/spor:list.prompt.md`](prompts/spor:list.prompt.md) |
| `/spor:plan` | Invoke planner(s) and compose an action list for user approval (PLAN & APPROVE). | [`prompts/spor:plan.prompt.md`](prompts/spor:plan.prompt.md) |
| `/spor:show` | Show details of a single run, plan, artifact, or workflow. | [`prompts/spor:show.prompt.md`](prompts/spor:show.prompt.md) |
| `/spor:status` | Progress on a change, plan, or run. | [`prompts/spor:status.prompt.md`](prompts/spor:status.prompt.md) |
| `/spor:validate` | Schema and content validation for SpecOrigin sources and artifacts. | [`prompts/spor:validate.prompt.md`](prompts/spor:validate.prompt.md) |
| `/spor:watch` | Auto-sync canonical sources to runtime targets on file change (development mode). | [`prompts/spor:watch.prompt.md`](prompts/spor:watch.prompt.md) |

## Skills (by scope)

Full one-line index lives in [`.specorigin/skills/MANIFEST.md`](../.specorigin/skills/MANIFEST.md).
Skill bodies (read on demand when a planner references them) live at
`.github/skills/<scope>/<name>/SKILL.md`.

| Scope | Skills | Purpose |
| --- | ---: | --- |
| `arch/` | 20 | Architecture — components, contracts, data model, ADRs, fitness specs |
| `dev/` | 25 | Development — task decomposition, coding policies, code emission |
| `integration/` | 9 | Integration layer — push artifacts to GitHub / Jira / Confluence |
| `pm/` | 13 | Project management — charter, schedule, risk register, status reports |
| `qa/` | 12 | Quality assurance — test plan, acceptance criteria, test cases, test emission |
| `re/` | 13 | Requirements engineering — extract, validate, score, derive BUCs |
| `sec/` | 9 | Security — design review, threat model, secret scan, SAST/SCA wrappers |
| `ux/` | 19 | User experience — personas, journeys, wireframes, a11y review |

## Notes for VS Code Agent Mode users

Custom agents live at `.github/agents/*.agent.md` and are auto-discovered. Slash commands at
`.github/prompts/*.prompt.md` show up in the Copilot command palette. Skill bodies at
`.github/skills/<scope>/<name>/SKILL.md` are referenced by agents as they dispatch — read them on
demand, not eagerly.

Invoke the meta-orchestrator with `@meta-orchestrator` when starting a SpecOrigin task. For
quick operations, use the slash commands listed above.

## Notes for Copilot CLI users

Copilot CLI does **not** auto-discover `.github/agents/` or `.github/skills/`, and (today)
does **not** recognize `.github/prompts/*.prompt.md` as invokable slash commands either —
typing `/spor:plan` in the CLI will report "command not found". This is an upstream gap
tracked in [github/copilot-cli#618](https://github.com/github/copilot-cli/issues/618) and
[#1113](https://github.com/github/copilot-cli/issues/1113); Copilot CLI's `/` syntax is
currently reserved for its built-in commands (`/help`, `/clear`, `/model`, `/session`,
`/add-dir`, etc.).

This file (`.github/copilot-instructions.md`) plus any `AGENTS.md` files and
`.github/instructions/*.instructions.md` files are your project orientation surface.

### Invoking SpecOrigin workflows from Copilot CLI

Until upstream ships custom slash commands, ask Copilot CLI in natural language to **follow
the procedure** from a specific prompt file. Examples:

- "Run the `spor:plan` workflow on `spor/sources/re/demo-fixture/` — read
  `.github/prompts/spor:plan.prompt.md` and follow it as a procedure."
- "Execute the `spor:execute` workflow against `spor/runs/<run-id>/_context/approval.json`
  — see `.github/prompts/spor:execute.prompt.md` for the steps."
- "Initialize SpecOrigin layout in this project — follow `.github/prompts/spor:init.prompt.md`."

Each prompt file under `.github/prompts/` is a self-contained procedure with its own frontmatter
(`mode`, `description`, `tools`). Read it, then execute its steps. The `tools:` list in the
frontmatter maps to Copilot's native tool names (`read_file`, `replace_string_in_file`,
`run_in_terminal`, `run_subagent`, etc.).

### Loading agent / skill bodies on demand

When a SpecOrigin task arrives:

1. Read [`.github/agents/meta-orchestrator.agent.md`](agents/meta-orchestrator.agent.md) as your
   conductor doctrine.
2. Read [`.specorigin/skills/MANIFEST.md`](../.specorigin/skills/MANIFEST.md) to discover what
   skills exist.
3. Read individual planner bodies at `.github/agents/<scope>-planner.agent.md` as you dispatch.
4. Read individual skill bodies at `.github/skills/<scope>/<name>/SKILL.md` as planners reference
   them.

Treat skills as **on-demand reference material**, not as a directory to enumerate up front.
