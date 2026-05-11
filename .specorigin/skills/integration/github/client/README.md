# `integration/github/client/`

Shared auth + API client + rate-limit helper for all `integration/github/*` skills. **Not a skill** (no SKILL.md); imported by sibling skills via `consumes_helper: github/client` in frontmatter.

## Transport options

Pick one based on your environment; skills don't care which is in use:

| Transport | When | Setup | Secrets visible to framework |
|---|---|---|---|
| **`gh` CLI** *(default; recommended for dev workstations)* | Local dev or any CI where `gh` is installed | One-time `gh auth login` (browser OAuth). Client shells out to `gh api ...`. | None — `gh` owns the token via OS keychain |
| **PAT** | Server / CI without `gh` | Create fine-grained PAT; export `GITHUB_TOKEN` | Yes (the PAT) |
| **GitHub App** | Mid-team and above; org-scale access | Install App; export `GITHUB_APP_ID` + private key path + installation id | Yes (private key + installation id) |
| **VS Code `authentication` API** | Code running inside the VS Code extension host | Operator signs into GitHub via VS Code Settings → Accounts | None — VS Code holds the OAuth token in OS keychain |
| **OAuth Device Flow** | Framework-initiated portable flow | Framework prints URL + code; user authorizes in browser; token cached in OS keychain | None after first authorization |
| **GitHub MCP server** | When the official server stabilizes | Operator authorizes the MCP server via OAuth once | None |

**Default: `gh-cli`.** Assumes `gh` is on PATH and the operator has run `gh auth login` previously. When `gh` is not available, the client fails fast with an actionable error pointing at `gh auth login` OR at setting `GITHUB_TRANSPORT` to one of the alternatives (`pat`, `app`, `vscode`, `device-flow`, `mcp`).

Operator overrides via env var `GITHUB_TRANSPORT=gh-cli | pat | app | vscode | device-flow | mcp`. The transport is selected at client construction time; the skill-facing client contract (below) is identical across transports.

## Auth pattern (PAT + GitHub App transports)

Two supported auth modes; operator picks one and configures via environment.

### Mode 1 — Personal Access Token (PAT) — recommended for solo / small-team

Operator creates a fine-grained PAT with the scopes the sibling skills need:

| Sibling skill | Required scopes |
|---|---|
| `create-issues` | `issues:write`, `metadata:read` |
| `open-prs` (Phase B) | `contents:write`, `pull-requests:write`, `metadata:read` |
| `push-workflows` (Phase B) | `contents:write`, `actions:write`, `workflows:write` |
| `sync-labels` (Phase B) | `issues:write`, `metadata:read` |

Operator exports:

```bash
export GITHUB_TOKEN="github_pat_..."
export GITHUB_REPOSITORY="owner/repo"
```

### Mode 2 — GitHub App — recommended for mid-team and above

Operator installs a GitHub App on the repo (or org); the client exchanges the App's private key + installation ID for short-lived installation tokens. Env:

```bash
export GITHUB_APP_ID="..."
export GITHUB_APP_PRIVATE_KEY_PATH="/path/to/private-key.pem"
export GITHUB_APP_INSTALLATION_ID="..."
export GITHUB_REPOSITORY="owner/repo"
```

Mode auto-detected by client: `GITHUB_APP_ID` present → App mode; else `GITHUB_TOKEN` → PAT mode; neither → fail with actionable error.

## Client contract

The client exposes a minimal Octokit-style interface. Methods sibling skills are expected to call:

**Writes (Phase A):**
```
client.issues.create({ title, body, labels, assignees, milestone })
client.issues.update({ issue_number, ... })
client.search.issuesAndPullRequests({ q })   // for idempotency-by-source-id lookups
```

**Reads (Phase A+):**
```
client.issues.list({ labels, state, milestone, assignee, since, per_page, page })  // paginated
client.issues.listComments({ issue_number, per_page, page })                       // paginated
client.pulls.list({ state, base, head, sort, per_page, page })                     // paginated
client.pulls.get({ pull_number })                                                  // diff stats + merge info
client.pulls.listReviews({ pull_number, per_page, page })
client.pulls.listReviewComments({ pull_number, per_page, page })
client.labels.list({ per_page })
```

Phase B additions (TBD): `pulls.create`, `repos.createOrUpdateFileContents`, `repos.createRelease`, `repos.listReleases`.

## Rate-limit handling

The client transparently:

1. **Reads** `X-RateLimit-Remaining` / `X-RateLimit-Reset` headers on every response.
2. **Pauses** when remaining < 10 until reset, with a warning logged to the skill's summary.md.
3. **Backs off exponentially** on 403 with `X-RateLimit-Remaining: 0`, on 429 (secondary rate limit), and on 5xx — base delay 1s, factor 2, max 60s, max 5 retries.
4. **Respects** `Retry-After` header when present.
5. **Surfaces** unrecoverable errors to the caller; skill records them in manifest as `status: failed`.

## Conditional requests (efficiency)

For idempotency lookups, the client uses ETag-based conditional requests (`If-None-Match`) when revisiting recently-fetched resources. A 304 response is treated as "exists, unchanged" and counted as `status: exists` without paying for a full payload.

## Secret hygiene

The client **never** logs the token, App private key, or installation ID. Authorization headers are redacted from any error message that leaks to the caller. The operator's responsibility: don't commit `.env` files; don't paste tokens into Issues, Slack, or chat logs.

## Versioning

Pinned to GitHub REST API `2022-11-28` (the current stable version as of 2026-05-11). API version is sent in every request via `X-GitHub-Api-Version` header. When GitHub deprecates the version, the client emits a one-time warning per run.

## Sibling skills

- `create-issues/` — Phase A write (live)
- `read-issues/`, `read-prs/` — Phase A+ reads (live)
- `open-prs/`, `publish-releases/`, `push-workflows/`, `sync-labels/`, `read-releases/` — Phase B/C (planned per `integration/MANIFEST.md`)
