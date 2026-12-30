#!/usr/bin/env bash
# Build the Test262 host from the same checkout as the JS² executable or the linear compiler.
set -euo pipefail
out=${2:-$(realpath "$(dirname "$0")/..")/.test262-fyi}
mkdir -p "$out"
cd "$1"
cp scripts/test262-fyi-runtime.js "$out/runtime.js"
cp tests/test262-agent-runtime.js "$out/agents.js"
pnpm exec esbuild --bundle --platform=node --format=esm --outfile="$out/js2-host.mjs" \
  --external:typescript --external:typescript7 --external:'typescript7/*' <<'JS'
export { agentProgramsSource } from './tests/test262-agent-programs.ts';
export { moduleSourceHarness, supplyModuleSource } from './tests/test262-module-source.ts';
export { computedFixtureSpecifiers, dynamicFixtureSpecifiers } from './scripts/test262-fixture-graph.mjs';
JS
