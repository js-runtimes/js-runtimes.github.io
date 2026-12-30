// Puts each program and its packages into one file that every engine gets: node bundle.mjs <output folder> [program ...]
// For each call a file prints the length and a checksum of the program's result, and then three times: when its first line ran, when
// the packages were loaded, and when the work was done.
import { build } from 'esbuild';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pair } from './pair.mjs';
import { awfy, awfyBundle } from './awfy.mjs';
import { octane, octaneScript } from './octane.mjs';

const [ out, ...wanted ] = process.argv.slice(2);
const programs = join(import.meta.dirname, 'programs');
const names = wanted.length ? wanted : [ ...readdirSync(programs).map(file => basename(file, '.js')), ...octane, ...awfy ];
mkdirSync(out, { recursive: true });

const main = name => `
  import work, { rounds } from './${name}.js';
  function answer(value) {
    const text = String(value);
    let sum = 0;
    for (let i = 0; i < text.length; i++) sum = (sum * 31 + text.charCodeAt(i)) | 0;
    return text.length + ' ' + sum;
  }
  function workOnce(round = 0) {
    for (; round < rounds; round++) {
      const result = work();
      if (round + 1 === rounds) return result;
      if (result && typeof result.then === 'function') return result.then(() => workOnce(round + 1));
    }
  }
  ${pair}
`;

const bundle = name => build({
  stdin: { contents: main(name), resolveDir: programs, sourcefile: 'main.js' },
  bundle: true, format: 'iife', target: 'es2022', platform: 'browser', legalComments: 'none', charset: 'utf8',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}', 'process.browser': 'true' },
  // no engine here is a browser or Node.js, although some have a `process`, for which TypeScript would load Node's modules
  alias: { 'node:path': 'path-browserify' }, // for ESLint
  banner: { js: 'var started = Date.now();' },
  outfile: join(out, `${name}.js`),
});

await Promise.all(names.map(async name => {
  const file = join(out, `${name}.js`);
  if (octane.includes(name)) writeFileSync(file, await octaneScript(name));
    else await (awfy.includes(name) ? awfyBundle(name, file) : bundle(name));
}));
