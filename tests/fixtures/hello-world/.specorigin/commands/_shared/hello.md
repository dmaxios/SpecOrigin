---
name: hello
description: Trivial smoke-test command. Echoes a fixed string to verify the build pipeline.
tools: [read, bash]
---

# `/hello`

Smoke-test command for SpecOrigin's dual-runtime build pipeline. Has no real effect; exists so the build step has at least one canonical source to transform.

## Procedure

1. Echo `hello, specorigin` to stdout.
2. Exit zero.
