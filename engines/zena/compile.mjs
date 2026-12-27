// Compiles the Zena port of a program of fork/bench/awfy.mjs: node compile.mjs <JavaScript source> <program>
import { spawnSync } from 'node:child_process';
import { copyFileSync, writeFileSync } from 'node:fs';
import { portOf } from '../../fork/bench/awfy.mjs';

const [ source, program ] = process.argv.slice(2);
const { result, name, file = 'hello', rounds, size } = portOf(source);
const zena = 'tools/zena/source/target/release/zena', main = `tools/zena/source/benchmarks/are-we-fast-yet/main-${file}.zena`;

writeFileSync(main, `import { now } from 'zena:time';
${result ? '' : `import { ${name} } from './${file}.zena';
`}
let millis = () => now().epochMilliseconds;
let started = millis();

export function main() {
  let loaded = millis();
${result ? `  let right = '${result}';` : `  let benchmark = new ${name}();
  var right = true;
  for (let round in 0..${rounds}) {
    right = benchmark.innerBenchmarkLoop(${size}) && right;
  }`}
  let done = millis();
  console.log(\`result ${result ? '' : `${name} `}\${right}\`);
  console.log(\`times \${started} \${loaded} \${done}\`);
}
`);

const step = (...args) => {
  const { status } = spawnSync(zena, args, { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
step('-O2', 'build', main, '-o', `${program}.wasm`);
step('precompile', `${program}.wasm`); // to machine code in a file beside it, which the runner takes
copyFileSync(`${program}.cwasm`, program);
