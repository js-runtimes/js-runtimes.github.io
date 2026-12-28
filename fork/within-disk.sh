#!/usr/bin/env bash
# Runs a command and stops it when less than 2 GB of the disk are free, and says what took the space: fork/within-disk.sh <command> [argument ...]
# On a full disk GitHub's runner itself ends, and not even the log of the job is left. Programs that crash don't leave their memory behind.
set -euo pipefail

ulimit -c 0
"$@" &
command=$!
while sleep 20; kill -0 "$command" 2> /dev/null; do
  [ "$(df --output=avail -BM / | tail -1 | tr -dc 0-9)" -lt 2048 ] || continue
  sudo du -xh --threshold=500M / 2> /dev/null | sort -h | tail -30
  sudo pkill -TERM -f fork/run-part.mjs
  sudo pkill -KILL -f runner/index.js
done
wait "$command"
