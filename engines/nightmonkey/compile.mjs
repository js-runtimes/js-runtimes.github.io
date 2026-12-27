// Compiles a test with ComponentizeJS and NightMonkey: node compile.mjs <test> <script, module or packages> <program>
// ComponentizeJS runs the top level of a file while it compiles, and NightMonkey compiles the functions that are there
// afterwards. So that the code of a script is compiled at all, it becomes a function that the program calls. A module
// can't be put into a function: it runs during the compilation, and there is no program to call. A bundle of fork/bench
// loads its packages during the compilation, as ComponentizeJS intends it, and leaves a function for the work. What can't
// be loaded then, such as code that asks for random numbers, runs as a whole when the program does. Neither goes through
// eval, because NightMonkey does not compile the functions inside of code that does, except those that already ran.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { finishComponent } from '../../fork/bench/host.mjs';

const [ test, kind, output ] = process.argv.slice(2);
const { componentize } = await import(pathToFileURL(resolve('tools/nightmonkey/node_modules/@bytecodealliance/componentize-js/src/componentize.js')));

const options = { worldName: 'test', disableFeatures: [ 'http', 'fetch-event' ], enableNightmonkey: true };
const source = kind === 'module' ? '' : readFileSync(test, 'utf8');
/** A program that calls the function `start`, which the code before it declares while ComponentizeJS runs it. */
const program = code => componentize(`${code}
  export async function run() {
    try {
      await start.call(globalThis);
      await new Promise(resolve => setTimeout(resolve${kind === 'packages' ? ', 100' : ''})); // the promises and timers of the program
    } catch (error) {
      console.log('Uncaught ' + (error && error.name ? error.name + ': ' + error.message : 'error ' + String(error)));
    }
  }`, { ...options, witWorld: 'package test:test; world test { export run: func(); }' });
const ways = {
  module: [ () => componentize({ ...options, sourcePath: resolve(test), witWorld: 'package test:test; world test {}' }) ],
  // a script is not always in strict mode, as a module is, so it goes through eval
  script: [ () => program(`const start = (0, eval)(${JSON.stringify(`(function () {${source}\n})`)});`) ],
  packages: [
    ...source.includes('onlyLoad') ? [ () => program(`globalThis.onlyLoad = true;\n${source}\nconst start = globalThis.program;`) ] : [],
    () => program(`const start = function () {${source}\n};`),
  ],
}[kind];
/** The result of the first way that works, or else the error of the last. */
const build = async ([ way, ...others ]) => {
  try {
    return await way();
  } catch (error) {
    if (!others.length) throw error;
    return build(others);
  }
};

try {
  const { component } = await build(ways);
  if (kind !== 'module') {
    writeFileSync(`${output}.wasm`, component);
    finishComponent(output, 'tools/nightmonkey/node_modules/@bytecodealliance/jco/dist/jco.js');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
