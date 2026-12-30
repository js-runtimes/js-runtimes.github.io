// Compiles the AssemblyScript port of a program of fork/bench/awfy.mjs: node compile.mjs <JavaScript source> <program>
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { portOf } from '../../fork/bench/awfy.mjs';
import { finish } from '../../fork/bench/host.mjs';

const [ source, program ] = process.argv.slice(2);
const { result, name, file = 'hello', rounds, size } = portOf(source);
const wasm = `${program}.wasm`, main = `tools/assemblyscript/awfy/main-${file}`;

writeFileSync(`${main}.ts`, `import { print } from './benchmark';
${result ? '' : `import { newInstance } from './${file}';
`}import { clock_time_get, proc_exit } from './wasi_snapshot_preview1';

function now(): i64 {
  const time = memory.data(8);
  clock_time_get(0, 1, time);
  return load<i64>(time) / 1000000;
}

export function onAbort(message: string | null, fileName: string | null, line: u32, column: u32): void {
  print(message === null ? 'Error\\n' : 'Error: ' + message + '\\n');
  proc_exit(1);
}

export function _start(): void {
  measure();
  measure();
}

function measure(): void {
  // here and not among the global variables: in V8 those are set before a host can reach the memory
  const started = now();
  ${result ? `const right = '${result}';` : `const benchmark = newInstance();
  let right = true;
  for (let round = 0; round < ${rounds}; round++) right = benchmark.innerBenchmarkLoop(${size}) && right;`}
  const done = now();
  print(\`result ${result ? '' : `${name} `}\${right}\\ntimes \${started} \${started} \${done}\\n\`);
}
`);

const step = (command, args) => {
  const { status } = spawnSync(command, args, { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
step('tools/assemblyscript/node_modules/.bin/asc', [ `${main}.ts`, '-o', wasm, '-O3', '--use', `abort=${main}/onAbort` ]);
finish(program);
