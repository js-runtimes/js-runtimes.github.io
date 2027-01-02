// Puts the results of some tests that an engine ran again into its results on all tests:
//   node fork/take-again.mjs <folder with the results on all tests> <file with the new ones>
// Both must be about the same version.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [ folder, newer ] = process.argv.slice(2);
const json = file => JSON.parse(readFileSync(file, 'utf8'));
const { version, passes } = json(newer);
let taken = 0;
for (const file of readdirSync(folder, { recursive: true }).filter(name => name.endsWith('.json')).map(name => join(folder, name))) {
  const results = json(file);
  if (results.version !== version) throw new Error(`the results on all tests are about ${results.version}, the new ones about ${version}`);
  const tests = Object.keys(passes).filter(test => test in results.passes);
  for (const test of tests) results.passes[test] = passes[test];
  taken += tests.length;
  writeFileSync(file, JSON.stringify(results));
}
if (taken !== Object.keys(passes).length) throw new Error(`took ${taken} of ${Object.keys(passes).length} tests`);
