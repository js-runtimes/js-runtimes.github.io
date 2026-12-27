import { join } from 'node:path';
import compileFirst, { programPath } from '../../fork/compile-first.mjs';

const program = programPath('porffor_wasm');

export default (file, module = false) => compileFirst(
  file,
  [ 'node', [ join(import.meta.dirname, 'compile.mjs'), file, module ? 'module' : 'script', program ] ],
  [ 'wasmtime', [ 'run', '--allow-precompiled', '-W', 'exceptions=y,max-wasm-stack=8388608', program ] ]
);
