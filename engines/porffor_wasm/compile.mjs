// Compiles JavaScript with Porffor to C and that to WebAssembly: node compile.mjs <source> <script or module> <program>
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const [ source, kind, program ] = process.argv.slice(2);
const c = `${program}.c`, wasm = `${program}.wasm`;
const STACK = 8 * 2 ** 20;

const step = (command, args) => {
  const { status } = spawnSync(command, args, { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
step('./porf', [ 'c', ...(kind === 'module' ? [ '--module' ] : []), source, '-o', c ]);
step('wasi-sdk/bin/clang', [
  '--target=wasm32-wasip1', '-O2', '-w', '-include', join(import.meta.dirname, 'wasi.h'), '-isystem', 'ada',
  '-mllvm', '-wasm-enable-sjlj', '-mllvm', '-wasm-use-legacy-eh=false', // for its setjmp
  ...[ 'SIGNAL', 'MMAN', 'PROCESS_CLOCKS', 'GETPID' ].map(name => `-D_WASI_EMULATED_${name}`),
  c, '-o', wasm, '-lsetjmp', ...[ 'signal', 'mman', 'process-clocks', 'getpid' ].map(name => `-lwasi-emulated-${name}`), '-Lada', '-lada', '-lc++', '-lc++abi', `-Wl,-z,stack-size=${STACK}`,
]);
step('wasmtime', [ 'compile', '-W', 'exceptions=y', wasm, '-o', program ]);
