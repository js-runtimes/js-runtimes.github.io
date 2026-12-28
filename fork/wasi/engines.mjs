// How a program for WASI is built by the compilers to WebAssembly that take JavaScript, and by which file of the folder io it reaches
// the system: each in the way that its documentation gives. The languages of their own would need a port of the programs.
import { join } from 'node:path';

const adapter = name => join(import.meta.dirname, '../../engines', name, 'compile.mjs');
const js2 = target => ({ io: 'node', compile: (source, program) => [ 'node', join(import.meta.dirname, '../js2-build.mjs'), target, source, program ] });

export default {
  js2: js2('gc'),
  js2_linear: js2('linear'),
  scriptc_wasm: { io: 'node', compile: (source, program) => [ 'node', adapter('scriptc_wasm'), source, program ] },
  nightmonkey: { io: 'component', compile: (source, program) => [ 'node', join(import.meta.dirname, 'component.mjs'), source, program ] },
  javy: { io: 'javy', compile: (source, program) => [ 'node', adapter('javy'), source, 'module', program ] },
};
