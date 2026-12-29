#!/usr/bin/env bash
# The js2 to measure: fork/js2-version.sh [commit or branch of loopdive/js2, or `release` for its latest one]
# Prints a commit, or the version of a release. Without an argument it is the one in fork/run.json, or in the file that JS2_FILE names, but only until
# a release contains that commit.
# Needs GH_TOKEN.
set -euo pipefail

wanted=${1:-$(jq -r .js2 "${JS2_FILE:-$(dirname "$0")/run.json}")}
release=$(npm view @loopdive/js2 version)
if [ "$wanted" != release ] && [ -z "${1:-}" ]; then
  status=$(gh api "repos/loopdive/js2/compare/$wanted...v$release" --jq .status)
  case $status in ahead | identical) wanted=release;; esac
fi
if [ "$wanted" = release ]; then echo "$release"; else gh api "repos/loopdive/js2/commits/$wanted" --jq .sha; fi
