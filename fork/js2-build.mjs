// Compiles a program with js2: node js2-build.mjs <gc, linear or native> <source> <program> [--v8] [option of js2 ...]
// js2 is its npm package in .test262-fyi/tools/js2. `gc` and `linear` make a .wasm file beside the program, and from it
// the program for Wasmtime, or for V8 with --v8.
import { spawnSync } from 'node:child_process';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, parse, resolve } from 'node:path';
import { finish, isForV8 } from './bench/host.mjs';

const [ target, source, program, ...options ] = process.argv.slice(2).filter(x => x !== '--v8');
const js2 = 'tools/js2/node_modules/@loopdive/js2/dist';
const folder = dirname(program), { name } = parse(source);
const step = (command, args) => {
  const { status } = spawnSync(command, args, { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
// --ir: what js2 does not support yet throws when it is reached, instead of stopping the compilation. The types that
// TypeScript infers for JavaScript are no reason to refuse it.
const build = (...args) => step('node', [ '--max-old-space-size=12288', join(js2, 'cli.js'), source, ...args, '--ir', '--skip-semantic-diagnostics', ...options, '--no-wat', '--no-dts', '--no-performance-report', '-o', folder ]);

/**
 * The command line has no option for linear memory with WASI, which --native builds on. And --target wasi tests types in the
 * way that suits Wasmtime and costs time in V8, for which js2 builds with the target `standalone`.
 */
const buildWithLibrary = async target => {
  const { compile, compileProject, entryHasRelativeImports } = await import(resolve(js2, 'index.js'));
  const text = readFileSync(source, 'utf8'), prefer = options[options.indexOf('--prefer') + 1];
  const settings = { target, environment: 'wasi', ir: true, skipSemanticDiagnostics: true, emitWat: false, performanceReport: false, fileName: resolve(source), ...(options.length ? { prefer } : { optimize: 3 }) };
  const { success, errors, binary } = await (entryHasRelativeImports(text) ? compileProject(resolve(source), settings) : compile(text, settings));
  if (!success) {
    for (const { line, column, message } of errors.filter(x => x.severity !== 'warning')) console.error(`${source}:${line}:${column} - error: ${message}`);
    process.exit(1);
  }
  writeFileSync(`${program}.wasm`, binary);
};

if (target === 'native') {
  build('--native', '-O');
  if (name !== basename(program)) renameSync(join(folder, name), program);
} else {
  if (target === 'linear' || isForV8) await buildWithLibrary(target === 'linear' ? 'linear' : 'standalone');
  else {
    build('--target', 'wasi', '-O');
    renameSync(join(folder, `${name}.wasm`), `${program}.wasm`);
  }
  finish(program);
}
