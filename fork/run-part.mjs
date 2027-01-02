// Runs one engine on one part of test262 with the unchanged runner:
//   node fork/run-part.mjs <engine> <every, or a group of fork/sample.mjs, or rejecting for the tests of fork/to-the-end.mjs> [part] [parts] [tests of each edition at least]
// The folder .test262-fyi must hold test262, and the js2 executable to run js2.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { watchMemory } from './memory.mjs';
import sample, { GROUPS, keep, restoreImported, sampleEditions, sampleGroup } from './sample.mjs';
import { isRejecting, sayEnds } from './to-the-end.mjs';
import { OUR_LIMIT, addTimes, startTimes, takeAtLimit } from './times.mjs';

const [ engine, every, part = 0, parts = 1, perEdition = 0 ] = process.argv.slice(2);
const root = join(import.meta.dirname, '..');
process.chdir(join(root, '.test262-fyi'));

const results = `results/${engine}.json`;
const read = file => JSON.parse(readFileSync(file, 'utf8'));

/** With more tests at the limit than this, the engine is slow and not the machine busy. */
const MOST_AGAIN = 10;

/** Runs the tests on disk. Answers the results. */
const runOnce = async (tests, env) => {
  console.log(`${engine}: ${tests} tests, part ${+part + 1} of ${parts}`);
  const imported = restoreImported();
  sayEnds('test262/test');
  const [ code ] = await once(spawn('node', [ join(root, 'runner/index.js'), engine ], { stdio: 'inherit', env: { ...process.env, FYI_TIME_LIMIT: OUR_LIMIT, ...env } }), 'exit');
  if (code !== 0) process.exit(code ?? 1);
  const result = read(results);
  for (const test of imported) delete result.passes[test];
  // the runner leaves out a file that it can't open, without a word
  const ran = Object.keys(result.passes).length;
  if (ran !== tests) throw new Error(`${engine}: ran ${ran} of ${tests} tests`);
  writeFileSync(results, JSON.stringify(result));
  return result;
};

/** Writes the results of two runs as one, and answers them. */
const writeTogether = (first, rest) => {
  const both = { ...rest, passes: { ...first.passes, ...rest.passes }, time: first.time + rest.time };
  writeFileSync(results, JSON.stringify(both));
  return both;
};

/**
 * Runs the tests on disk. Answers the results. Several run at once, so one may run into the limit only because of those
 * beside it: it gets the same time again, alone on the machine.
 */
const run = async (tests, env = {}) => {
  const result = await runOnce(tests, env);
  const again = takeAtLimit(file => result.passes[file] === false, MOST_AGAIN);
  return again.size ? writeTogether(result, await runOnce(keep(file => again.has(file)), { ...env, FYI_PARALLEL_TESTS: 1 })) : result;
};

startTimes();
const stopWatching = watchMemory();
let timed;
if (engine === 'js2' && +every === 1) {
  // The times come from the tests that the other engines run too, each with a fresh start and before all others. The
  // others only have to pass: js2 keeps its compiler for the next one.
  const sampled = read(join(root, 'fork/engines.json')).every;
  const first = await run(sample(sampled, +part, +parts));
  const rest = await run(sample(1, +part, +parts, sampled), { FYI_KEEP_WARM: 1 });
  timed = Object.keys(first.passes);
  writeTogether(first, rest);
} else if (every === 'rejecting') {
  await run(keep(isRejecting));
} else if (GROUPS[every]) {
  // only whether they pass: the times come from the sample
  await run(sampleGroup(every, +part, +parts), { FYI_KEEP_WARM: 1 });
} else {
  const first = await run(sample(+every, +part, +parts));
  const more = +perEdition && sampleEditions(+every, +perEdition, +part, +parts);
  if (more) writeTogether(first, await run(more));
}
addTimes(results, stopWatching(), timed);
