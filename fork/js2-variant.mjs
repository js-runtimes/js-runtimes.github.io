// Runs test262 with another output of js2 than WebAssembly GC: `linear` memory or a `native` program.
import { join } from 'node:path';
import compileFirst, { programPath } from './compile-first.mjs';

/** js2 names what is wrong with a program like TypeScript does, without the kind of the error. */
const INVALID = /:\d+:\d+ - error: (?!.*support)/;

export default target => {
  const program = programPath(`js2-${target}`);
  return file => compileFirst(
    file,
    [ 'node', [ join(import.meta.dirname, 'js2-build.mjs'), target, file, program, '--prefer', 'quick-build' ] ],
    target === 'native' ? [ program, [] ] : [ 'wasmtime', [ 'run', '--allow-precompiled', program ] ],
    INVALID
  );
};
