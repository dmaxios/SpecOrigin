# SpecOrigin container

Runtime container for SpecOrigin work. Bundles Claude Code CLI + tsx + git/jq/ripgrep so you can run interactive sessions, one-shot prompts, or measurement-pipeline jobs without installing the toolchain on the host.

## What's inside

- Node 20 (Debian Bookworm slim base)
- `@anthropic-ai/claude-code` (latest at build time)
- `tsx` (latest at build time) — runs `.specorigin/scripts/*.ts` and `measurement/baseline/run.ts` directly
- `git`, `ripgrep`, `jq`, `curl`, `ca-certificates`
- Non-root user `specorigin` (UID assigned at build time; the `node` base image already claims 1000)

What's *not* inside: `gitleaks`, `semgrep`, `trivy`, and other `sec/*` tooling. Add them in a separate variant when you actually want those wrappers to run in-container — see [Extending](#extending).

## Files

- [Containerfile](Containerfile) — image definition
- [entrypoint.sh](entrypoint.sh) — container-side mode dispatcher
- [specorigin](specorigin) — host-side wrapper around `podman run`
- [README.md](README.md) — this file

## First-time setup

```sh
# From the project root.
./containers/specorigin build

# Open an interactive Claude Code shell and complete /login once.
# Credentials persist to the specorigin-claude named volume,
# which the wrapper auto-creates on first use.
./containers/specorigin shell
```

After `/login`, every subsequent invocation reuses the saved credentials. To pass an API key directly instead, export `ANTHROPIC_API_KEY` before invoking the wrapper — it gets forwarded into the container.

## Usage

```sh
# Interactive shell (default)
./containers/specorigin
./containers/specorigin shell
./containers/specorigin shell --continue   # passes flags through to `claude`

# One-shot prompt (non-interactive)
./containers/specorigin prompt "Audit this branch for unmerged TODOs"

# Headless measurement-pipeline run
./containers/specorigin measurement --fixture demo-e2e --scopes re,arch,sec

# Arbitrary command in the container (escape hatch)
./containers/specorigin exec bash
./containers/specorigin exec npm test
```

The wrapper auto-detects whether stdin/stdout are TTYs and adds `-it` accordingly, so the same commands work from a terminal or from a script/CI runner.

## Sandbox testing with `--spor`

By default, SpecOrigin reads source documents from `spor/sources/` and writes runs to `spor/runs/...` inside the project tree. For sandbox testing — or any time you want mock inputs and run outputs to live outside the framework repo — point them at a host directory:

```sh
./containers/specorigin --spor ~/vsc-projects/ai-space shell
```

Inside the container, `/work/spor` is bound to that host path, so:

| Inside the container          | On the host                                |
| ----------------------------- | ------------------------------------------ |
| `/work/spor/sources/foo.pdf`  | `~/vsc-projects/ai-space/sources/foo.pdf`  |
| `/work/spor/runs/<run-id>/…`  | `~/vsc-projects/ai-space/runs/<run-id>/…`  |
| `/work/spor/artifacts/…`      | `~/vsc-projects/ai-space/artifacts/…`      |

The host directory is auto-created if missing. The framework repo's own `spor/` is hidden by the bind for the duration of the container, so nothing the user-facing skills write touches the repo.

The subdirectory layout (`sources`, `runs`, `artifacts`, `archive`) follows the convention defined in [.specorigin/configs/project.yaml](../.specorigin/configs/project.yaml).

## Environment overrides

| Variable                   | Default                       | Purpose                                                      |
| -------------------------- | ----------------------------- | ------------------------------------------------------------ |
| `SPECORIGIN_IMAGE`         | `localhost/specorigin:latest` | Image tag to run                                             |
| `SPECORIGIN_CLAUDE_VOLUME` | `specorigin-claude`           | Named volume for `~/.claude`                                 |
| `SPECORIGIN_CACHE_VOLUME`  | `specorigin-cache`            | Named volume for `~/.cache`                                  |
| `SPECORIGIN_WORKSPACE`     | `$PWD`                        | Path bind-mounted to `/work`                                 |
| `ANTHROPIC_API_KEY`        | (unset)                       | Pass an API key directly instead of using interactive `/login` |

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

To add the security toolkit (`gitleaks` for `sec/secret-scan`, `semgrep` for `sec/sast-wrapper`, `trivy` for `sec/sca-wrapper`):

1. Copy [`Containerfile`](Containerfile) to `Containerfile.sec`.
2. Add the install steps after the apt block (each tool ships prebuilt Linux binaries).
3. Build with a different tag:
   ```sh
   podman build -f containers/Containerfile.sec -t localhost/specorigin-sec:latest containers/
   ```
4. Use it via `SPECORIGIN_IMAGE=localhost/specorigin-sec:latest ./containers/specorigin ...`.

Keeping the security tooling in a variant rather than the base keeps build times fast for everyday use.
