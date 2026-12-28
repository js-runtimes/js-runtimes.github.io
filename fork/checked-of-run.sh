#!/usr/bin/env bash
# Downloads what a run has checked so far, a folder for each engine: fork/checked-of-run.sh <run> <folder>. Needs GH_TOKEN and GH_REPO.
# The action download-artifact makes no folder if there is only one, and then nothing says which engine it is.
set -euo pipefail

for page in 1 2 3; do
  gh api "repos/$GH_REPO/actions/runs/$1/artifacts?per_page=100&page=$page" --jq '.artifacts[] | select(.name | startswith("checked-")) | "\(.id) \(.name | ltrimstr("checked-"))"'
done | while read -r id engine; do
  gh api "repos/$GH_REPO/actions/artifacts/$id/zip" > "$RUNNER_TEMP/checked.zip"
  mkdir -p "$2/$engine"
  unzip -qo "$RUNNER_TEMP/checked.zip" -d "$2/$engine"
done
