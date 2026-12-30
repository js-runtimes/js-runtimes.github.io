#!/usr/bin/env bash
# Builds what compiles the tests for js2's linear memory and native programs: fork/build-js2-program.sh <checkout of js2>
set -euo pipefail

here=$(realpath "$(dirname "$0")")
cd "$1"
pnpm install --frozen-lockfile --ignore-scripts
bash "$here/build-js2-host.sh" .
mkdir -p .test262-fyi dist # the first is one folder below the checkout, as the imports of js2-program.ts expect
cp "$here/js2-program.ts" .test262-fyi/
pnpm exec esbuild .test262-fyi/js2-program.ts --bundle --platform=node --format=esm --outfile=dist/js2-program.mjs \
  --external:binaryen --external:typescript --external:typescript7 --external:'typescript7/*' --log-level=warning
ln -sfn "$PWD" "$here/../.test262-fyi/js2-checkout"
