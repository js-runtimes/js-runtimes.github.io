#!/usr/bin/env bash
# What a run would use now, as name=value lines: fork/versions.sh [js2, see fork/js2-version.sh]
# `version` is how the page calls that js2. Needs GH_TOKEN.
set -euo pipefail

version=$(bash "$(dirname "$0")/js2-version.sh" "${1:-}")
if [[ $version == *.* ]]; then js2=$(gh api "repos/loopdive/js2/commits/v$version" --jq .sha)
  else
    js2=$version
    version=${js2:0:9}
fi
# the published results of test262.fyi, and the tests that they are about
official=$(git ls-remote https://github.com/test262-fyi/data refs/heads/gh-pages | cut -f1)
revision=$(curl -fsS --retry 5 --retry-all-errors "https://raw.githubusercontent.com/test262-fyi/data/$official/meta.json" | jq -r .test262.revision)
test262=$(gh api "repos/tc39/test262/commits/$revision" --jq .sha)

echo "js2=$js2"
echo "version=$version"
echo "official=$official"
echo "test262=$test262"
