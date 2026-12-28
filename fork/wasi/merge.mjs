// Joins new results with the older ones of the engines that did not run: node fork/wasi/merge.mjs <versions.json> <folder with the results, one folder for each engine> <wasi.json> <address of the run>
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installedAs } from '../bench/engines.mjs';
import { programs, timed } from './programs.mjs';

const [ versionsFile, checked, file, runUrl ] = process.argv.slice(2);
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const generatedAt = Date.now(), engines = existsSync(file) ? json(file).engines : {};
for (const name of readdirSync(checked)) {
  const results = join(checked, name, 'results.json');
  if (existsSync(results)) engines[name] = { version: json(versionsFile)[installedAs(name)], measuredAt: generatedAt, runUrl, ...json(results) };
}
writeFileSync(file, JSON.stringify({ generatedAt, programs: Object.keys(programs), timed: Object.keys(timed), engines }));
