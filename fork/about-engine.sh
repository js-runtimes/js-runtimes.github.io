#!/usr/bin/env bash
# Writes about.json for the finished results of an engine: fork/about-engine.sh <folder>
# ABOUT holds the engine's entry in the plan of .github/workflows/engines.yml.
set -euo pipefail

jq --arg url "$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID" '{version, test262, every, perEdition, reference, imports, defaultBuild, runUrl: $url}' <<< "$ABOUT" > "$1/about.json"
