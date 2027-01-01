// Joins new results with the newest ones of the engines that did not change:
//   node fork/node/merge.mjs <folder with tests.json and plan.json> <folder with the results, one folder for each engine> <node.json> <address of the run> [engine ...]
// node.json is read, if it is there, and written: of each area how many tests work, and were run, with each engine. The log
// of the run says why the others don't work.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installedAs } from '../bench/engines.mjs';
import { everyOf, testsFor } from './sampled.mjs';

const [ prepared, checked, file, runUrl, ...wanted ] = process.argv.slice(2);
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const plan = json(join(prepared, 'plan.json')), { tests, ...about } = json(join(prepared, 'tests.json')), measuredAt = Date.now();

/** Names of tests begin with what they are about, as in parallel/test-http-agent.js. */
const areaOf = test => /\/test-([a-z0-9]+)/i.exec(test)[1].replace(/^stream2$|^stream3$/, 'stream').replace(/^whatwg$/, 'web').replace(/^webstreams$|^webcrypto$/, 'web');
/** { "<area>": [ works, tried ] } */
const areasOf = results => {
  const areas = {};
  for (const [ test, [ status ] ] of results) {
    const counts = areas[areaOf(test)] ??= [ 0, 0 ];
    counts[0] += status === 'works';
    counts[1]++;
  }
  return areas;
};

const engines = existsSync(file) ? json(file).engines : {};
/** Engines that ran on several machines have a folder for each of them, `js2.0`. */
const foldersOf = Object.groupBy(readdirSync(checked), folder => folder.split('.')[0]);
for (const [ name, parts ] of Object.entries(foldersOf)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const done = parts.map(part => join(checked, part)).filter(folder => existsSync(join(folder, 'results.json')));
  if (!done.length) continue; // the engine can't be installed now, its older results stay
  const [ folder ] = done, results = done.flatMap(part => Object.entries(json(join(part, 'results.json'))));
  const wantedTests = testsFor(name, tests.length);
  if (results.length < wantedTests) {
    console.log(`${name} has only ${results.length} of ${wantedTests} tests, its older results stay: re-run the failed jobs of the run`);
    continue;
  }
  engines[name] = { version: json(join(folder, 'versions.json'))[installedAs(name)], key: plan[name], measuredAt, runUrl, node: about.node, every: everyOf(name, about.every), areas: areasOf(results) };
}
writeFileSync(file, JSON.stringify({ ...about, areas: areasOf(tests.map(test => [ test, [ 'works' ] ])), generatedAt: measuredAt, engines }));
