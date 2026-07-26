# Adding a skill — authoring roadmap

The checklist for adding a skill to the catalog. Most steps are CI-enforced — the suite tells you what you missed; this page tells you in advance.

## Quick checklist

- [ ] Name chosen: `<scope>/<kebab-name>`, no leaf collision worth worrying about, distinct from neighbors
- [ ] `specorigin/skills/<scope>/<name>/SKILL.md` created with frontmatter: `name`, `description` (≤300), `kind`, `exec`, `consumes:`, `produces:` (+ `layer:` and its required fields if bridge/integration)
- [ ] Body has all six sections: When to Use · Prerequisites · Skill Execution · Outputs · Error Handling · Definition of Done
- [ ] `<!-- include: path-discipline.md -->` present
- [ ] Paths use placement tokens only (`<run-dir>`, `<sources-dir>`, …) — no literal data root
- [ ] "What this skill is NOT for" stated in When to Use (planners route on it)
- [ ] Optional flags decided consciously: `standalone:` (+ `## Standalone` section), `promotes_to:`, `security_gates:`, `consumes_extra:`
- [ ] Status entry added to `configs/skill-statuses.yaml`
- [ ] Wired into `skills/<scope>/plan/SKILL.md` Planning-logic (when is it emitted, conditional on what?)
- [ ] `npm run build:manifest` && `npm run bootstrap-check:compute` && `npm run build`
- [ ] `npm run ci` green
- [ ] One branch, one commit (canonical + lock + emissions together), merge to `develop`

Details for each item below.

## 1. Author `specorigin/skills/<scope>/<name>/SKILL.md`

**Frontmatter** (validated against [`SkillFrontmatter.schema.yaml`](../../specorigin/schemas/SkillFrontmatter.schema.yaml)):

| Field | Rule |
|---|---|
| `name` | `<scope>/<kebab-name>` — the canonical identity. Emissions kebab it and preserve it in `metadata.canonical_name`; never reuse an existing leaf across scopes carelessly (registry names flatten). |
| `description` | ≤ 300 chars, one line, information-dense — planners plan against it. |
| `kind` / `exec` | **Mandatory** (ADR-009, CI-pinned). `capability` unless the skill composes other skills' work. `exec: deterministic` only when the output is a pure function of inputs a script could produce. |
| `consumes:` / `produces:` | Run-relative paths (`<scope>/<skill>/<file>`). The DAG validator enforces produces-uniqueness and consumer↔producer **exact match** — a typo'd filename fails CI, by design. |
| `layer:` | Omit for spec (default). `bridge` requires `consumes` (+ `delegation`, `max_iterations` when `subagent`). `integration` requires the full ADR-007 contract. |
| Optional | `standalone:` (plugin/MCP exposure — requires `kind: capability`, forbidden with `emits_external: true`, and a `## Standalone` body section), `promotes_to:` (docs-tree destination for `spor:promote`), `security_gates:`, `consumes_extra:` (read-set audit). |

**Body**: the six-section skeleton — `When to Use`, `Prerequisites`, `Skill Execution`, `Outputs`, `Error Handling`, `Definition of Done` — plus:

- `<!-- include: path-discipline.md -->` — universal coverage is CI-enforced.
- **Placement tokens only** (`<run-dir>`, `<sources-dir>`, `<artifacts-dir>`, `<audit-dir>`) — a literal data root in the body fails CI.
- Distinguish the skill from its neighbors explicitly (what it is *not* for) — planners route on this.

## 2. Register and wire

- Add the skill to [`configs/skill-statuses.yaml`](../../specorigin/configs/skill-statuses.yaml) (else the manifest shows `?`).
- Wire it into `skills/<scope>/plan/SKILL.md`'s Planning-logic patterns — when should the planner emit it, conditional on what? An unwired skill is dead catalog weight.

## 3. Regenerate and verify

```bash
npm run build:manifest            # scope MANIFESTs
npm run bootstrap-check:compute   # tamper-evidence lock (pre-commit enforces sync)
npm run build                     # runtime emissions (.claude/, .github/)
npm run ci                        # the whole doctrine suite
```

CI will catch: schema violations, missing `kind`/`exec`, missing path-discipline include, literal data roots, DAG mismatches, lock drift, standalone-contract violations, and stale emissions.

## 4. Invoking what you just authored

Two emitted forms, and only one is registry-invocable:

| Form | Shape | How it is reached |
|---|---|---|
| In-repo runtime tree (`.claude/skills/<scope>/<name>/`) | nested, unprefixed | **File read.** The orchestrator opens the SKILL.md and executes its procedure ([`orchestrator.md`](../../specorigin/orchestrator/orchestrator.md) §Dispatch). Deliberately *not* registered as a host skill — ADR-010's 2026-07-19 amendment. |
| Plugin pack (`dist/plugin/spor/skills/spor-<scope>-<name>/`) | flat, `spor-` prefixed | **Registry.** This is the à-la-carte form the `standalone:` contract targets (ADR-010 D5/D6). |

So a nested skill will not appear in a host's skill list, and asking an agent to "use the `<scope>/<name>` skill" fails unless it reads the file. That is by design, not a gap — but it surprised the D7 probe, so it is written down here.

### Checking frontmatter — grep the canonical tree, never the emissions

Runtime emissions fold non-standard frontmatter under `metadata:` (Agent Skills spec), so `^promotes_to:` matches in `specorigin/skills/…/SKILL.md` and **does not match** in `.claude/skills/…/SKILL.md`. A field that looks absent in an emission is usually present canonically. The same applies to `kind`, `exec`, `standalone`, `requires_aspects`, `consumes`, `produces`.

Related trap: `dist/plugin/` is gitignored and only rebuilt on demand, so a stale pack reads as missing skills. Regenerate before concluding anything from it.

## 5. Land it

One branch, one commit including the regenerated lock + emissions, full CI green, merge to `develop`. Worked example: the `re/groundedness-check` commit.
