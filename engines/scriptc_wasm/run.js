import { join } from 'node:path';
import compileFirst, { programPath } from '../../fork/compile-first.mjs';

const program = programPath('scriptc_wasm');

export default file => compileFirst(
  file,
  [ 'node', [ join(import.meta.dirname, 'compile.mjs'), file, program ] ],
  [ 'wasmtime', [ 'run', '--allow-precompiled', program ] ],
  /error SC0001/ // see scriptc
);
