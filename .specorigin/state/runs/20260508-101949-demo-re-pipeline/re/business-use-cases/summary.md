# Business Use Cases — Derivation Summary

**Run:** `20260508-101949-demo-re-pipeline`
**Generated:** 2026-05-08
**Input:** 33 requirements (functional, non-functional, constraint)

---

## BUCs Derived

| ID | Name | Primary Actor | Source Requirements |
|---|---|---|---|
| BUC-0001 | Record inventory movement | Operations user | RE-0001, 0003, 0004, 0007, 0008, 0009, 0026 |
| BUC-0002 | Manage suppliers | Operations user | RE-0010, 0011, 0012, 0013, 0015, 0026, 0028, 0029 |
| BUC-0003 | Monitor inventory and export data | Authorised user | RE-0005, 0006, 0021 |
| BUC-0004 | Generate weekly finance report | System scheduler | RE-0016, 0017, 0018, 0019 |
| BUC-0005 | Manage user access | Admin | RE-0022, 0023, 0026 |

---

## Coverage

- **23 / 33 requirements consumed** (70%) — have ≥ 1 BUC flow step referencing them directly.
- **10 / 33 requirements non-functional-attached** (30%) — NFRs and constraints modelled as BUC preconditions or quality criteria rather than discrete flow steps.
- **0 truly orphaned**, **0 out-of-scope**.

### Non-functional-attached requirements

| Requirement | Kind | Attaches to | Reason |
|---|---|---|---|
| RE-0002 | non-functional | BUC-0001 | 30 s completion quality criterion; enforced at UI layer |
| RE-0014 | constraint | BUC-0002 | One-primary-supplier data invariant; enforced at persistence layer |
| RE-0020 | non-functional | BUC-0003, BUC-0004 | Cross-cutting real-time freshness criterion |
| RE-0024 | constraint | BUC-0005 | Admin role default governance; enforced at provisioning layer |
| RE-0025 | constraint | BUC-0005 | Client-side credential security; enforced at auth/session layer |
| RE-0027 | constraint | BUC-0005 | 7-year audit retention policy; enforced at storage layer |
| RE-0030 | constraint | BUC-0005 | EU data-residency; enforced at deployment configuration |
| RE-0031 | non-functional | BUC-0003 | 2 s screen load; verified at integration-test layer |
| RE-0032 | non-functional | BUC-0003 | 5 concurrent users; verified at load-test layer |
| RE-0033 | non-functional | BUC-0001 | Weekly throughput (≥300 receive, ≥200 ship); verified at load-test layer |

---

## Notable Design Decisions

- **GDPR right-to-erasure** is modelled as an alternative flow on BUC-0002 (Manage suppliers) rather than a standalone BUC, because it is a data-management action on the supplier entity by an authorised actor. RE-0028 and RE-0029 are consumed by this alt flow.
- **Ship record correction** is modelled as a system-rejection alternative flow on BUC-0001 to explicitly capture constraint RE-0009 without elevating it to its own BUC.
- **RE-0026** (immutable audit log) is cross-cutting: consumed by BUC-0001, BUC-0002, and BUC-0005, where it drives a dedicated audit-log step in each flow.
- **Weekly finance report** is actor-attributed to "System scheduler" because RE-0016–0018 describe fully automated, time-triggered generation. The Finance role is a consumer of the output, not the initiator of the BUC.
- **RE-0009** (ship records not correctable) is treated as a consumed constraint because it drives a concrete system-rejection step in BUC-0001's alternative flow, not merely a precondition.
