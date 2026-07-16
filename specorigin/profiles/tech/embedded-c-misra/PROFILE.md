# Profile: `embedded-c-misra` (tech)

**Kind:** tech
**Version:** 1.0.0
**Owner:** SpecOrigin reference profiles working group
**Valid until:** 2026-11-09 (12-month review cadence per ADR-004)

## When to use

Use this profile for **embedded firmware** projects with these properties:

- **Language:** C (C11 or C17 typical; C99 acceptable for legacy MCU toolchains).
- **Coding rules:** MISRA-C 2012 (Amendment 3) — violations require deviation records.
- **Memory model:** No dynamic memory allocation post-initialization (`malloc`/`free` forbidden in steady-state code paths).
- **Concurrency model:** Bare-metal interrupt handlers OR an RTOS (FreeRTOS, Zephyr, ThreadX, etc.). No general-purpose OS threading primitives.
- **Build environment:** Cross-compilation; deterministic build flags; reproducible binary outputs.
- **Deployment:** Flashed to ROM/Flash on target microcontroller; no runtime dependency fetch; no over-network code update except through dedicated bootloader path.

## When NOT to use

- **Firmware in Rust** — use `embedded-rust-no-std` (when authored) for Rust + `no_std` projects.
- **Firmware in C++** — use `embedded-cpp-misra` (when authored) for C++ projects with MISRA-C++ rules.
- **Application-layer C** (e.g. CLI tools, server-side C) — use `cli-c-posix` (when authored) or general C profile.
- **Linux user-space embedded** — use a different profile that allows malloc/free and POSIX threading.

## What this profile asserts

- C11 (preferred) or C17, with strict MISRA-C 2012 conformance + Amendment 3.
- Static analysis is mandatory — Coverity, Polyspace, LDRA, or open-source equivalents (cppcheck + clang-static-analyzer) for projects with budget constraints.
- No dynamic allocation in steady-state code (post-init).
- Reentrancy and interrupt-safety analyzed per function (annotation-style or static-analysis-driven).
- Deterministic timing — worst-case execution time (WCET) analyzed for any function called from an ISR or with hard real-time constraints.
- Reproducible builds — captured toolchain version, build flags, and dependency manifest in version control.

## What this profile leaves to industry

- Coverage targets — industry profile asserts (e.g. medical Class B = 100% statement, Class C = MC/DC; automotive ISO 26262 ASIL-D = MC/DC).
- Hazard analysis — industry profile drives `pm/risk-register` methodology.
- Audit retention — industry profile sets duration.

## Tools (defaults; project may pin differently)

| Concern             | Default tool                                     | Notes                                              |
| ------------------- | ------------------------------------------------ | -------------------------------------------------- |
| Compiler            | GCC (arm-none-eabi-gcc, similar) or vendor       | Vendor compilers (IAR, Keil, etc.) acceptable     |
| Static analysis     | cppcheck + clang-static-analyzer (FOSS); Coverity / Polyspace / LDRA (commercial) | Commercial preferred for safety-critical |
| MISRA enforcement   | LDRA, PRQA QA-C, Polyspace Bug Finder            | At minimum, an automated MISRA-C 2012 checker      |
| Unit tests          | Unity + Ceedling, or CMock                       | Catch / GoogleTest unsuitable (C++)                |
| Integration tests   | Hardware-in-the-loop (HIL) bench OR target-on-host emulation | Real-hardware tests for timing assertions |
| Build              | CMake, make, or vendor IDE batch builds          | Reproducibility (captured toolchain version) is the requirement, not the tool. |
| Lockfile / SBOM     | Per-vendor (e.g. west.yml for Zephyr); SPDX SBOM at minimum | Network fetch at build forbidden by industry profiles like medical-device-iec62304. |

## Why no malloc

Dynamic allocation in embedded systems introduces:
- Fragmentation over device lifetime → eventual allocation failure.
- Non-deterministic timing → conflicts with hard-real-time constraints.
- Difficulty in static analysis of memory-bound behavior.

Boot-time pool / arena allocation is allowed; steady-state malloc/free is not. Static analysis enforces.

## Maintenance notes

- 12-month cadence covers MISRA-C amendment cycles (Amendment 4 anticipated; this profile will absorb upon publication) and toolchain version churn.
- Adding a new RTOS (e.g. ThreadX with new safety certification) is a v1.x increment, not a major bump.
- Switching from MISRA-C to a different coding-rules regime (e.g. CERT-C) would be a major-version bump or a fork to a sibling profile.
