// Builds the programs of programs.mjs with one engine, runs them in Wasmtime and in V8 (in-v8.mjs) and tests what they do. In .test262-fyi:
//   node ../fork/wasi/check.mjs <results.json> <engine> [program ...]
// Node.js runs the same files, first to show that they are right, and then beside each timed one, on the same machine.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build, transform } from '../bench/node_modules/esbuild/lib/main.js';
import { makeGroup } from '../group.mjs';
import engines from './engines.mjs';
import { programs, timed } from './programs.mjs';

const COMPILE_SECONDS = 1800, RUN_SECONDS = 120, TIMES = 5;

const [ resultsFile, engine, ...wanted ] = process.argv.slice(2);
const folder = mkdtempSync(join(realpathSync(tmpdir()), 'wasi-'));

const run = (command, seconds, { input = '', ...options } = {}) => new Promise(done => {
  const group = makeGroup(), start = Date.now();
  const child = spawn('timeout', [ '--kill-after=1', seconds, ...group.command, ...command ], options);
  const parts = { stdout: [], stderr: [] };
  for (const name of Object.keys(parts)) child[name].on('data', data => parts[name].push(data));
  child.stdin.on('error', () => {}); // a program need not read it
  child.stdin.end(input);
  child.on('close', code => done({ code, output: Buffer.concat(parts.stdout).toString(), errors: Buffer.concat(parts.stderr).toString(), time: [ start, Date.now() ], timeout: code === 124 || code === 137, outOfMemory: group.end() }));
});
/** The line that says what went wrong, without the paths of this machine. */
const reason = ({ timeout, outOfMemory, code, output, errors }, seconds) => {
  if (outOfMemory) return 'needs too much memory';
  if (timeout) return `not done after ${seconds} seconds`;
  const lines = `${errors}\n${output}`.split('\n').map(line => line.trim()).filter(Boolean);
  const line = lines.find(x => /^failed /.test(x))?.slice(7) ?? lines.find(x => /\w*Error: ./.test(x)) ?? lines.find(x => /error|exception|not supported|unsupported|panic/i.test(x)) ?? lines.at(-1);
  return line?.replaceAll(/(\/[\w.@-]+)+\//g, '').slice(0, 200) || `ended with code ${code}`;
};

/** One file for a program, its way to the system and what starts it. */
const bundle = async (name, io) => {
  const file = join(folder, `${name}-${io}.mjs`);
  const { outputFiles: [ { text } ] } = await build({
    stdin: { resolveDir: import.meta.dirname, contents: `
import main from './programs/${name}.js';
const start = async () => {
  try {
    const before = Date.now(), right = await main();
    console.log('result ' + right + ' ' + (Date.now() - before));
  } catch (error) {
    console.log('failed ' + (error && error.message ? error.message : JSON.stringify(error)));
  }
};
${io === 'component' ? 'export const run = { run: start };' : 'start();'}` },
    alias: { io: join(import.meta.dirname, `io/${io}.js`) }, bundle: true, format: 'esm', target: 'es2022', external: [ 'node:*', 'wasi:*' ], charset: 'utf8', logLevel: 'error', write: false,
  });
  // as TypeScript it loses the names that it imports without need, which not every compiler has
  writeFileSync(file, (await transform(text, { loader: 'ts', target: 'es2022', charset: 'utf8' })).code);
  return file;
};

/** Runs a program in a folder of its own and tests it: { ms }, or { status, why }. */
const attempt = async (command, { args = [], env = {}, input, files = {}, code = 0, twice, right = () => true }) => {
  const once = async () => {
    const work = mkdtempSync(join(folder, 'run-'));
    for (const [ name, text ] of Object.entries(files)) writeFileSync(join(work, name), text);
    const result = await run([ ...command(env), ...args ], RUN_SECONDS, { input, cwd: work, env: { ...process.env, ...env } });
    const file = name => (existsSync(join(work, name)) ? readFileSync(join(work, name), 'utf8') : undefined);
    const [ line, answer, ms ] = /^result (\w+)(?: (\d+))?$/m.exec(result.output) ?? [];
    return { ...result, file, answer, ms: Number(ms), all: result.output, output: line ? result.output.slice(0, result.output.indexOf(line)) : result.output };
  };
  const ran = await once();
  if (!ran.answer) return { status: 'fails', why: reason(ran, RUN_SECONDS) };
  if (ran.answer !== 'true') return { status: 'wrong', why: 'the program got something else than it was given' };
  if (ran.code !== code) return { status: 'wrong', why: `ended with code ${ran.code} instead of ${code}` };
  return right(ran, twice && await once()) ? { ms: ran.ms } : { status: 'wrong', why: 'what it left or printed is not right' };
};
const inNode = file => () => [ process.execPath, file ];
const HOSTS = {
  v8: (program, component) => () => [ process.execPath, '--no-warnings', ...process.allowedNodeEnvironmentFlags.has('--experimental-wasm-exnref') ? [ '--experimental-wasm-exnref' ] : [], join(import.meta.dirname, 'in-v8.mjs'), `${program}.wasm`, component ?? '-' ],
  wasmtime: program => env => [ 'wasmtime', 'run', '--allow-precompiled', '--dir', '.', ...Object.entries(env).flatMap(([ name, value ]) => [ '--env', `${name}=${value}` ]), program ],
};
/** For V8, JavaScript around the modules of a component, or why there is none. */
const transpile = async program => {
  const component = `${program}-component`, modules = resolve('tools/nightmonkey/node_modules');
  const done = await run([ 'node', join(modules, '@bytecodealliance/jco/dist/jco.js'), 'transpile', `${program}.wasm`, '-o', component, '--name', 'program', '--no-typescript', '--quiet' ], COMPILE_SECONDS);
  if (done.code === 0) symlinkSync(modules, join(component, 'node_modules'));
  return done.code === 0 ? { component } : { status: 'not built', why: reason(done, COMPILE_SECONDS) };
};
const median = values => values.sort((a, b) => a - b)[values.length >> 1];
/** Which WASI a module asks for, as its imports say. */
const wasiOf = module => {
  const text = readFileSync(module, 'latin1');
  return text.includes('wasi_snapshot_preview1') && text.charCodeAt(4) === 1 ? '0.1' : /wasi:[a-z]+\/[a-z-]+@(0\.\d+)/.exec(text)?.[1];
};

const all = { ...programs, ...timed }, names = wanted.length ? wanted : Object.keys(all);
const { io, compile } = engines[engine], versions = new Set();
/** Builds a program and gives, for each host, [ status, reason or null, seconds to compile ], and what a timed one is run with. */
const check = async name => {
  const reference = await bundle(name, 'node'), known = await attempt(inNode(reference), all[name]);
  if (known.status) throw new Error(`${name} is not right in Node.js: ${known.why}`);
  const source = await bundle(name, io), program = join(folder, name), before = performance.now(), compiled = await run(compile(source, program), COMPILE_SECONDS);
  if (compiled.code !== 0 || !existsSync(program)) { const result = [ 'not built', reason(compiled, COMPILE_SECONDS) ]; return { results: { v8: result, wasmtime: result } }; }
  const wasi = wasiOf(`${program}.wasm`), seconds = Math.round((performance.now() - before) / 100) / 10;
  if (wasi) versions.add(wasi);
  const { component, ...unbuilt } = wasi === '0.2' ? await transpile(program) : {};
  const commands = { v8: HOSTS.v8(program, component), wasmtime: HOSTS.wasmtime(program) }, results = {};
  for (const [ host, command ] of Object.entries(commands)) {
    const { status, why } = host === 'v8' && unbuilt.status ? unbuilt : await attempt(command, all[name]);
    results[host] = status ? [ status, why, seconds ] : [ 'works', null, seconds ];
  }
  return { results, reference, commands };
};

const found = {}, queue = [ ...names ];
const checkNext = async () => {
  const name = queue.shift();
  found[name] = await check(name);
  for (const [ host, result ] of Object.entries(found[name].results)) console.log(engine, host, name, ...result);
};
// the first one alone: scriptc unpacks itself when it is first started, and others at the same time would find it half done
await checkNext();
await Promise.all(cpus().slice(1).map(async () => { while (queue.length) await checkNext(); }));
// alone on the machine, and Node.js in turn with the engine
for (const name of names.filter(name => name in timed)) {
  const { results, reference, commands } = found[name];
  for (const [ host, result ] of Object.entries(results)) {
    if (result[0] !== 'works') continue;
    const own = [], node = [];
    for (let i = 0; i < TIMES; i++) {
      own.push((await attempt(commands[host], timed[name])).ms);
      node.push((await attempt(inNode(reference), timed[name])).ms);
    }
    if (own.includes(undefined)) { results[host] = [ 'fails', 'not every time', result[2] ]; continue; }
    result.push(median(own), median(node));
    console.log(engine, host, name, `${result[3]} ms, Node.js ${result[4]} ms`);
  }
}
rmSync(folder, { recursive: true, force: true });
writeFileSync(resultsFile, JSON.stringify({ wasi: [ ...versions ].sort(), results: Object.fromEntries(Object.keys(HOSTS).map(host => [ host, Object.fromEntries(names.map(name => [ name, found[name].results[host] ])) ])) }));
