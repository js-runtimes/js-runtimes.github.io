#!/usr/bin/env bash
# Runs a command and all that it starts within the machine's memory less 2 GB: fork/within-memory.sh <command> [argument ...]
# If they need more, Linux ends the largest one of them, such as a compiler, whose program or test then fails. Without
# this limit GitHub's runner itself starves, and the results of the whole job are lost.
set -euo pipefail

megabytes=$(( $(awk '/^MemTotal/ { print $2 }' /proc/meminfo) / 1024 - 2048 ))
exec sudo --preserve-env env "PATH=$PATH" systemd-run --scope --quiet --collect --uid="$(id -u)" --gid="$(id -g)" \
  -p MemoryMax="${megabytes}M" -p MemorySwapMax=0 -p OOMPolicy=continue -- "$@"
