// Joins new results with the newest ones of the engines that did not change:
//   node fork/npm/merge.mjs <folder with plan.json> <folder with the results> <packages.json> <address of the run>
// packages.json is read, if it is there, and written.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installedAs } from '../bench/engines.mjs';
import uses from './uses.mjs';

const [ prepared, checked, file, runUrl ] = process.argv.slice(2);
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const plan = json(join(prepared, 'plan.json')), { dependencies } = json(join(import.meta.dirname, 'package.json'));
const generatedAt = Date.now();

const engines = existsSync(file) ? json(file).engines : {};
// the action that downloads the results of a single engine gives them no folder of their own
const folders = existsSync(join(checked, 'versions.json')) ? [ [ Object.keys(plan)[0], checked ] ] : readdirSync(checked).map(folder => [ folder.replace('checked-', ''), join(checked, folder) ]);
for (const [ name, folder ] of folders) {
  const results = join(folder, 'results.json');
  if (!existsSync(results)) continue; // the engine can't be installed now, its older results stay
  engines[name] = { version: json(join(folder, 'versions.json'))[installedAs(name)], key: plan[name], measuredAt: generatedAt, runUrl, results: json(results) };
}
writeFileSync(file, JSON.stringify({ generatedAt, packages: Object.keys(uses).map(name => ({ name, version: dependencies[name] })), engines }));
