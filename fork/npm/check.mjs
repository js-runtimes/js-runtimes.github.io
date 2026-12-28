// Runs the programs of bundle.mjs with one engine and compares what they print with Node's answers. In .test262-fyi:
//   node ../fork/npm/check.mjs <folder with the bundles> <results.json> <engine> [package ...]
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import engines from '../bench/engines.mjs';
import { makeGroup } from '../group.mjs';
import { runsProgram } from './programs.mjs';

// Only what never ends should meet these, so that a result says what an engine can do and not how fast it is.
const COMPILE_SECONDS = 3600, RUN_SECONDS = 120, MEMORY_RUN_SECONDS = 120;

const [ bundles, resultsFile, engine, ...wanted ] = process.argv.slice(2);
const { compile, run: start } = engines[engine];
const folder = mkdtempSync(join(tmpdir(), 'npm-'));
const peak = join(folder, 'peak');
if (spawnSync('cc', [ '-O2', '-o', peak, join(import.meta.dirname, '../bench/peak.c') ], { stdio: 'inherit' }).status !== 0) throw new Error('no C compiler');

/** Under `timeout`, which also ends what the program has started. */
const run = (command, seconds) => new Promise(done => {
  const group = makeGroup();
  const child = spawn('timeout', [ '--kill-after=1', seconds, ...group.command, ...command ], { stdio: [ 'ignore', 'pipe', 'pipe' ] });
  let output = '', errors = '';
  child.stdout.on('data', data => { output += data; });
  child.stderr.on('data', data => { errors += data; });
  child.on('close', (code, signal) => done({ code, signal, output, errors, timeout: code === 124 || code === 137, outOfMemory: group.end() }));
});
/** The line that says what went wrong, without the paths of this machine. */
const reason = ({ timeout, outOfMemory, code, signal, output, errors }, seconds) => {
  if (outOfMemory) return 'needs too much memory';
  if (timeout) return `not done after ${seconds} seconds`;
  const lines = `${errors}\n${output}`.split('\n').map(line => line.trim()).filter(Boolean);
  const found = lines.find(x => /\w*Error: ./.test(x)) ?? lines.find(x => /error|exception|not supported|unsupported|panic/i.test(x)) ?? lines.at(-1);
  const line = found?.endsWith(':') ? `${found} ${lines[lines.indexOf(found) + 1] ?? ''}` : found;
  return line?.replaceAll(/(\/[\w.@-]+)+\//g, '').slice(0, 200) || `ended with ${signal ?? `code ${code}`}`;
};

/** Gives [ status, reason or null ], with the seconds that the engine took to compile the program, if it did. */
const check = async name => {
  const source = [ '.ts', '.js' ].map(type => resolve(bundles, `${name}${type}`)).find(existsSync), program = join(folder, name);
  let built = [];
  if (compile) {
    const before = performance.now(), compiled = await run(compile(source, program), COMPILE_SECONDS);
    if (compiled.code !== 0 || !existsSync(program)) return [ 'not built', reason(compiled, COMPILE_SECONDS) ];
    built = [ Math.round((performance.now() - before) / 100) / 10 ];
  }
  // a program that starts with this needs more only if what it no longer uses is never freed
  const [ , allowed ] = /^\/\/ memory below (\d+) MB$/m.exec(readFileSync(source, 'utf8')) ?? [];
  const seconds = allowed ? MEMORY_RUN_SECONDS : RUN_SECONDS, report = `${program}.report`;
  const ran = await run([ ...(allowed ? [ peak, report, seconds ] : []), ...start(program, source) ], seconds);
  rmSync(program, { force: true });
  const [ , answer ] = /^result (.*)$/m.exec(ran.output) ?? [];
  if (!answer) return [ 'fails', reason(ran, seconds), ...built ];
  const right = readFileSync(resolve(bundles, `${name}.answer`), 'utf8');
  const memory = allowed && Math.round(Number(readFileSync(report, 'utf8').split(' ')[2]) / 1024);
  if (allowed && memory > allowed) return [ 'wrong', `needs ${memory} MB, so it does not free what the program no longer uses`, ...built ];
  return answer === right ? [ 'works', allowed ? `needs ${memory} MB` : null, ...built ] : [ 'wrong', `${answer.slice(0, 150)} instead of ${right.slice(0, 150)}`, ...built ];
};

const names = wanted.length ? wanted : readdirSync(bundles).filter(x => x.endsWith('.answer')).map(x => x.replace('.answer', '')).filter(name => runsProgram(engine, name));
const results = {}, queue = [ ...names ];
await Promise.all(cpus().slice(1).map(async () => {
  for (let name; (name = queue.shift());) {
    results[name] = await check(name);
    console.log(engine, name, ...results[name]);
  }
}));
rmSync(folder, { recursive: true, force: true });
writeFileSync(resultsFile, JSON.stringify(results));
console.log(engine, Object.values(results).filter(([ status ]) => status === 'works').length, 'of', names.length, 'work');
