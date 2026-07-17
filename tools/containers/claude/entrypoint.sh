#!/usr/bin/env bash
# Container-side mode dispatcher.
#
#   shell        — interactive `claude` (default)
#   prompt ...   — one-shot `claude -p ...`
#   measurement  — `tsx measurement/baseline/run.ts ...`
#   exec ...     — arbitrary command in the container
#   *            — pass everything to `claude` unchanged

set -euo pipefail

mode="${1:-shell}"

case "$mode" in
  shell)
    shift || true
    exec claude "$@"
    ;;
  prompt)
    shift
    exec claude -p "$@"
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
    exec claude "$@"
    ;;
esac
