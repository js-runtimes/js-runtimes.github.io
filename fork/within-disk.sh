#!/usr/bin/env bash
# Runs a command and stops it when less than 4 GB of the disk are free, and says what took the space: fork/within-disk.sh <command> [argument ...]
# On a full disk GitHub's runner itself ends, and not even the log of the job is left. Programs that crash don't leave their memory behind,
# and a compiler or test that writes without an end is stopped at 500 MB.
set -euo pipefail

ulimit -c 0 -f 512000
"$@" &
command=$!
while sleep 5; kill -0 "$command" 2> /dev/null; do
  [ "$(df --output=avail -BM / | tail -1 | tr -dc 0-9)" -lt 4096 ] || continue
  sudo du -xh --threshold=300M / 2> /dev/null | sort -h | tail -30
  # the brackets keep pkill from finding its own command line
  sudo pkill -TERM -f 'fork/[r]un-part.mjs' || true
  sudo pkill -KILL -f '[r]unner/index.js' || true
done
wait "$command"
