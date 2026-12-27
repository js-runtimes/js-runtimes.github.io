// Runs test262 with another output of js2 than WebAssembly GC: `linear` memory or a `native` program.
import { copyFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import compileFirst, { programPath } from './compile-first.mjs';
import warmCompiler from './js2-warm.mjs';
import { keepOutput } from './outputs.mjs';
import { OUR_LIMIT, recordTimes, timed } from './times.mjs';
import { $$ } from '../util.js';

const js2 = 'js2-checkout'; // fork/build-js2-program.sh makes it
const bundle = join(js2, 'dist/js2-program.mjs');

/** The tests get the host functions that js2 gives them in its own CI, like the executable. */
export const setup = target => () => {
  copyFileSync(join(js2, 'scripts/test262-fyi-runtime.js'), join(import.meta.dirname, `../engines/js2_${target}/runtime.js`));
  const { version } = JSON.parse(readFileSync(join(js2, 'package.json'), 'utf8'));
  return { version: `${version}-${process.env.ENGINE_VERSION.slice(0, 9)}` };
};

export default target => {
  const program = programPath(`js2-${target}`);
  const run = target === 'native' ? [ program, [] ] : [ 'wasmtime', [ 'run', '--allow-precompiled', program ] ];
  const fresh = (file, module) =>
    compileFirst(file, [ 'node', [ '--max-old-space-size=12288', bundle, target, file, program, ...(module ? [ '--module' ] : []) ] ], run);
  if (!process.env.FYI_KEEP_WARM) return (file, module = false) => fresh(file, module);

  const compile = warmCompiler(resolve(bundle), resolve('js2-modules'), OUR_LIMIT);
  return (file, module = false) => {
    const answer = compile({ target, source: file, program, module });
    if (!answer) return fresh(file, module); // only a fresh start tells what a test that takes that much needs
    if (answer.refused !== undefined) {
      recordTimes(file, null, 0);
      return keepOutput(file, { stdout: '', stderr: answer.refused, error: true });
    }
    const [ result, ms ] = timed(() => $$(...run));
    recordTimes(file, null, ms);
    return keepOutput(file, result);
  };
};
