# Security policy

## Reporting a vulnerability

Please report suspected vulnerabilities privately through GitHub's **private vulnerability reporting**: [open a draft advisory](https://github.com/promptware-works/SpecOrigin/security/advisories/new) (repository *Security* tab → *Report a vulnerability*). Do not open public issues for security reports. You'll receive an acknowledgment within a few days; pre-1.0, fixes land on `develop` and ship with the next tagged release.

## Threat model (summary)

SpecOrigin is agentic promptware: LLM planners and skills operate over user-supplied documents and write into repositories. The primary threat classes and the shipped mitigations:

| Threat | Mitigation |
|---|---|
| **Prompt injection via source documents** | Pre-planner input scan (`scan-sources.ts`) flags injection patterns before any planner reads sources; `block`-severity findings halt the run pending explicit operator override. |
| **Skill overreach (reading beyond declared inputs)** | Path-discipline doctrine in every skill + declarative allowed-read-set (`consumes`/`consumes_extra`) + post-dispatch forensic audit (`audit-read-set.ts`). |
| **Malicious / defective artifacts** | Per-artifact security gates (declarative rule table, `block` halts dispatch); schema validation before write via the `write-artifact.ts` choke-point. |
| **Consultation latency oracle** | Security/integration consultation timeouts default to `block`, never silent assent (CI-pinned). |
| **Cost denial-of-service via planner loops** | Circuit breaker on consecutive invalid planner outputs; consultation caps per round. |
| **Tampering with framework or outputs** | Bootstrap lock (hashes schemas, skills, configs, scripts incl. integration clients); run-lock hash chain over planner outputs, approvals, and artifacts; append-only hash-chained integration ledger; promotion provenance sidecars re-verified by the target gate (post-promotion edits fail CI). |
| **Ungoverned writes to target repos** | Workspace writes exclusively via `integration/git`: namespace-bound branches, dry-run-first, idempotency, PLAN & APPROVE with approval hashes, no silent retries. |
| **Secrets leakage** | No tokens in env-config or manifests (`gh` keychain transport); secret-hygiene gate on integration manifests; `sec/secret-scan` skill; full-history scan documented in [docs/assessment/2026-07-19-history-audit.md](docs/assessment/2026-07-19-history-audit.md). |

Deeper analysis: [docs/assessment/2026-05-13-security-architecture-assessment.md](docs/assessment/2026-05-13-security-architecture-assessment.md).

## Scope caveats (pre-1.0)

- Path-discipline enforcement is forensic (post-dispatch detection), not real-time interception — harness-level hooks are the planned upgrade (ADR-008 Phase 2).
- Standalone skills used outside the envelope (plugin/MCP channels) run without gate policy — governance is advisory there by design and documented per skill.
