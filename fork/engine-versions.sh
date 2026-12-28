#!/usr/bin/env bash
# The newest versions of engines of fork/engines.json as JSON, { "<engine>": "<version>" }: fork/engine-versions.sh <engine ...>
# That is the latest release, an alpha if there is nothing else. Besides the engines it knows `js2`, for which JS2 can name a commit (see js2-version.sh), and
# `wasmtime`. The engines that are `official` and nothing more have the version that test262.fyi ran last. Needs GH_TOKEN.
set -euo pipefail

folder=$(dirname "$0")
official=$(curl -fsS --retry 5 --retry-all-errors https://raw.githubusercontent.com/test262-fyi/data/gh-pages/meta.json | jq -c .engines)
# A project without any release is taken from its branch once a week, as it was at the start of the week.
monday=$(date -u -d "$(($(date -u +%u) - 1)) days ago" +%F)T00:00:00Z

for engine in "$@"; do
  case $engine in
    js2 | js2_*) jq -nc --arg engine "$engine" --arg version "$(bash "$folder/js2-version.sh" "${JS2:-}")" '{($engine): $version}'; continue;;
    wasmtime) jq -nc --arg version "$(gh api repos/bytecodealliance/wasmtime/releases/latest --jq .tag_name)" '{wasmtime: $version}'; continue;;
  esac
  entry=$(jq -c --arg engine "$engine" '.engines[$engine] // error("no engine \($engine)")' "$folder/engines.json")
  npm=$(jq -r '.npm // empty' <<< "$entry")
  github=$(jq -r '.github // empty' <<< "$entry")
  weekly=$(jq -r '.weekly // empty' <<< "$entry")
  release=$(jq -r '.release // empty' <<< "$entry")
  # npm's newest one of Node.js is an alpha
  if [ "$engine" = node ]; then version=$(curl -fsS --retry 5 --retry-all-errors https://nodejs.org/dist/index.json | jq -r 'first(.[].version | select(contains("-") | not)) | ltrimstr("v")')
    elif [ -n "$npm" ]; then version=$(npm view "$npm" version)
    elif [ -n "$github" ]; then version=$(gh api "repos/$github/releases/latest" --jq '.tag_name | ltrimstr("v")')
    elif [ -n "$weekly" ]; then version=$(gh api "repos/${weekly%@*}/commits?sha=${weekly#*@}&until=$monday&per_page=1" --jq '.[0].sha')
    elif [ -n "$release" ]; then version=$(node "$folder/releases.mjs" "$engine")
    else version=$(jq -r --arg engine "$(jq -r --arg engine "$engine" '.official | strings // $engine' <<< "$entry")" '.[$engine]' <<< "$official"); fi
  jq -nc --arg engine "$engine" --arg version "$version" '{($engine): $version}'
done | jq -sc 'add // {}'
