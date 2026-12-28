// Runs Node's own tests, as bundle.mjs made them, with one engine. In .test262-fyi:
//   node ../fork/node/check.mjs <folder with the tests> <results.json> <engine> [test ...]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import engines from '../bench/engines.mjs';
import { runTests } from './run-tests.mjs';

const [ folder, resultsFile, engine, ...wanted ] = process.argv.slice(2);
const { compile, run } = engines[engine];

/** A native program may use files, the network and the variables of its environment. A program in Wasmtime gets the same. */
const ALLOWED = [ '--dir', '/', '-S', 'inherit-env,inherit-network' ];
/** Bun runs programs with `node:test` only by this command. */
const starting = (program, source) => (engine === 'bun' && /["']node:test["']/.test(readFileSync(source, 'utf8')) ? [ run(program, source)[0], 'test', source ] : run(program, source));
const command = (program, source) => {
  // the tests start in their own folder, not in the one with the engines
  const [ first, ...rest ] = starting(program, source).map(part => (existsSync(part) ? resolve(part) : part));
  return first === 'wasmtime' ? [ first, rest[0], ...ALLOWED, ...rest.slice(1) ] : [ first, ...rest ];
};

const tests = wanted.length ? wanted : JSON.parse(readFileSync(join(folder, 'tests.json'), 'utf8')).tests;
const results = await runTests(resolve(folder, 'test'), tests, { compile, run: command }, (...line) => console.log(engine, ...line));
writeFileSync(resultsFile, JSON.stringify(results));
console.log(engine, Object.values(results).filter(([ status ]) => status === 'works').length, 'of', tests.length, 'work');
