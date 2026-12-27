// For .github/workflows/failures.yml, which finds out why js2 fails tests:
//   node fork/failures.mjs list <folder with results> <engine> <file for the list>
//   node fork/failures.mjs run <file with the list> <engine> <part> <parts> <file for the answers>
// `list` writes the tests that an engine failed. `run` runs those of a part again, with any engine, and writes for each a
// line with the verdict of the unchanged runner, the test and what the engine said.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { OUTPUTS } from './outputs.mjs';
import { restoreImported } from './sample.mjs';
import { OUR_LIMIT } from './times.mjs';

const json = file => JSON.parse(readFileSync(file, 'utf8'));

const list = (folder, engine, file) => {
  const failed = readdirSync(folder, { recursive: true }).filter(x => x.endsWith(`${engine}.json`))
    .flatMap(x => Object.entries(json(join(folder, x)).passes)).filter(([ , pass ]) => !pass).map(([ test ]) => test).sort();
  writeFileSync(file, failed.join('\n'));
  console.log(failed.join('\n'));
};

const run = (listFile, engine, part, parts, answersFile) => {
  const wanted = new Set(readFileSync(listFile, 'utf8').split('\n').filter((_, i) => i % parts === +part)), answers = resolve(answersFile);
  process.chdir(join(import.meta.dirname, '../.test262-fyi'));
  for (const file of readdirSync('test262/test', { recursive: true })) {
    if (file.endsWith('.js') && !file.includes('_FIXTURE') && !wanted.has(file)) rmSync(join('test262/test', file));
  }
  const imported = restoreImported();
  writeFileSync(OUTPUTS, '');
  const { status } = spawnSync('node', [ join(import.meta.dirname, '../runner/index.js'), engine ], { stdio: 'inherit', env: { ...process.env, FYI_TIME_LIMIT: OUR_LIMIT, FYI_KEEP_OUTPUTS: 1 } });
  if (status !== 0) process.exit(status ?? 1);

  const { passes } = json(`results/${engine}.json`);
  const said = Object.fromEntries(readFileSync(OUTPUTS, 'utf8').split('\n').filter(Boolean).map(JSON.parse)); // of the last run of each
  const lines = Object.keys(passes).filter(test => !imported.includes(test)).sort().map(test => `${passes[test] ? 'pass' : 'FAIL'}\t${test}\t${said[test] ?? ''}`);
  writeFileSync(answers, lines.join('\n'));
  console.log(lines.join('\n'));
};

const [ step, ...args ] = process.argv.slice(2);
({ list, run })[step](...args);
