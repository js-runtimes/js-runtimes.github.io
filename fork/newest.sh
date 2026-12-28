#!/usr/bin/env bash
# Downloads the newest artifact with a name, if there is one: fork/newest.sh <name> <folder>. Needs GH_TOKEN and GH_REPO.
# With BEFORE, a time such as 2026-12-27T14:00:00Z, it is the newest one of then.
set -euo pipefail

id=$(for page in 1 ${BEFORE:+2 3 4}; do
  gh api "repos/$GH_REPO/actions/artifacts?name=$1&per_page=100&page=$page" --jq '.artifacts[] | select(.expired | not)'
done | jq -s --arg before "${BEFORE:-9999}" 'map(select(.created_at <= $before)) | max_by(.created_at) | .id // empty')
[ -n "$id" ] || exit 0
gh api "repos/$GH_REPO/actions/artifacts/$id/zip" > "$RUNNER_TEMP/$1.zip"
unzip -q "$RUNNER_TEMP/$1.zip" -d "$2"
