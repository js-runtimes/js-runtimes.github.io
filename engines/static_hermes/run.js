import compileFirst, { programPath } from '../../fork/compile-first.mjs';

const program = programPath('static_hermes');

// It says "error" for all that it does not take, also for modules, which it has not got.
export default file => compileFirst(file, [ 'tools/static_hermes/build/bin/shermes', [ '-O', '-w', file, '-o', program ] ], [ program, [] ], /: error: /);
