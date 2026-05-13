# SpecOrigin container

Runtime container(s) for SpecOrigin work. Bundles a CLI agent + `tsx` + `git`/`jq`/`ripgrep` so you can run interactive sessions, one-shot prompts, or measurement-pipeline jobs without installing the toolchain on the host.

Two variants ship today, mirroring SpecOrigin's dual-runtime architecture (ADR-001 §Runtime-Neutrality):

| Variant | Base image | CLI | Auth path | Image tag (default) |
|---|---|---|---|---|
| **`claude`** *(default)* | `node:20-bookworm-slim` | `@anthropic-ai/claude-code` | `~/.claude/` | `localhost/specorigin-claude:latest` |
| **`copilot`** | `node:22-bookworm-slim` | `@github/copilot` | `~/.copilot/` | `localhost/specorigin-copilot:latest` |

Both variants share the same wrapper, subcommand surface, named-volume pattern, and `--spor` redirect. Per-runtime image definitions live under `containers/<runtime>/`.

> Copilot CLI requires Node 22+ per GitHub's official docs; that's the only structural difference between the two Containerfiles besides the CLI package itself.

## What's inside (both variants)

- Node (20 for claude / 22 for copilot; Debian Bookworm slim base)
- The CLI agent (`@anthropic-ai/claude-code` or `@github/copilot`, latest at build time)
- `tsx` (latest at build time) — runs `.specorigin/scripts/*.ts` and `measurement/baseline/run.ts` directly
- `git`, `ripgrep`, `jq`, `curl`, `ca-certificates`
- Non-root user `specorigin`

What's *not* inside: `gitleaks`, `semgrep`, `trivy`, and other `sec/*` tooling. Add them in a separate variant when you actually want those wrappers to run in-container — see [Extending](#extending).

## Files

```
containers/
  claude/
    Containerfile          # image definition (Claude Code CLI; Node 20)
    entrypoint.sh          # container-side dispatcher
  copilot/
    Containerfile          # image definition (GitHub Copilot CLI; Node 22)
    entrypoint.sh          # container-side dispatcher
  specorigin               # host-side wrapper around `podman run` (runtime-aware)
  README.md                # this file
```

## First-time setup

```sh
# From the project root. Default --runtime is claude.
./containers/specorigin build

# Or explicitly:
./containers/specorigin --runtime claude  build
./containers/specorigin --runtime copilot build

# Open an interactive CLI shell and complete /login once.
# Credentials persist to the specorigin-<runtime> named volume,
# which the wrapper auto-creates on first use.
./containers/specorigin shell                       # claude (default)
./containers/specorigin --runtime copilot shell     # copilot
```

After `/login`, every subsequent invocation of the same runtime reuses the saved credentials. To pass an API key / token directly instead, export the appropriate variable before invoking the wrapper:

| Runtime | Variable | Source |
|---|---|---|
| `claude` | `ANTHROPIC_API_KEY` | https://console.anthropic.com/ |
| `copilot` | `GITHUB_TOKEN` (fine-grained PAT with "Copilot Requests" scope) | https://github.com/settings/tokens |

The wrapper forwards whichever variable is set into the container; the other is ignored.

## Usage

```sh
# Interactive shell (default)
./containers/specorigin
./containers/specorigin shell
./containers/specorigin shell --continue                # passes flags through to `claude`
./containers/specorigin --runtime copilot shell

# One-shot prompt (non-interactive)
./containers/specorigin prompt "Audit this branch for unmerged TODOs"
./containers/specorigin --runtime copilot prompt "Same audit, Copilot's take"

# Headless measurement-pipeline run (runtime-agnostic — runs the local TS harness)
./containers/specorigin measurement --fixture demo-e2e --scopes re,arch,sec

# Arbitrary command in the container (escape hatch)
./containers/specorigin exec bash
./containers/specorigin exec npm test
```

The wrapper auto-detects whether stdin/stdout are TTYs and adds `-it` accordingly, so the same commands work from a terminal or from a script/CI runner.

## Running the same workflow under both runtimes

Both variants share the project workspace (bind-mounted at `/work`) and the cache volume (`specorigin-cache`). Only the per-runtime **auth** volume differs (`specorigin-claude` vs `specorigin-copilot`). This means you can run the same SpecOrigin invocation under either CLI:

```sh
./containers/specorigin                          prompt "extract requirements from spor/sources/re/demo-fixture/"
./containers/specorigin --runtime copilot        prompt "extract requirements from spor/sources/re/demo-fixture/"
```

…and compare outputs, latency, or cost between runtimes. Each runtime's `/login` state persists independently.

## Known gap — Copilot CLI does not yet consume SpecOrigin's runtime artifacts

The Copilot variant's container works (CLI starts, authenticates, the `--spor` bind takes effect, `exec` / `prompt` / `measurement` subcommands all dispatch correctly), **but Copilot CLI uses a different per-project context format than what SpecOrigin's build currently emits**:

| Runtime | Per-project context that SpecOrigin emits | Picked up automatically? |
|---|---|---|
| Claude Code CLI | `.claude/agents/`, `.claude/skills/`, `.claude/commands/` | ✓ |
| Copilot Agent Mode (VS Code, **not** the CLI) | `.github/agents/`, `.github/skills/`, `.github/prompts/`, `.github/instructions/` | ✓ — but only inside the IDE |
| Copilot CLI (standalone) | `copilot-instructions.md` at the workspace root (per Copilot CLI's `/init` convention) | ✗ — SpecOrigin does not emit this file today |

What this means in practice:

- On Copilot CLI's first startup inside the container, you'll see a yellow hint: `No copilot instructions found. Run /init to generate a copilot-instructions.md file for this project.` That's accurate — there isn't one yet.
- The trust prompt asks about `/work` and is normal Copilot UX. Accepting it covers `/work/spor` recursively (no separate prompt for the bind-mounted subtree).
- You can still use the Copilot CLI variant for ad-hoc work in the project tree, and `--spor` sandbox testing functions correctly at the file-system level — but Copilot CLI won't have SpecOrigin's planner / skill / meta-orchestrator context the way Claude Code does. Prompts that rely on those skills won't dispatch through SpecOrigin's framework; they'll be plain Copilot CLI conversations.

**Phase B item — Copilot CLI artifact adapter.** A future release will extend `.specorigin/scripts/build.ts` with a third emission target that maps SpecOrigin's planners / skills into Copilot CLI's instruction format (`copilot-instructions.md` or the closest equivalent). Until that ships, treat the Copilot CLI variant as "container infrastructure is ready; framework integration follows."

## Sandbox testing with `--spor`

By default, SpecOrigin reads source documents from `spor/sources/` and writes runs to `spor/runs/...` inside the project tree. For sandbox testing — or any time you want mock inputs and run outputs to live outside the framework repo — point them at a host directory:

```sh
./containers/specorigin --spor ~/vsc-projects/aibox shell
```
```sh
./containers/specorigin --runtime copilot --spor ~/vsc-projects/aibox shell
```

Inside the container, `/work/spor` is bound to that host path, so:

| Inside the container          | On the host                                |
| ----------------------------- | ------------------------------------------ |
| `/work/spor/sources/foo.pdf`  | `~/vsc-projects/aibox/sources/foo.pdf`  |
| `/work/spor/runs/<run-id>/…`  | `~/vsc-projects/aibox/runs/<run-id>/…`  |
| `/work/spor/artifacts/…`      | `~/vsc-projects/aibox/artifacts/…`      |

The host directory is auto-created if missing. The framework repo's own `spor/` is hidden by the bind for the duration of the container, so nothing the user-facing skills write touches the repo.

The subdirectory layout (`sources`, `runs`, `artifacts`, `archive`) follows the convention defined in [.specorigin/configs/project.yaml](../.specorigin/configs/project.yaml).

`--spor` works identically under both runtimes.

## Environment overrides

| Variable                   | Default                                  | Purpose                                                      |
| -------------------------- | ---------------------------------------- | ------------------------------------------------------------ |
| `SPECORIGIN_RUNTIME`       | `claude`                                 | `claude` \| `copilot` — selects the variant (same as `--runtime`) |
| `SPECORIGIN_IMAGE`         | `localhost/specorigin-<runtime>:latest`  | Image tag to run                                             |
| `SPECORIGIN_AUTH_VOLUME`   | `specorigin-<runtime>`                   | Named volume for the runtime's auth dir                      |
| `SPECORIGIN_CACHE_VOLUME`  | `specorigin-cache`                       | Named volume for `~/.cache` (shared across runtimes)         |
| `SPECORIGIN_WORKSPACE`     | `$PWD`                                   | Path bind-mounted to `/work`                                 |
| `ANTHROPIC_API_KEY`        | (unset)                                  | Forwarded to the container when set (claude variant)         |
| `GITHUB_TOKEN`             | (unset)                                  | Forwarded to the container when set (copilot variant)        |

## macOS Podman notes

The Podman machine VM sits between macOS and the container, which adds two things to know about:

**Clock drift.** The VM clock can drift after macOS sleeps. Run-id timestamps and HTTPS cert validation are sensitive to this. If you see weird auth errors after waking the laptop:

```sh
podman machine ssh -- sudo chronyc -a makestep
```

**SELinux on bind mounts.** The wrapper does *not* set the `:Z` mount label by default. If you hit "Permission denied" reading workspace files from the container, edit [`specorigin`](specorigin) and append `:Z` to the workspace volume:

```sh
--volume "$WORKSPACE:/work:Z"
```

`:Z` re-labels the bind for the container's exclusive use. Don't use `:Z` if you also access those files from another container or from the host concurrently — use `:z` (lowercase, shared) instead.

**File-watcher latency.** Bind-mounted files traverse virtiofs/9p; FS events can be 100–500ms slower than native. SpecOrigin doesn't use file watchers today, but worth knowing if you add tooling that does.

## Extending

To add a third runtime (e.g. Cursor CLI when it ships) or the security toolkit:

1. Create `containers/<name>/Containerfile` + `containers/<name>/entrypoint.sh` modelled on either existing variant.
2. Add a `<name>) ... ;;` arm to the `case "$RUNTIME"` block in [`specorigin`](specorigin) declaring the auth-mount path + default volume name.
3. Build with: `./containers/specorigin --runtime <name> build`.

For the security toolkit (`gitleaks` for `sec/secret-scan`, `semgrep` for `sec/sast-wrapper`, `trivy` for `sec/sca-wrapper`), prefer authoring it as a sibling layer on top of either CLI variant rather than a third runtime — those tools are CLI-agnostic.

Keeping per-CLI tooling in separate runtimes (and `sec/*` tooling in its own variant) keeps build times fast for everyday use.
