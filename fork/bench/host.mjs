// The last step of the compilers to WebAssembly: from <program>.wasm to what the host runs. That is machine code for
// Wasmtime, or with the option --v8 a script for V8's shell.
import { spawnSync } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const isForV8 = process.argv.includes('--v8');

const step = (command, args) => {
  const { status } = spawnSync(command, args, { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
const script = (program, run, ...args) => writeFileSync(program, `load(${JSON.stringify(join(import.meta.dirname, 'v8-wasi.js'))});\n${run}(${args.map(x => JSON.stringify(x)).join(', ')});\n`);

/** For a module that asks for WASI 0.1. */
export const finish = program => {
  if (isForV8) script(program, 'runModule', resolve(`${program}.wasm`));
    else step('wasmtime', [ 'compile', `${program}.wasm`, '-o', program ]);
};

/** For a component of WASI 0.2 that exports `run`. V8 has no component model: `jco` of the Bytecode Alliance writes JavaScript around its modules. */
export const finishComponent = (program, jco) => {
  if (!isForV8) return finish(program);
  const folder = resolve(`${program}.js-component`);
  step('node', [ jco, 'transpile', `${program}.wasm`, '-o', folder, '--name', 'program', '--instantiation', 'sync', '--base64-cutoff', '0', '--no-typescript', '--quiet' ]);
  script(program, 'runComponent', folder, readdirSync(folder).filter(x => x.endsWith('.wasm')));
};
