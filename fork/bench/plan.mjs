// Finds out what has to be measured: an engine runs a program again only if the engine, the program or the way of
// measuring changed since its newest result.
//   node fork/bench/plan.mjs <folder with the bundles> <versions.json> <newest programs.json> [all]
// versions.json holds the newest version of each engine and of Wasmtime. With `all`, everything counts as changed.
// The variable ENGINES can name the only engines that are looked at.
// Writes plan.json into the folder, { "<program>": { "<engine>": key } }, and prints the jobs as JSON.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { portable } from './awfy.mjs';
import engines, { ported } from './engines.mjs';
import { hash, keyOf } from './key.mjs';

const [ folder, versionsFile, newestFile, all ] = process.argv.slice(2);
const json = file => JSON.parse(readFileSync(file, 'utf8'));

const versions = json(versionsFile);
const newest = !all && existsSync(newestFile) ? json(newestFile).programs : [];
const measuring = hash(...[ 'measure.mjs', 'sample.mjs', 'peak.c' ].map(file => readFileSync(join(import.meta.dirname, file))));

const names = process.env.ENGINES ? process.env.ENGINES.split(' ') : Object.keys(engines);
const plan = {}, jobs = [];
for (const file of readdirSync(folder).filter(x => x.endsWith('.js')).sort()) {
  const program = file.replace('.js', '');
  const source = hash(readFileSync(join(folder, file)));
  const had = newest.find(x => x.program === program)?.engines ?? {};

  plan[program] = {};
  for (const name of names) {
    if (ported.includes(name) && !portable.includes(program)) continue;
    const key = keyOf(name, versions, source, measuring);
    if (key !== had[name]?.key) plan[program][name] = key;
  }
  const changed = Object.keys(plan[program]);
  if (changed.length) jobs.push({ program, engines: changed.join(' ') });
}
writeFileSync(join(folder, 'plan.json'), JSON.stringify(plan));
console.log(JSON.stringify(jobs));
