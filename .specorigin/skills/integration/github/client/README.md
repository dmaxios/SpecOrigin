# `integration/github/client/`

Shared API client + rate-limit helper for all `integration/github/*` skills. **Not a skill** (no SKILL.md); imported by sibling skills via `consumes_helper: github/client` in frontmatter.

## Transport

Standard transport: **`gh` CLI**. The client shells out to `gh api ...` for every GitHub API call. `gh` handles authentication via the OS keychain (Keychain on macOS, Credential Manager on Windows, libsecret on Linux) after a one-time `gh auth login`. The framework reads no GitHub credentials from env vars — `gh` is the credential carrier.

### Setup

One-time per operator workstation:

```bash
gh auth login    # browser OAuth flow; gh stores the token in OS keychain
```

That's it. Verify with `gh auth status`.

### Required env vars (operational, not auth)

```bash
export GITHUB_REPOSITORY="owner/repo"   # which repository the skills target
```

When `gh` is not on PATH or the operator hasn't run `gh auth login`, the client fails fast with an actionable error pointing at the setup steps above.

### Out of scope for this version

Alternative transports — PAT, GitHub App, VS Code authentication API, OAuth Device Flow, GitHub MCP server — are not implemented. Add later if a deployment environment requires one (e.g. a CI runner without `gh` installed). Adding a new transport would extend the `client/` implementation without changing any skill code.

## Client contract

The client exposes an Octokit-style interface. Methods sibling skills call:

**Writes:**
```
client.issues.create({ title, body, labels, assignees, milestone })
client.issues.update({ issue_number, ... })
client.search.issuesAndPullRequests({ q })   // for idempotency-by-source-id lookups
```

**Reads:**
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

1. **Reads** `X-RateLimit-Remaining` / `X-RateLimit-Reset` headers (surfaced by `gh api`) on every response.
2. **Pauses** when remaining < 10 until reset, with a warning logged to the skill's `summary.md`.
3. **Backs off exponentially** on `403` with `X-RateLimit-Remaining: 0`, on `429` (secondary rate limit), and on `5xx` — base delay 1s, factor 2, max 60s, max 5 retries.
4. **Respects** `Retry-After` header when present.
5. **Surfaces** unrecoverable errors to the caller; skill records them in manifest as `status: failed`.

## Conditional requests

For idempotency lookups, the client uses ETag-based conditional requests (`If-None-Match`) when revisiting recently-fetched resources. A `304` response is treated as "exists, unchanged" and counted as `status: exists` without paying for a full payload.

## Secret hygiene

The framework never sees a GitHub token — `gh` reads it from the OS keychain and uses it transparently. Skill manifests, summaries, and any framework-emitted output contain no credentials. The operator's responsibility: don't paste tokens into Issues, Slack, or chat logs.

## Versioning

Pinned to GitHub REST API `2022-11-28`. API version is sent via `X-GitHub-Api-Version`. When GitHub deprecates the version, the client emits a one-time warning per run.

## Sibling skills

- `create-issues/` — write (live)
- `read-issues/`, `read-prs/` — reads (live)
- `open-prs/`, `publish-releases/`, `push-workflows/`, `sync-labels/`, `read-releases/` — Phase B/C (planned per `integration/MANIFEST.md`)
