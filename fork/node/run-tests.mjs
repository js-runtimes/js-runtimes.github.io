// Runs tests of Node's with an engine, each as a program that has to end by itself and without an error.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';

export const SUITES = [ 'parallel', 'es-module' ];

// Node's own limit is 120 seconds. Its slowest test here takes 20.
const COMPILE_SECONDS = 600, RUN_SECONDS = 60;
/** How much of the output is looked at. Some tests write without an end. */
const ENOUGH = 100_000;

/** Ends what a test has left running, also what it started apart from itself: all inherit the variable FYI_TEST. */
const endAll = id => {
  for (let left = true, tries = 0; left && tries < 20; tries++) { // some start others meanwhile
    left = false;
    for (const pid of readdirSync('/proc').filter(name => +name && +name !== process.pid)) {
      try {
        if (!readFileSync(`/proc/${pid}/environ`, 'latin1').split('\0').includes(`FYI_TEST=${id}`)) continue;
        process.kill(+pid, 'SIGKILL');
        left = true;
      } catch {
        // it has ended, or belongs to somebody else
      }
    }
  }
};
let started = 0;

/** Runs a command under `timeout`, which also ends what it has started. `worker` is a number that no other test has now, for its ports and folders. */
const run = (command, seconds, folder, worker) => new Promise(done => {
  const id = `${process.pid}-${started++}`;
  const env = { ...process.env, FYI_TEST: id, NO_COLOR: '1', TEST_THREAD_ID: String(worker), TEST_SERIAL_ID: String(worker), NODE_TEST_DIR: join(folder, 'tmp') };
  const child = spawn('timeout', [ '--kill-after=1', seconds, ...command ], { cwd: folder, env, stdio: [ 'ignore', 'pipe', 'pipe' ] });
  let output = '';
  for (const stream of [ child.stdout, child.stderr ]) stream.on('data', data => { if (output.length < ENOUGH) output += data; });
  child.on('error', error => done({ code: 1, output: String(error) }));
  // `exit` and not `close`: a program that it left running may keep the output open
  child.on('exit', (code, signal) => setTimeout(() => {
    endAll(id);
    child.stdout.destroy();
    child.stderr.destroy();
    done({ code: code ?? signal, output });
  }, 50));
});

/** The line that says what went wrong, without the paths of this machine. */
const reason = ({ code, output }, seconds) => {
  if (code === 124 || code === 137) return `not done after ${seconds} seconds`;
  const lines = output.split('\n').map(line => line.trim()).filter(line => line && !/^\d+ \|/.test(line)); // Bun shows the source with numbers
  const line = lines.find(x => /\w*Error\b.*: ./.test(x)) ?? lines.find(x => /error|exception|not supported|unsupported|panic/i.test(x)) ?? lines.at(-1);
  return line?.replaceAll(/(\/[\w.@-]+)+\//g, '').slice(0, 160) || `ended with ${code}`;
};

/**
 * Gives { "<test>": [ status, reason ] } for `tests`, which are files in `folder`. An engine without `compile` runs them directly.
 * A test that the engine skips does not work: Node runs all of these.
 */
export const runTests = async (folder, tests, { compile, run: start }, log = () => {}) => {
  const results = {}, queue = [ ...tests ], root = dirname(folder);
  mkdirSync(join(root, 'tmp'), { recursive: true });
  const check = async (test, worker) => {
    const source = join(folder, test), program = compile ? source.replace(/\.[cm]?js$/, '.program') : source;
    if (compile) {
      const compiled = await run(compile(source, program), COMPILE_SECONDS, process.cwd(), worker);
      if (compiled.code !== 0 || !existsSync(program)) return [ 'not built', reason(compiled, COMPILE_SECONDS) ];
    }
    const ran = await run(start(program, source), RUN_SECONDS, root, worker);
    if (compile) rmSync(program, { force: true });
    if (ran.code !== 0) return [ 'fails', reason(ran, RUN_SECONDS) ];
    const [ , skipped ] = /^1\.\.0 # Skipped:? ?(.*)$/m.exec(ran.output) ?? [];
    return skipped === undefined ? [ 'works' ] : [ 'skipped', skipped.slice(0, 160) ];
  };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, async (_, worker) => {
    for (let test; (test = queue.shift());) {
      results[test] = await check(test, worker);
      log(test, ...results[test]);
    }
  }));
  return results;
};
