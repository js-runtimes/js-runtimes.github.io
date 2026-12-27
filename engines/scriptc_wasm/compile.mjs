// Compiles JavaScript with scriptc to WebAssembly: node compile.mjs <source> <program>
import { spawnSync } from 'node:child_process';
import { delimiter, resolve } from 'node:path';
import { finish } from '../../fork/bench/host.mjs';

const [ source, program ] = process.argv.slice(2);
const wasm = `${program}.wasm`;
const env = { ...process.env, SCRIPTC_TARGET: 'wasm32-wasi', PATH: resolve('tools/scriptc_wasm/zig/ziglang') + delimiter + process.env.PATH };

const step = (command, args) => {
  const { status } = spawnSync(command, args, { stdio: 'inherit', env });
  if (status !== 0) process.exit(status ?? 1);
};
step('tools/scriptc_wasm/node_modules/.bin/scriptc', [ 'build', source, '--no-keep-llvm', '-o', wasm ]);
finish(program);
