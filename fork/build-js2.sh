#!/usr/bin/env bash
# Builds the npm package of js2 from a checkout of it: fork/build-js2.sh <checkout> <file for the package>
set -euo pipefail

file=$(realpath -m "$2")
cd "$1"
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build
pnpm run build:compiled-libraries
npm pack --ignore-scripts --pack-destination .
mv ./*.tgz "$file"
