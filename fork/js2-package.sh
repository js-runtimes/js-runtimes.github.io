#!/usr/bin/env bash
# Gets the npm package of js2: fork/js2-package.sh <released version, or commit to build> <file for the package>
set -euo pipefail

file=$(realpath -m "$2")
folder=$(mktemp -d)
cd "$folder"
if [[ $1 == *.* ]]; then npm pack "@loopdive/js2@$1"
  else
    git init -q
    git fetch -q --depth 1 https://github.com/loopdive/js2 "$1"
    git checkout -q FETCH_HEAD
    pnpm() { npx -y "$(jq -r .packageManager package.json)" "$@"; }
    pnpm install --frozen-lockfile --ignore-scripts
    pnpm run build
    pnpm run build:compiled-libraries
    npm pack --ignore-scripts --pack-destination .
fi
mv ./*.tgz "$file"
