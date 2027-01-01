// Finds out which engines have to run Node's tests again: node fork/node/plan.mjs <folder with the tests> <versions.json> <newest node.json> [engine ...]
// versions.json holds the newest version of each engine and of Wasmtime. With names, only those run, in any case.
// Writes plan.json into the folder, { "<engine>": key }, and prints the jobs as JSON.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import engines, { ported, runsInV8 } from '../bench/engines.mjs';
import { hash, keyOf } from '../bench/key.mjs';
import { everyOf, testsFor } from './sampled.mjs';

const [ folder, versionsFile, newestFile, ...wanted ] = process.argv.slice(2);
const json = file => JSON.parse(readFileSync(file, 'utf8'));

const versions = json(versionsFile), newest = existsSync(newestFile) ? json(newestFile).engines : {};
const { node, every, tests } = json(join(folder, 'tests.json')); // the key has not the tests that count: one that passes only sometimes would start all engines again
const measuring = [ 'bundle.mjs', 'check.mjs', 'run-tests.mjs', 'js2-command.mjs' ].map(file => readFileSync(join(import.meta.dirname, file)));

// A program in WebAssembly may use files and the network in Wasmtime but not in V8's shell, and languages of their own can't run these tests
const plan = Object.fromEntries((wanted.length ? wanted : Object.keys(engines).filter(name => !name.startsWith('v8_') && !runsInV8(name) && !ported.includes(name)))
  .map(name => [ name, keyOf(name, versions, `${node} ${everyOf(name, every)}`, hash(...measuring)) ]).filter(([ name, key ]) => wanted.length || key !== newest[name]?.key));
writeFileSync(join(folder, 'plan.json'), JSON.stringify(plan));

/** Machines for the engines that take longer than the 6 hours that a job may have, so that each works for about 4. GitHub allows 256 jobs in all. */
const MACHINES = { js2: 40, js2_linear: 40, js2_native: 28, tsn: 12, visaljs: 7, porffor: 6, chamois: 4, maligator: 3, perry: 2 };
console.log(JSON.stringify(Object.keys(plan).flatMap(engine => {
  const parts = MACHINES[engine] ?? 1;
  return Array.from({ length: parts }, (_, part) => ({ engine, part, parts, tests: everyOf(engine) > 1 ? testsFor(engine, tests.length) : undefined, name: parts === 1 ? engine : `${engine}.${part}` }));
})));
