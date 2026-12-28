// Runs Node's own tests, as bundle.mjs made them, with one engine. In .test262-fyi:
//   node ../fork/node/check.mjs <folder with the tests> <results.json> <engine> [<part> <parts>]
// Tests that results.json already has are not run again. TESTS names the tests to take, or says how many, spread evenly (none takes all).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import engines from '../bench/engines.mjs';
import { runTests } from './run-tests.mjs';

const [ folder, resultsFile, engine, part = 0, parts = 1 ] = process.argv.slice(2);
const { compile, run } = engines[engine];

/** A native program may use files, the network and the variables of its environment. A program in Wasmtime gets the same. */
const ALLOWED = [ '--dir', '/', '-S', 'inherit-env,inherit-network' ];
const starting = (program, source) => {
  // see js2-command.mjs
  if (/^js2(_linear)?$/.test(engine)) return [ 'node', '--no-warnings', join(import.meta.dirname, 'js2-command.mjs'), `${program}.wasm`, 'tools/js2/node_modules/@loopdive/js2/dist/threads.js' ];
  // Bun runs programs with `node:test` only by this command
  if (engine === 'bun' && /["']node:test["']/.test(readFileSync(source, 'utf8'))) return [ run(program, source)[0], 'test', source ];
  return run(program, source);
};
const command = (program, source) => {
  // the tests start in their own folder, not in the one with the engines
  const [ first, ...rest ] = starting(program, source).map(part => (existsSync(part) ? resolve(part) : part));
  return first === 'wasmtime' ? [ first, rest[0], ...ALLOWED, ...rest.slice(1) ] : [ first, ...rest ];
};

const all = JSON.parse(readFileSync(join(folder, 'tests.json'), 'utf8')).tests, count = Number(process.env.TESTS || all.length);
const isWanted = (test, i) => (Number.isNaN(count) ? process.env.TESTS.split(' ').includes(test) : Math.floor((i + 1) * count / all.length) > Math.floor(i * count / all.length));
const tests = all.filter(isWanted).filter((_, i) => i % parts === Number(part));
const before = existsSync(resultsFile) ? JSON.parse(readFileSync(resultsFile, 'utf8')) : {};
const keep = results => writeFileSync(resultsFile, JSON.stringify(results)), log = (...line) => console.log(engine, ...line);
const results = await runTests(resolve(folder, 'test'), tests, { compile, run: command }, { before, keep, log, show: process.env.TESTS ? output => console.log(output.slice(0, 3000)) : undefined });
console.log(engine, Object.values(results).filter(([ status ]) => status === 'works').length, 'of', tests.length, 'work');
