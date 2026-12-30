// Compiles the Zena port of a program of fork/bench/awfy.mjs: node compile.mjs <JavaScript source> <program> [--v8]
import { spawnSync } from 'node:child_process';
import { copyFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { portOf } from '../../fork/bench/awfy.mjs';

const [ source, program, mode ] = process.argv.slice(2);
const isV8 = mode === '--v8';
const { result, name, file = 'hello', rounds, size } = portOf(source);
const zenaRoot = realpathSync('tools/zena/source');
const zena = join(zenaRoot, 'target/release/zena');
const zenaRun = join(zenaRoot, 'target/release/zena-run');
const relMain = `benchmarks/are-we-fast-yet/main-${file}${isV8 ? '-v8' : ''}.zena`;
const main = join(zenaRoot, relMain);
const wasmOut = resolve(`${program}.wasm`);

const body = result ? `  let right = '${result}';` : `  let benchmark = new ${name}();
  var right = true;
  for (let round in 0..${rounds}) {
    right = benchmark.innerBenchmarkLoop(${size}) && right;
  }`;

if (isV8) {
  writeFileSync(main, `${result ? '' : `import { ${name} } from './${file}.zena';
`}
export function main() {
${body}
  console.log(\`result ${result ? '' : `${name} `}\${right}\`);
}
`);
} else {
  writeFileSync(main, `import { now } from 'zena:time';
${result ? '' : `import { ${name} } from './${file}.zena';
`}
let millis = () => now().epochMilliseconds;

export function main() {
  measure();
  measure();
}

function measure() {
  let started = millis();
  let loaded = started;
${body}
  let done = millis();
  console.log(\`result ${result ? '' : `${name} `}\${right}\`);
  console.log(\`times \${started} \${loaded} \${done}\`);
}
`);
}

const step = (cmd, args, opts = {}) => {
  const { status } = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (status !== 0) process.exit(status ?? 1);
};

try {
  if (isV8) {
    step(zena, [ '-O2', 'build', '--target', 'zena-js', relMain, '-o', wasmOut ], { cwd: zenaRoot });
    // the clock starts with the program, as it does in Wasmtime: until then V8 reads the module, as it reads a script
    writeFileSync(program, `const bytes = readbuffer(${JSON.stringify(wasmOut)});
const mod = new WebAssembly.Module(bytes, { builtins: ['js-string'], importedStringConstants: '_' });
const instance = new WebAssembly.Instance(mod, {
  env: { captureStackTrace: () => {} },
  console: { log_string: s => print(s), error_string: s => printErr(s) },
  time: { now_ms: () => Date.now() },
  'zena:host:time': { wall_now_ms: () => Date.now() },
  'zena:host:number': { String: x => String(x) },
});
function measure() {
  const started = Date.now();
  instance.exports.main();
  const done = Date.now();
  print('times ' + started + ' ' + started + ' ' + done);
}
measure();
measure();
`);
  } else {
    step(zena, [ '-O2', 'build', '--dispatch', 'table', relMain, '-o', wasmOut ], { cwd: zenaRoot });
    step(zenaRun, [ '--precompile', wasmOut ]); // to machine code in a file beside it, which the runner takes
    copyFileSync(`${wasmOut.replace(/\.wasm$/, '')}.cwasm`, program);
  }
} finally {
  rmSync(main, { force: true });
}
