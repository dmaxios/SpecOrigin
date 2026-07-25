# Emitted-code placement — where generated code lives under the three-roots model

- **Date:** 2026-07-25
- **Type:** analysis (closes the pre-ADR-010 "codebase container" question; doctrine folded into `configs/paths.yaml` notes + `templates/_shared/path-tokens.md` same day)
- **Origin:** early workbench sessions emitted code into `pre-specorigin/{project-name}/` — inside the framework repo. Two containers were considered then: a `codebase/` folder inside the data container, or codebase and container as siblings.

## Answer in one line

The container question dissolves under ADR-010: **the workspace root itself is the container.** Emitted code belongs to the target repo's own source tree — never to `.specorigin/` (state/audit), never to `docs/specorigin/` (promoted docs), never to the framework repo.

## Doctrine

1. **Three roots, one home for code.** `.specorigin/` holds run state and WORM audit — mixing code in breaks the placement map and run-layout doctrine. `docs/specorigin/` receives *promoted docs* via zero-transformation copy — code is not promotable. Code enters a repo through the other door: governed integration (ADR-007 — dry-run manifest → `specorigin/…` branch → PR).
2. **Runs stage, repos own.** During a run, emitted files are ordinary run artifacts under `<run-dir>/<scope>/<skill-name>/`. That is a staging area; the durable home is the workspace source tree, reached only via integration.
3. **The framework repo is never a target.** Emitting code into it (the original problem) is wrong by definition — the framework root is the read-only product; workbench sessions run against targets.

## Brownfield vs. greenfield

- **Brownfield:** the source tree exists with its own conventions; emitted code (`dev/emit-*`, `emit-ci-config`, scaffold additions) lands at the paths those conventions dictate, via the governed write path. A parallel `codebase/` folder would fork the source of truth — no legitimate use.
- **Greenfield, target repo exists (even empty):** identical — anchor it, let tech-selection + scaffold define the layout; greenfield is brownfield of an empty repo.
- **Greenfield, no repo yet** (the case that produced the original problem): make the workspace exist *before* code is emitted — create `<project-name>/` as a sibling outside the framework repo, run consent-gated `bootstrap-anchor`, then proceed as above. No homeless-code container is ever needed.

## Verdict on the historical options

- *Option 1 — `codebase/` inside the data container:* **rejected** — containers hold state and promoted docs, never the product.
- *Option 2 — codebase and container share a root:* **vindicated and generalized** — the workspace root holds the source tree with `.specorigin/` + `docs/specorigin/` as siblings; this is the shipped model.

## Residual open point

Default location for the repo-less greenfield workspace (configured projects-parent vs. always operator-specified) — a small `spor:init` UX decision, not a placement-map one.
