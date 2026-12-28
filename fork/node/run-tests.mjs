// Runs tests of Node's with an engine, each as a program that has to end by itself and without an error.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';

export const SUITES = [ 'parallel', 'es-module' ];

// Node's own limit is 120 seconds. Its slowest test here takes 20.
const COMPILE_SECONDS = 600, RUN_SECONDS = 60;
const MOST_PROCESSES = 1000, MOST_MEMORY = 5e9; // threads count as processes
/** How much of the output is looked at. Some tests write without an end. */
const ENOUGH = 100_000;

// A compiled program that starts `process.execPath` again starts itself, and that without an end. So each command gets a
// control group of Linux below this folder, which guard.sh makes. Without the folder nothing holds such programs back.
const GROUPS = process.env.FYI_CGROUP;
const makeGroup = (id, limits) => {
  if (!GROUPS) return { command: [], end: () => false };
  const group = join(GROUPS, id), write = (file, value) => writeFileSync(join(group, file), String(value));
  mkdirSync(group);
  for (const [ file, value ] of Object.entries(limits)) write(file, value);
  return {
    command: [ 'sh', '-c', 'echo $$ > "$0/cgroup.procs" && exec "$@"', group ],
    /** Ends all that still runs in it, and says whether something was ended for want of memory. */
    end: () => {
      write('cgroup.kill', 1);
      return /^oom_kill [1-9]/m.test(readFileSync(join(group, 'memory.events'), 'utf8'));
    },
  };
};
let started = 0;

/** Runs a command under `timeout`. `worker` is a number that no other test has now, for its ports and folders. */
const run = (command, seconds, folder, worker, limits = {}) => new Promise(done => {
  const group = makeGroup(`${process.pid}-${started++}`, limits);
  // the tests would otherwise read their own source for options, which a compiled program does not have
  const env = { ...process.env, NODE_SKIP_FLAG_CHECK: '1', NO_COLOR: '1', TEST_THREAD_ID: String(worker), TEST_SERIAL_ID: String(worker), NODE_TEST_DIR: join(folder, 'tmp') };
  const child = spawn('timeout', [ '--kill-after=1', seconds, ...group.command, ...command ], { cwd: folder, env, stdio: [ 'ignore', 'pipe', 'pipe' ] });
  let output = '';
  for (const stream of [ child.stdout, child.stderr ]) stream.on('data', data => { if (output.length < ENOUGH) output += data; });
  child.on('error', error => done({ code: 1, output: String(error) }));
  // `exit` and not `close`: a program that it left running may keep the output open
  child.on('exit', (code, ended) => setTimeout(() => {
    const outOfMemory = group.end();
    child.stdout.destroy();
    child.stderr.destroy();
    done({ code: code ?? ended, output, outOfMemory });
  }, 50));
});

/** The line that says what went wrong, without the paths of this machine. */
const reason = ({ code, output, outOfMemory }, seconds) => {
  if (outOfMemory) return 'needs too much memory';
  if (code === 124 || code === 137) return `not done after ${seconds} seconds`;
  const lines = output.split('\n').map(line => line.trim()).filter(line => /\w/.test(line) && !/^\d+ \|/.test(line)); // the source, as some show it, says nothing
  const line = lines.find(x => /\w*Error\b.*: ./.test(x)) ?? lines.find(x => /error|exception|not supported|unsupported|panic/i.test(x)) ?? lines.at(-1);
  return line?.replaceAll(/(\/[\w.@-]+)+\//g, '').slice(0, 160) || `ended with ${code}`;
};

/** A test fails by one of these. An engine that ends such a program without an error says nothing about the tests that rely on it. */
const ALARMS = [
  { name: 'rejection', program: "Promise.reject(new Error('nobody handles this'));", concerns: /\basync\b|\bPromise\b|\.then\(/ },
  { name: 'exit', program: "process.on('exit', () => { throw new Error('in the listener'); });", concerns: /mustCall|mustSucceed|'exit'/ },
  { name: 'timer', program: "setTimeout(() => { throw new Error('later'); }, 1);", concerns: /./ },
];

/**
 * Gives { "<test>": [ status, reason ] } for `tests`, which are files in `folder`. An engine without `compile` runs them directly.
 * A test that the engine skips does not work: Node runs all of these.
 */
export const runTests = async (folder, tests, { compile, run: start }, log = () => {}) => {
  const results = {}, queue = [ ...tests ], again = [], root = dirname(folder);
  mkdirSync(join(root, 'tmp'), { recursive: true });
  const check = async (test, worker, alone) => {
    const source = join(folder, test), program = compile ? source.replace(/\.[cm]?js$/, '.program') : source;
    if (compile) {
      const compiled = await run(compile(source, program), COMPILE_SECONDS, process.cwd(), worker);
      if (compiled.outOfMemory && !alone) return again.push(test) && [ 'again' ]; // it shared the memory with others
      if (compiled.code !== 0 || !existsSync(program)) return [ 'not built', reason(compiled, COMPILE_SECONDS) ];
    }
    const ran = await run(start(program, source), RUN_SECONDS, root, worker, { 'pids.max': MOST_PROCESSES, 'memory.max': MOST_MEMORY });
    if (compile) rmSync(program, { force: true });
    if (ran.code !== 0) return [ 'fails', reason(ran, RUN_SECONDS) ];
    const [ , skipped ] = /^1\.\.0 # Skipped:? ?(.*)$/m.exec(ran.output) ?? [];
    return skipped === undefined ? [ 'works' ] : [ 'skipped', skipped.slice(0, 160) ];
  };
  const silent = [];
  /** A bundle ends with the test itself, after a comment with its path. */
  const ownPart = test => {
    const text = readFileSync(join(folder, test), 'utf8');
    return text.slice(text.lastIndexOf(`/${test}\n`));
  };
  for (const { name, program, concerns } of ALARMS) {
    const file = `alarm-${name}.js`;
    writeFileSync(join(folder, file), program);
    const [ status ] = await check(file, 0, true);
    log(file, status);
    if (status === 'works') silent.push({ name, concerns });
  }
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, async (_, worker) => {
    for (let test; (test = queue.shift());) {
      results[test] = await check(test, worker);
      log(test, ...results[test]);
    }
  }));
  for (const test of again) log(test, ...results[test] = await check(test, 0, true));
  for (const { name, concerns } of silent) {
    for (const [ test, [ status ] ] of Object.entries(results)) {
      if (status === 'works' && concerns.test(ownPart(test))) results[test] = [ 'unknown', `an error goes unnoticed here (${name})` ];
    }
  }
  return results;
};
