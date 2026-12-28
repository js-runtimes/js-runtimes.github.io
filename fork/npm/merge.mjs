// Joins new results with the newest ones of the engines that did not change:
//   node fork/npm/merge.mjs <folder with plan.json> <folder with the results, one folder for each engine> <packages.json> <address of the run> [engine ...]
// packages.json is read, if it is there, and written.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installedAs } from '../bench/engines.mjs';
import uses from './uses.mjs';

const [ prepared, checked, file, runUrl, ...wanted ] = process.argv.slice(2);
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const plan = json(join(prepared, 'plan.json')), { dependencies } = json(join(import.meta.dirname, 'package.json'));
const generatedAt = Date.now();

const engines = existsSync(file) ? json(file).engines : {};
for (const name of readdirSync(checked)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const folder = join(checked, name), results = join(folder, 'results.json');
  if (!existsSync(results)) continue; // the engine can't be installed now, its older results stay
  engines[name] = { version: json(join(folder, 'versions.json'))[installedAs(name)], key: plan[name], measuredAt: generatedAt, runUrl, results: json(results) };
}
writeFileSync(file, JSON.stringify({ generatedAt, packages: Object.keys(uses).map(name => ({ name, version: dependencies[name] })), engines }));
