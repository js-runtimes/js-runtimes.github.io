#!/usr/bin/env bash
# The newest versions of engines of fork/engines.json as JSON, { "<engine>": "<version>" }: fork/engine-versions.sh <engine ...>
# For the engines of test262.fyi these are the versions that it ran last. Needs GH_TOKEN.
set -euo pipefail

folder=$(dirname "$0")
official=$(curl -fsS --retry 5 --retry-all-errors https://raw.githubusercontent.com/test262-fyi/data/gh-pages/meta.json | jq -c .engines)
# A branch that has to be built from source is taken once a week, as it was at the start of the week.
monday=$(date -u -d "$(($(date -u +%u) - 1)) days ago" +%F)T00:00:00Z

for engine in "$@"; do
  entry=$(jq -c --arg engine "$engine" '.engines[$engine] // error("no engine \($engine)")' "$folder/engines.json")
  npm=$(jq -r '.npm // empty' <<< "$entry")
  github=$(jq -r '.github // empty' <<< "$entry")
  weekly=$(jq -r '.weekly // empty' <<< "$entry")
  commit=$(jq -r '.commit // empty' <<< "$entry")
  # npm's newest one of Node.js is an alpha
  if [ "$engine" = node ]; then version=$(curl -fsS --retry 5 --retry-all-errors https://nodejs.org/dist/index.json | jq -r 'first(.[].version | select(contains("-") | not)) | ltrimstr("v")')
    elif [ -n "$npm" ]; then version=$(npm view "$npm" version)
    elif [ -n "$github" ]; then version=$(gh api "repos/$github/releases/latest" --jq '.tag_name | ltrimstr("v")')
    elif [ -n "$weekly" ]; then version=$(gh api "repos/${weekly%@*}/commits?sha=${weekly#*@}&until=$monday&per_page=1" --jq '.[0].sha')
    elif [ -n "$commit" ]; then version=$(gh api "repos/$commit/commits/main" --jq .sha)
    else version=$(jq -r --arg engine "$(jq -r --arg engine "$engine" '.official | strings // $engine' <<< "$entry")" '.[$engine]' <<< "$official"); fi
  jq -nc --arg engine "$engine" --arg version "$version" '{($engine): $version}'
done | jq -sc 'add // {}'
