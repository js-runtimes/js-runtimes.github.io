// Runs the programs of bundle.mjs with one engine and compares what they print with Node's answers. In .test262-fyi:
//   node ../fork/npm/check.mjs <folder with the bundles> <results.json> <engine> [package ...]
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import engines from '../bench/engines.mjs';

const COMPILE_SECONDS = 300, RUN_SECONDS = 20;

const [ bundles, resultsFile, engine, ...wanted ] = process.argv.slice(2);
const { compile, run: start } = engines[engine];
const folder = mkdtempSync(join(tmpdir(), 'npm-'));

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

const check = async name => {
  const source = resolve(bundles, `${name}.js`), program = join(folder, name);
  if (compile) {
    const compiled = await run(compile(source, program), COMPILE_SECONDS);
    if (compiled.code !== 0 || !existsSync(program)) return [ 'not built', reason(compiled, COMPILE_SECONDS) ];
  }
  const ran = await run(start(program, source), RUN_SECONDS);
  rmSync(program, { force: true });
  const [ , answer ] = /^result (.*)$/m.exec(ran.output) ?? [];
  if (!answer) return [ 'fails', reason(ran, RUN_SECONDS) ];
  const right = readFileSync(resolve(bundles, `${name}.answer`), 'utf8');
  return answer === right ? [ 'works' ] : [ 'wrong', `${answer.slice(0, 150)} instead of ${right.slice(0, 150)}` ];
};

const names = wanted.length ? wanted : readdirSync(bundles).filter(x => x.endsWith('.answer')).map(x => x.replace('.answer', ''));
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
