// Puts Node's own tests into one file each, which every engine gets, and finds out which of them count:
//   node fork/node/bundle.mjs <output folder>
// Those count that Node itself passes as such a file, started without options. A test that needs an option asks for a part
// of the program `node` or for its internals. Node must have the version of NODE_VERSION, whose tests these are.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { builtinModules, createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { runTests, SUITES } from './run-tests.mjs';

/** The release whose library js2 brings along, and which Bun and Deno name as the one that they are compatible with. */
const NODE_VERSION = 'v24.24.0', COMMIT = '5ce7963b998f5e944b6f18def1dbe23e7e2e164d';
/** Every so many tests one is taken, the same for all engines: a compiler can need ten seconds for each. */
const EVERY = 5;
if (process.version !== NODE_VERSION) throw new Error(`needs Node ${NODE_VERSION}, not ${process.version}`);

const { build } = createRequire(import.meta.resolve('../npm/package.json'))('esbuild');
const out = resolve(process.argv[2]), checkout = join(out, 'node'), theirs = join(checkout, 'test'), ours = join(out, 'test');

mkdirSync(checkout, { recursive: true });
const git = (...args) => execFileSync('git', args, { cwd: checkout, stdio: 'inherit' });
git('init', '-q');
git('remote', 'add', 'origin', 'https://github.com/nodejs/node');
git('sparse-checkout', 'set', '--no-cone', ...[ 'common', 'fixtures', ...SUITES ].map(folder => `/test/${folder}/`), '!/test/fixtures/wpt/');
git('fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', COMMIT);
git('checkout', '-q', '--detach', 'FETCH_HEAD');

for (const folder of [ 'common', 'fixtures' ]) cpSync(join(theirs, folder), join(ours, folder), { recursive: true, verbatimSymlinks: true });
for (const suite of SUITES) mkdirSync(join(ours, suite));

/** A file of theirs with other text where `parts` match. */
const changed = (path, parts) => {
  let contents = readFileSync(path, 'utf8');
  for (const [ from, to ] of parts) {
    if (!from.test(contents)) throw new Error(`${path} has no ${from} any more`);
    contents = contents.replace(from, to);
  }
  return { contents, loader: 'js' };
};
const common = { name: 'common', setup({ onLoad, onResolve }) {
  // the bundle is in another folder than this file
  onLoad({ filter: /common\/index\.mjs$/ }, ({ path }) => changed(path, [ [ /const common = require\('\.\/index\.js'\);/, 'import common from \'./index.js\';' ] ]));
  // Every test fails at its end if there is a global name that Node does not have, such as `Bun`. That says nothing about the
  // test, so the check is left out, and with it the list that names all of Node's.
  onLoad({ filter: /common\/index\.js$/ }, ({ path }) => changed(path, [
    [ /const knownGlobals = new Set\(\[.*?(?=function allowGlobals)/s, 'const knownGlobals = new Set();\n' ],
    [ /process\.env\.NODE_TEST_KNOWN_GLOBALS !== '0'/, 'false' ],
  ]));
  // Node has these only with an option. A compiler that looks for all modules first would stop at them.
  onResolve({ filter: /^internal\// }, ({ path }) => ({ path, namespace: 'internal' }));
  onLoad({ filter: /.*/, namespace: 'internal' }, ({ path }) => ({ contents: `throw Object.assign(new Error("Cannot find module '${path}'"), { code: 'MODULE_NOT_FOUND' });`, loader: 'js' }));
} };

const all = SUITES.flatMap(suite => readdirSync(join(theirs, suite)).filter(file => /^test-.*\.[cm]?js$/.test(file)).map(file => `${suite}/${file}`));
const plain = all.filter(file => !/\/\/ Flags:\s+--/.test(readFileSync(join(theirs, file), 'utf8')));
const bundled = [];
await Promise.all(plain.filter((_, i) => i % EVERY === 0).map(async file => {
  try {
    await build({ entryPoints: [ join(theirs, file) ], outfile: join(ours, file), bundle: true, platform: 'node', format: file.endsWith('.mjs') ? 'esm' : 'cjs',
      external: [ ...builtinModules, 'node:*', '*.node' ], plugins: [ common ], logLevel: 'silent' });
    bundled.push(file);
  } catch {
    // a test of how Node finds modules, which does not work as one file
  }
}));

// a test that passes only sometimes would count against the others
let counted = bundled.sort();
for (let time = 0; time < 2; time++) {
  const results = await runTests(ours, counted, { run: test => [ process.execPath, test ] });
  counted = counted.filter(file => results[file][0] === 'works');
}
console.log(`${all.length} tests, ${plain.length} without options, ${bundled.length} of these taken, ${counted.length} pass in Node`);
if (counted.length < 0.8 * bundled.length) throw new Error('Node passes too few of its own tests here');
writeFileSync(join(out, 'tests.json'), JSON.stringify({ node: NODE_VERSION, every: EVERY, all: all.length, tests: counted }));
