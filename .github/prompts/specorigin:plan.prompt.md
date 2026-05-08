---
mode: agent
description: Invoke planner(s) and compose an action list for user approval (PLAN & APPROVE).
tools:
- run_subagent
- read_file
- create_file
---
# `/specorigin:plan`

Run a PLAN round: pick a primary scope-planner for the user's intent, allow it to consult peer planners per declared trigger rules, and present the composed action list to the user for approval.

## Procedure

1. Read the user's stated goal (free-form prompt argument or interactive question).
2. Read `.specorigin/configs/specorigin.yaml` for cross-scope policy (caps, retry, consultation rules).
3. Identify the **primary planner** for the goal:
   - Build/extend a system → `re/planner` (or `arch/planner` if requirements are settled).
   - Standalone security review → `sec/planner`.
   - (v2/v3 scopes resolve via the same logic once implemented.)
4. Invoke the primary planner with:
   - `user_goal` (from step 1)
   - `phase_context` (current run state, prior artifacts on disk)
   - `available_skills` (cross-scope manifest)
5. Honour cross-planner consultations the primary requests (per ADR-001 §Cross-Planner-Consultation; 1-hop limit).
6. Compose the result as a `PlannerOutput` (per `schemas/PlannerOutput.schema.yaml`).
7. Present the action list to the user with the rationale for each action and any open clarifications.
8. Wait for explicit user approval. Do **not** dispatch any skill in this command — execution is a separate step (`/specorigin:execute`).

## Notes

- If the planner's `clarifications_needed[]` is non-empty, surface those questions before requesting approval.
- If the planner emits low confidence, surface the confidence signals so the user can decide whether to refine the goal.
- Save the approved plan to `spor/runs/<run-id>/plan.json` for the executor to consume.
