// Runs test262 with another output of js2 than WebAssembly GC: `linear` memory or a `native` program.
import { copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { orDefaultBuild } from './js2-default-build.mjs';
import compileFirst, { programPath } from './compile-first.mjs';

const js2 = 'js2-checkout'; // fork/build-js2-program.sh makes it

/** The tests get the host functions that js2 gives them in its own CI, like the executable. */
export const setup = target => () => {
  copyFileSync(join(js2, 'scripts/test262-fyi-runtime.js'), join(import.meta.dirname, `../engines/js2_${target}/runtime.js`));
  const { version } = JSON.parse(readFileSync(join(js2, 'package.json'), 'utf8'));
  return { version: `${version}-${process.env.ENGINE_VERSION.slice(0, 9)}` };
};

export default target => {
  const program = programPath(`js2-${target}`);
  const run = (file, module, ...options) => compileFirst(
    file,
    [ 'node', [ '--max-old-space-size=12288', join(js2, 'dist/js2-program.mjs'), target, file, program, ...(module ? [ '--module' ] : []), ...options ] ],
    target === 'native' ? [ program, [] ] : [ 'wasmtime', [ 'run', '--allow-precompiled', program ] ]
  );
  return (file, module = false) => orDefaultBuild(run(file, module), () => run(file, module, '--default-build'));
};
