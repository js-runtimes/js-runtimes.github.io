#!/usr/bin/env bash
# Builds .test262-fyi/page from what .github/workflows/publish.yml downloaded: fork/build-page.sh <every> <about>
# Needs GH_TOKEN and GH_REPO. With BEFORE it takes the results of then, see newest.sh.
set -euo pipefail

bash fork/newest-engines.sh sampled
mkdir -p full/all
for group in new old rest; do bash fork/newest.sh "full-$group" "full/$group"; done
for engine in $(jq -r '.engines | to_entries[] | select((.value.ported or (.key | startswith("js2_"))) | not).key' fork/engines.json); do bash fork/newest.sh "all-$engine" "full/all/$engine"; done
ulimit -n "$(ulimit -Hn)" # it opens all tests at once
node fork/publish.mjs parts "$1" "$2" "$RUNNER_TEMP/published" sampled full
for name in programs packages node-tests wasi; do bash fork/newest.sh "$name" .test262-fyi/page/view; done
node fork/still-measured.mjs .test262-fyi/page/view
