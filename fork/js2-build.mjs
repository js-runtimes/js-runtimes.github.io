// Compiles a program with js2: node js2-build.mjs <gc, linear, native or all> <source> <program> [option of js2 ...]
// js2 is its npm package in .test262-fyi/tools/js2. `gc` and `linear` make a .wasm file beside the program, and from it
// the program for Wasmtime. `all` makes the three of them in one compilation: <program>-js2, <program>-js2_linear and
// <program>-js2_native.
import { spawnSync } from 'node:child_process';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const [ target, source, program, ...options ] = process.argv.slice(2);
const js2 = 'tools/js2/node_modules/@loopdive/js2/dist';
const folder = dirname(program), name = basename(source, '.js');
const step = (command, args) => {
  const { status } = spawnSync(command, args, { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
// --ir: what js2 does not support yet throws when it is reached, instead of stopping the compilation. The types that
// TypeScript infers for JavaScript are no reason to refuse it.
const build = (...args) => step('node', [ '--max-old-space-size=12288', join(js2, 'cli.js'), source, ...args, '--ir', '--skip-semantic-diagnostics', ...options, '--no-wat', '--no-dts', '--no-performance-report', '-o', folder ]);

/** The command line has no option for linear memory with WASI, which --native builds on. */
const buildLinear = async () => {
  const { compile, compileProject, entryHasRelativeImports } = await import(resolve(js2, 'index.js'));
  const text = readFileSync(source, 'utf8'), prefer = options[options.indexOf('--prefer') + 1];
  const settings = { target: 'linear', environment: 'wasi', ir: true, skipSemanticDiagnostics: true, emitWat: false, performanceReport: false, fileName: resolve(source), ...(options.length ? { prefer } : { optimize: 3 }) };
  const { success, errors, binary } = await (entryHasRelativeImports(text) ? compileProject(resolve(source), settings) : compile(text, settings));
  if (!success) {
    for (const { line, column, message } of errors.filter(x => x.severity !== 'warning')) console.error(`${source}:${line}:${column} - error: ${message}`);
    process.exit(1);
  }
  writeFileSync(`${program}.wasm`, binary);
};

/** Turns `<program>.wasm` into machine code. */
const forWasmtime = program => step('wasmtime', [ 'compile', `${program}.wasm`, '-o', program ]);

if (target === 'all') {
  build('--target', 'wasi', '-O', '--beside-linear', '--beside-native');
  renameSync(join(folder, name), `${program}-js2_native`);
  for (const [ made, engine ] of [ [ `${name}.wasm`, 'js2' ], [ `${name}.linear.wasm`, 'js2_linear' ] ]) {
    renameSync(join(folder, made), `${program}-${engine}.wasm`);
    forWasmtime(`${program}-${engine}`);
  }
} else if (target === 'native') {
  build('--native', '-O');
  if (name !== basename(program)) renameSync(join(folder, name), program);
} else {
  if (target === 'linear') await buildLinear();
  else {
    build('--target', 'wasi', '-O');
    renameSync(join(folder, `${name}.wasm`), `${program}.wasm`);
  }
  forWasmtime(program);
}
