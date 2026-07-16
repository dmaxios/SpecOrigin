#!/usr/bin/env bash
# Container-side mode dispatcher — GitHub Copilot CLI variant.
#
#   shell        — interactive `copilot` (default)
#   prompt ...   — one-shot `copilot -p ...`
#   measurement  — `tsx measurement/baseline/run.ts ...`
#   exec ...     — arbitrary command in the container
#   *            — pass everything to `copilot` unchanged

set -euo pipefail

mode="${1:-shell}"

case "$mode" in
  shell)
    shift || true
    exec copilot "$@"
    ;;
  prompt)
    shift
    exec copilot -p "$@"
    ;;
  measurement)
    shift
    exec tsx measurement/baseline/run.ts "$@"
    ;;
  exec)
    shift
    exec "$@"
    ;;
  *)
    exec copilot "$@"
    ;;
esac
