// Runs the programs of bundle.mjs with an engine and compares what they print with Node's answers. In .test262-fyi:
//   node ../fork/npm/check.mjs <folder with the bundles> <folder for the results> <engine[,engine ...]> [package ...]
// Several engines are the targets of js2, which are built together. Each gets a file results-<engine>.json.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import engines, { js2Together } from '../bench/engines.mjs';

const COMPILE_SECONDS = 300, RUN_SECONDS = 20, MEMORY_RUN_SECONDS = 60;

const [ bundles, resultsFolder, engineList, ...wanted ] = process.argv.slice(2);
const checked = engineList.split(',');
const folder = mkdtempSync(join(tmpdir(), 'npm-'));
const peak = join(folder, 'peak');
if (spawnSync('cc', [ '-O2', '-o', peak, join(import.meta.dirname, '../bench/peak.c') ], { stdio: 'inherit' }).status !== 0) throw new Error('no C compiler');

/** Under `timeout`, which also ends what the program has started. */
const run = (command, seconds) => new Promise(done => {
  const child = spawn('timeout', [ '--kill-after=1', seconds, ...command ], { stdio: [ 'ignore', 'pipe', 'pipe' ] });
  let output = '', errors = '';
  child.stdout.on('data', data => { output += data; });
  child.stderr.on('data', data => { errors += data; });
  child.on('close', (code, signal) => done({ code, signal, output, errors, timeout: code === 124 || code === 137 }));
});
/** The line that says what went wrong, without the paths of this machine. */
const reason = ({ timeout, code, signal, output, errors }, seconds) => {
  if (timeout) return `not done after ${seconds} seconds`;
  const lines = `${errors}\n${output}`.split('\n').map(line => line.trim()).filter(Boolean);
  const line = lines.find(x => /\w*Error: ./.test(x)) ?? lines.find(x => /error|exception|not supported|unsupported|panic/i.test(x)) ?? lines.at(-1);
  return line?.replaceAll(/(\/[\w.@-]+)+\//g, '').slice(0, 200) || `ended with ${signal ?? `code ${code}`}`;
};

const check = async (name, engine) => {
  const { compile, run: start } = engines[engine];
  const source = resolve(bundles, `${name}.js`), program = join(folder, `${name}-${engine}`);
  if (compile && !existsSync(program)) {
    const compiled = await run(compile(source, program), COMPILE_SECONDS);
    if (compiled.code !== 0 || !existsSync(program)) return [ 'not built', reason(compiled, COMPILE_SECONDS) ];
  }
  // a program that starts with this needs more only if what it no longer uses is never freed
  const [ , allowed ] = /^\/\/ memory below (\d+) MB$/m.exec(readFileSync(source, 'utf8')) ?? [];
  const seconds = allowed ? MEMORY_RUN_SECONDS : RUN_SECONDS, report = `${program}.report`;
  const ran = await run([ ...(allowed ? [ peak, report, seconds ] : []), ...start(program, source) ], seconds);
  rmSync(program, { force: true });
  const [ , answer ] = /^result (.*)$/m.exec(ran.output) ?? [];
  if (!answer) return [ 'fails', reason(ran, seconds) ];
  const right = readFileSync(resolve(bundles, `${name}.answer`), 'utf8');
  const memory = allowed && Math.round(Number(readFileSync(report, 'utf8').split(' ')[2]) / 1024);
  if (allowed && memory > allowed) return [ 'wrong', `needs ${memory} MB, so it does not free what the program no longer uses` ];
  return answer === right ? [ 'works', ...(allowed ? [ `needs ${memory} MB` ] : []) ] : [ 'wrong', `${answer.slice(0, 150)} instead of ${right.slice(0, 150)}` ];
};

const names = wanted.length ? wanted : readdirSync(bundles).filter(x => x.endsWith('.answer')).map(x => x.replace('.answer', ''));
const results = Object.fromEntries(checked.map(engine => [ engine, {} ])), queue = [ ...names ];
await Promise.all(cpus().slice(1).map(async () => {
  for (let name; (name = queue.shift());) {
    // where this fails, each target is built alone, which tells what is wrong with it
    if (checked.length > 1) await run(js2Together(resolve(bundles, `${name}.js`), join(folder, name)), COMPILE_SECONDS * checked.length);
    for (const engine of checked) {
      results[engine][name] = await check(name, engine);
      console.log(engine, name, ...results[engine][name]);
    }
  }
}));
rmSync(folder, { recursive: true, force: true });
for (const engine of checked) {
  writeFileSync(join(resultsFolder, `results-${engine}.json`), JSON.stringify(results[engine]));
  console.log(engine, Object.values(results[engine]).filter(([ status ]) => status === 'works').length, 'of', names.length, 'work');
}
