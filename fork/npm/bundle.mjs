// Puts each program of uses.mjs and its package into one file that every engine gets, and writes the right answers, which
// are Node's with the same file: node bundle.mjs <output folder> [package ...]
// Without names it also adds the programs of fork/features, which print `result true` if the engine has the feature.
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join, resolve } from 'node:path';
import uses from './uses.mjs';

const [ folder, ...wanted ] = process.argv.slice(2);
const out = resolve(folder);
mkdirSync(out, { recursive: true });

// Modules of Node that are JavaScript come from npm. The others are in the folder node, as far as the programs need them.
const here = name => join(import.meta.dirname, 'node', `${name}.js`);
const known = {
  path: 'path-browserify', events: 'events', buffer: 'buffer', assert: 'assert', string_decoder: 'string_decoder', stream: 'readable-stream', punycode: 'punycode/',
  util: here('util'), os: here('os'), fs: here('fs'), 'fs/promises': here('fs-promises'), url: here('url'), process: here('process'),
};
const nodeModules = { name: 'node', setup({ onResolve, resolve: find }) {
  const names = new RegExp(`^(node:)?(${builtinModules.join('|')}|process/)$`);
  onResolve({ filter: names }, async ({ path, importer, kind, pluginData }) => {
    if (pluginData === 'found') return;
    const target = known[path.replace(/^node:|\/$/g, '')] ?? here('rest');
    // left out where a package does not use it
    return target.startsWith('/') ? { path: target, sideEffects: false } : { ...await find(target === 'punycode/' ? target : `${target}/`, { kind, importer, resolveDir: import.meta.dirname, pluginData: 'found' }), sideEffects: false };
  });
} };

const main = name => `
  import * as used from '${name}';
  const use = ${uses[name]};
  const print = result => console.log('result ' + JSON.stringify(result));
  const program = () => {
    const result = use(used);
    if (result && typeof result.then === 'function') return result.then(print, error => { console.log('failed ' + error); throw error; });
    print(result);
  };
  // NightMonkey loads the package while it compiles, as in fork/bench/bundle.mjs
  if (globalThis.onlyLoad) globalThis.program = program; else program();
`;

const features = join(import.meta.dirname, '../features');
if (!wanted.length) for (const file of readdirSync(features)) {
  copyFileSync(join(features, file), join(out, `feature-${file}`));
  writeFileSync(join(out, `feature-${file.replace('.js', '.answer')}`), 'true');
}

await Promise.all((wanted.length ? wanted : Object.keys(uses)).map(async name => {
  const file = join(out, `${name.replace('/', '_')}.js`);
  await build({
    stdin: { contents: main(name), resolveDir: import.meta.dirname, sourcefile: 'main.js' },
    bundle: true, format: 'iife', target: 'es2022', platform: 'neutral', mainFields: [ 'module', 'main' ], conditions: [ 'node', 'import', 'default' ],
    legalComments: 'none', charset: 'utf8', logLevel: 'error', plugins: [ nodeModules ], inject: [ here('globals') ],
    define: { 'process.env.NODE_ENV': '"production"', global: 'globalThis' },
    outfile: file,
  });
  const { stdout, stderr } = spawnSync('node', [ file ], { encoding: 'utf8' });
  const [ , answer ] = /^result (.*)$/m.exec(stdout) ?? [];
  if (!answer) console.log(`::warning::${name} fails in Node: ${(stdout + stderr).slice(0, 600)}`);
  else writeFileSync(join(out, `${name.replace('/', '_')}.answer`), answer);
}));
