// Finds out which engines have to run the programs again: node fork/npm/plan.mjs <folder with the bundles> <versions.json> <newest packages.json> [engine ...]
// versions.json holds the newest version of each engine and of Wasmtime. With names, only those run, in any case.
// Writes plan.json into the folder, { "<engine>": key }, and prints the engines as JSON.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import engines, { ported, runsInV8 } from '../bench/engines.mjs';
import { hash, keyOf } from '../bench/key.mjs';
import { runsProgram } from './programs.mjs';

const [ folder, versionsFile, newestFile, ...wanted ] = process.argv.slice(2);
const json = file => JSON.parse(readFileSync(file, 'utf8'));

const versions = json(versionsFile), newest = existsSync(newestFile) ? json(newestFile).engines : {};
const files = readdirSync(folder).filter(file => /\.(js|ts|answer)$/.test(file)).sort();
const programsOf = engine => hash(...files.filter(file => runsProgram(engine, file)).map(file => readFileSync(join(folder, file))));
const checking = readFileSync(join(import.meta.dirname, 'check.mjs'));

// the tiers of V8 give the same results, a program in WebAssembly does in V8 and Wasmtime, and languages of their own have no npm packages
const plan = Object.fromEntries((wanted.length ? wanted : Object.keys(engines).filter(name => !name.startsWith('v8_') && !runsInV8(name) && !ported.includes(name)))
  .map(name => [ name, keyOf(name, versions, programsOf(name), checking) ]).filter(([ name, key ]) => wanted.length || key !== newest[name]?.key));
writeFileSync(join(folder, 'plan.json'), JSON.stringify(plan));
console.log(JSON.stringify(Object.keys(plan)));
