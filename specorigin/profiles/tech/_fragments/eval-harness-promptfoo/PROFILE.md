# Fragment: `eval-harness-promptfoo` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Runner-specific conventions for evaluating promptware with **promptfoo**: config layout, the assertion vocabulary an emitted suite may use, ordering rules, threshold declaration, and how adversarial cases are reported.

This fragment exists so `qa/emit-evals` can stay runner-neutral: the skill reads `parameters.tech_profile_effective_path` and emits against whatever the `eval_runner` aspect resolved, exactly as `dev/emit-api` picks Spring Boot vs FastAPI. Per [ADR-012](../../../../../docs/decisions/ADR-012-promptware-as-tech-profile-domain.md) D5.

## When included

- **Project-description-driven composition**: the resolver maps `eval_runner: promptfoo` to this fragment.
- **Explicit `includes`** from the curated umbrella [`tech/agentic-claude-code`](../../agentic-claude-code/).

`eval_runner: inspect` is registered and maps to `tech/_fragments/eval-harness-inspect`, not yet authored — the registry records the intent so the resolver fails with a clear message rather than an unknown-value error. `eval_runner: none` resolves to no fragment.

## What it asserts

- **Co-location**: suites live beside the prompts they exercise; a prompt change without an eval change is reviewable.
- **Ordering**: deterministic assertions before model-graded ones — never pay for a judge a regex could settle.
- **Threshold + n**: every suite declares both, or it is not a gate candidate.
- **Versioned rubrics**: the judge is promptware too; its rubric is version-controlled prompt text.
- **Adversarial slice**: labelled and reported separately, never averaged into task success.
- **Cost and latency** captured per case.

## What it does NOT assert

- **Which model under test, or which grading model.** Project decisions; the fragment requires that the grading model be *declared*, not which one it is.
- **Threshold values.** A pass bar is a project quality decision made by `qa/eval-design`, not a profile constant.
- **That eval thresholds block a release.** They are `advisory` here by construction — enforcement awaits the statistical-gate ADR (ADR-012 D8).
- **CI provider wiring.** Compose `dev/emit-ci-config` for that.

## Maintenance

- promptfoo's assertion vocabulary grows quickly; `assertion_families` is a curated subset chosen for stability, not a mirror of the tool's full list. Extend on demonstrated need.
- When a second runner is authored (`eval-harness-inspect`), check that anything in this fragment that is *not* promptfoo-specific has migrated up to `agentic-tool-use` rather than being duplicated.
