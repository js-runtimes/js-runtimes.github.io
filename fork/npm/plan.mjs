// Finds out which engines have to run the programs again: node fork/npm/plan.mjs <folder with the bundles> <versions.json> <newest packages.json> [engine ...]
// versions.json holds the newest version of each engine and of Wasmtime. With names, only those run, in any case.
// Writes plan.json into the folder, { "<engine>": key }, and prints the jobs as JSON: an engine each, the targets of js2
// as one, joined by commas.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import engines, { installedAs } from '../bench/engines.mjs';
import { hash, keyOf } from '../bench/key.mjs';

const [ folder, versionsFile, newestFile, ...wanted ] = process.argv.slice(2);
const json = file => JSON.parse(readFileSync(file, 'utf8'));

const versions = json(versionsFile), newest = existsSync(newestFile) ? json(newestFile).engines : {};
const programs = hash(...readdirSync(folder).filter(file => /\.(js|answer)$/.test(file)).sort().map(file => readFileSync(join(folder, file))));
const checking = readFileSync(join(import.meta.dirname, 'check.mjs'));

// the tiers of V8 give the same results
const plan = Object.fromEntries((wanted.length ? wanted : Object.keys(engines).filter(name => !name.startsWith('v8_')))
  .map(name => [ name, keyOf(name, versions, programs, checking) ]).filter(([ name, key ]) => wanted.length || key !== newest[name]?.key));
writeFileSync(join(folder, 'plan.json'), JSON.stringify(plan));
const jobs = Object.groupBy(Object.keys(plan), name => (installedAs(name) === 'js2' ? 'js2' : name));
console.log(JSON.stringify(Object.values(jobs).map(names => names.join())));
