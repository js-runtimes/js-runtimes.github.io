// Joins the results of all parts and builds the page in .test262-fyi/page. The figures of the engines that test262.fyi
// has are the official ones in .test262-fyi/official, a checkout of the branch gh-pages of test262-fyi/data. Of our
// own runs of V8 and Porffor, the page shows only the times.
//   node fork/publish.mjs <parts> <every> <run.json as text> [published] [sampled] [full]
// <published> holds run.json and history.json of the page before this one.
// <parts> holds <part>/<engine>.json of js2, and of V8 and Porffor unless <sampled> has them. Beside each may be a
// reference.json, V8's results of the same tests on the same machine. <sampled> holds, for each of the other engines that we run,
// <engine>/about.json (from .github/workflows/engines.yml) and <engine>/<part>/<engine>.json.
// <full> holds <group>/<part>/<engine>.json of those that also ran groups of all tests (.github/workflows/js2-all.yml), and
// all/<engine>/<engine>.json of the releases that ran all of them (engines.yml).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import sample, { keep } from './sample.mjs';
import { pathToFileURL } from 'node:url';
import { compareTimes } from './times.mjs';

const [ partsFolder, every, about, published, sampledFolder, fullFolder ] = process.argv.slice(2);
const root = join(import.meta.dirname, '..');
const parts = resolve(partsFolder), sampled = sampledFolder && resolve(sampledFolder), full = fullFolder && resolve(fullFolder);
process.chdir(join(root, '.test262-fyi'));

const node = (script, args = [], env = {}) => {
  const { status } = spawnSync('node', [ join(root, script), ...args ], { stdio: 'inherit', env: { ...process.env, ...env } });
  if (status !== 0) throw new Error(`${script} failed`);
};
const json = file => JSON.parse(readFileSync(file, 'utf8'));

// About 98 % and 96 % on test262.fyi (2026-12-24). A much lower share is a fault of our setup, not of the engine.
const LOWEST_SHARE = { 'v8.json': 0.93, 'porffor.json': 0.9 };

const times = {}, references = {};
/** The joined results in a folder: { '<engine>.json': { passes, time, version } }. Adds to `intoTimes` and `references`. */
const joinParts = (folder, intoTimes = times) => {
  const results = {};
  for (const file of readdirSync(folder, { recursive: true }).filter(x => x.endsWith('.json') && !x.endsWith('about.json'))) {
    const engine = file.split('/').pop();
    const { passes, time, times: seconds, timed, large: _, measured, ...meta } = json(join(folder, file));
    if (engine === 'reference.json') {
      const beside = readdirSync(join(folder, dirname(file))).find(x => x.endsWith('.json') && x !== engine).replace('.json', '');
      Object.assign(references[beside] ??= {}, seconds);
      continue;
    }
    results[engine] ??= { ...meta, passes: {}, time: 0 };
    Object.assign(results[engine].passes, passes);
    results[engine].time += time;
    const own = intoTimes[engine.replace('.json', '')] ??= { seconds: {}, measured: [] };
    Object.assign(own.seconds, seconds);
    if (timed) (own.timed ??= []).push(...timed);
    if (measured) own.measured.push(measured);
  }
  return results;
};

/** Writes what the unchanged generator makes of some results into `folder`, with the results of each test. */
const generate = (results, folder, run, ofTimes = times) => {
  rmSync('results', { recursive: true, force: true });
  mkdirSync('results');
  for (const [ file, result ] of Object.entries(results)) writeFileSync(join('results', file), JSON.stringify(result));
  rmSync('deploy', { recursive: true, force: true });
  // it downloads what it says about proposals, which GitHub sometimes refuses
  for (let tries = 3; ; tries--) {
    try {
      node('controller/generate.js', [], { FYI_HISTORY_URL: 'data:application/json,{}', NODE_OPTIONS: `--import=${pathToFileURL(join(root, 'fork/features-from-disk.mjs'))}` });
      break;
    } catch (error) {
      if (tries === 1) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20_000);
      rmSync('deploy', { recursive: true, force: true });
    }
  }
  writeFileSync('deploy/passes.json', JSON.stringify(Object.fromEntries(Object.entries(results).map(([ file, { passes } ]) => [ file.replace('.json', ''), passes ]))));
  // a test that failed without a time for running was not compiled
  writeFileSync('deploy/uncompiled.json', JSON.stringify(Object.fromEntries(Object.entries(results).map(([ file, { passes } ]) => {
    const { seconds } = ofTimes[file.replace('.json', '')];
    return [ file.replace('.json', ''), Object.keys(passes).filter(test => !passes[test] && seconds[test]?.[1] === 0) ];
  }))));
  writeFileSync('deploy/run.json', JSON.stringify(run));
  rmSync('deploy/CNAME');
  rmSync(folder, { recursive: true, force: true });
  renameSync('deploy', folder);
};

const files = sample(+every);
const results = joinParts(parts);
for (const engine in results) {
  const count = Object.keys(results[engine].passes).length;
  if (count !== files) throw new Error(`${engine}: ${count} results for ${files} tests, a part is missing`);
  const passed = Object.values(results[engine].passes).filter(Boolean).length;
  if (passed / count < (LOWEST_SHARE[engine] ?? 0)) throw new Error(`${engine}: only ${passed} of ${count} pass, not published`);
}

// history of our own earlier full runs, empty before the first one
let history = {};
if (published && existsSync(`${published}/history.json`)) history = JSON.parse(readFileSync(`${published}/history.json`));

const partial = +every !== 1;
generate({ 'js2.json': results['js2.json'] }, 'own', { ...JSON.parse(about), every: +every, partial, files });
// under the day of the official results, so that the chart has both on the same day
if (!partial) {
  const [ now ] = Object.values(json('own/history.json'));
  history[Object.keys(json('official/history.json')).sort().at(-1)] = now;
  // the same version on another day is the same run, whose results may count in another way now
  for (const day of Object.values(history)) if (day.versions.js2 === now.versions.js2 && day.test262 === now.test262) day.js2 = now.js2;
}
writeFileSync('own/history.json', JSON.stringify(history));

let extra = [], complete = []; // the engines that test262.fyi has no results of
const engines = sampled && existsSync(sampled) ? readdirSync(sampled) : [];
if (engines.length) {
  const abouts = Object.fromEntries(engines.map(engine => [ engine, json(join(sampled, engine, 'about.json')) ]));
  for (const engine of engines) { // in place of what the parts hold
    delete results[`${engine}.json`];
    delete times[engine];
  }
  const [ { every: everyNth } ] = Object.values(abouts);
  if (Object.values(abouts).some(x => x.every !== everyNth)) throw new Error('the engines ran different samples');
  const more = joinParts(sampled);
  const held = sample(everyNth); // the generator counts the tests that are there
  // test262 may have changed since: a test that is new since then has no result, one that is gone is left out
  const there = new Set(readdirSync('test262/test', { recursive: true }));
  // the tests that only make the sample hold enough of each edition, by engine
  const ofEditions = {};
  for (const [ file, result ] of Object.entries(more)) {
    const { true: held = [], false: others = [] } = Object.groupBy(Object.entries(result.passes), ([ test ]) => there.has(test));
    result.passes = Object.fromEntries(held);
    ofEditions[file.replace('.json', '')] = Object.fromEntries(others);
  }

  const fullTimes = {}, all = full && existsSync(full) ? joinParts(full, fullTimes) : {};
  const total = sample(1), known = new Set(readdirSync('test262/test', { recursive: true }));
  for (const result of Object.values(all)) result.passes = Object.fromEntries(Object.entries(result.passes).filter(([ test ]) => known.has(test)));
  /** Whether it holds all tests. A few may be new since the run. */
  const isComplete = file => all[file] && Object.keys(all[file].passes).length > 0.99 * total;
  const shareOf = ({ passes }) => Object.values(passes).filter(Boolean).length / Object.keys(passes).length;

  // test262.fyi tests the newest build of its engines. Of those we show only the times, and all our results where we ran all
  // tests with the latest release. A share far below the official one is a fault of our setup.
  const official = json('official/index.json');
  for (const file of Object.keys(more)) {
    const engine = file.replace('.json', '');
    if (!official.engines[engine]) continue; // not there, or it passes nothing, as when its download is broken
    const share = shareOf(more[file]), least = 0.9 * official.engines[engine] / official.total;
    if (isComplete(file) && Math.min(share, shareOf(all[file])) > least) continue;
    if (isComplete(file)) {
      const failed = Object.groupBy(Object.keys(all[file].passes).filter(test => !all[file].passes[test]), test => test.split('/').slice(0, 2).join('/'));
      const most = Object.entries(failed).map(([ folder, tests ]) => [ folder, tests.length ]).sort((a, b) => b[1] - a[1]).slice(0, 12);
      console.error(`${engine}: its latest release passes ${(100 * shareOf(all[file])).toFixed(1)} %, far less than at test262.fyi, whose results stay. Most failures: ${most.map(x => x.join(' ')).join(', ')}`);
    }
    delete all[file];
    if (share > least) results[file] = more[file];
      else {
        console.error(`${engine}: passes only ${(100 * share).toFixed(1)} %, its times are left out`);
        delete times[engine];
      }
    delete more[file];
  }

  // Results of all tests count in place of the sample once all groups are there. Until then they only help to tell which
  // editions an engine supports, because a part of the groups would weigh the areas of test262 wrongly.
  for (const [ file, result ] of Object.entries(all)) {
    const engine = file.replace('.json', '');
    if (!more[file]) throw new Error(`${engine}: results of all tests, but none of the sample`);
    if (isComplete(file)) complete.push(engine);
      else Object.assign(ofEditions[engine], Object.fromEntries(Object.entries(result.passes).filter(([ test ]) => !(test in more[file].passes))));
  }
  if (complete.length) {
    const ran = complete.map(engine => all[`${engine}.json`]);
    const files = keep(file => ran.every(({ passes }) => file in passes));
    generate(Object.fromEntries(complete.map((engine, i) => [ `${engine}.json`, ran[i] ])), 'full', { every: 1, files, engines: Object.fromEntries(complete.map(engine => [ engine, abouts[engine] ])) }, fullTimes);
  }
  sample(everyNth);

  extra = Object.keys(more).map(file => file.replace('.json', '')).filter(engine => !complete.includes(engine));
  if (extra.length) {
    generate(Object.fromEntries(extra.map(engine => [ `${engine}.json`, more[`${engine}.json`] ])), 'sampled', { every: everyNth, files: held, engines: Object.fromEntries(extra.map(engine => [ engine, abouts[engine] ])) });
    writeFileSync('sampled/editions.json', JSON.stringify(Object.fromEntries(extra.map(engine => [ engine, ofEditions[engine] ]))));
  }
  Object.assign(results, more);
}
writeFileSync('own/times.json', JSON.stringify(compareTimes(results, times, references)));

sample(1); // all tests are there again

rmSync('page', { recursive: true, force: true });
cpSync(join(root, 'site'), 'page', { recursive: true });
cpSync(join(root, 'CNAME'), 'page/CNAME');
// Addresses with the content's hash, so that a browser never runs a script it kept with a newer page.
const scripts = readdirSync('page/js').map(file => `page/js/${file}`);
const hash = createHash('sha256');
for (const file of [ 'page/style.css', ...scripts ]) hash.update(readFileSync(file));
const version = hash.digest('hex').slice(0, 10);
for (const file of [ 'page/index.html', ...scripts ]) {
  writeFileSync(file, readFileSync(file, 'utf8').replace(/((?:from '\.\/|src="js\/)[\w-]+\.js|href="style\.css)(?=['"])/g, `$1?v=${version}`));
}
renameSync('own', 'page/data');
const others = [ ...(extra.length ? [ 'sampled' ] : []), ...(complete.length ? [ 'full' ] : []) ];
for (const folder of others) renameSync(folder, `page/data/${folder}`);
node('fork/build-data.mjs', [ 'official', 'page/view', 'page/data', ...others.map(folder => `page/data/${folder}`) ]);
