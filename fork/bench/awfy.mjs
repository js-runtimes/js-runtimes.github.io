// Programs of "Are We Fast Yet" (https://github.com/smarr/are-we-fast-yet), a suite made to compare languages: each has the
// same classes, methods and loops in every language. The JavaScript version is for all that run JavaScript. A language
// of its own runs its port, which its setup brings along (engines/<name>). They are downloaded and never kept here.
import { basename } from 'node:path';

const COMMIT = '18be356';
/** How often each program runs, and with which size. The programs check their results for these sizes. */
const sizes = {
  Richards: [ 1, 100 ], DeltaBlue: [ 1, 12000 ], Json: [ 1, 100 ], Havlak: [ 1, 150 ], CD: [ 1, 250 ], NBody: [ 4, 250000 ], Mandelbrot: [ 3, 500 ], Storage: [ 1, 1000 ],
};

const programs = Object.fromEntries(Object.entries(sizes).map(([ name, [ rounds, size ] ]) => [ `awfy-${name.toLowerCase()}`, { name, file: name.toLowerCase(), rounds, size } ]));
export const awfy = Object.keys(programs);
/** All that languages of their own run: also the program of one line, which shows the smallest result. */
export const portable = [ ...awfy, 'hello' ];
/**
 * What the port of a program needs to know, from the path of the source that measure.mjs made for it. The one of one line
 * has only a `result`: what the JavaScript version prints.
 */
export const portOf = source => {
  const program = basename(source).replace(/(-\d+)?(\.js)?$/, '');
  if (program === 'hello') return { result: '5 99162322' };
  const port = programs[program];
  if (!port) throw new Error('there is no port of this program');
  return port;
};

/** The files of the suite, for esbuild. */
const suite = {
  name: 'are-we-fast-yet',
  setup(builder) {
    builder.onResolve({ filter: /^\.\// }, ({ path }) => ({ path: basename(path, '.js'), namespace: 'suite' }));
    builder.onLoad({ filter: /.*/, namespace: 'suite' }, async ({ path }) => {
      const response = await fetch(`https://raw.githubusercontent.com/smarr/are-we-fast-yet/${COMMIT}/benchmarks/JavaScript/${path}.js`);
      if (!response.ok) throw new Error(`${path}.js of Are We Fast Yet: ${response.status}`);
      return { contents: await response.text() };
    });
  },
};

export const awfyBundle = async (program, outfile) => {
  const { build } = await import('esbuild'); // is not there where the ports are compiled
  const { name, file, rounds, size } = programs[program];
  return build({
    stdin: { contents: `
      const { newInstance } = require('./${file}');
      let loaded = Date.now();
      const program = () => {
        const benchmark = newInstance();
        let right = true;
        for (let round = 0; round < ${rounds}; round++) right = benchmark.innerBenchmarkLoop(${size}) && right;
        const done = Date.now();
        console.log('result ${name} ' + right);
        console.log('times ' + started + ' ' + loaded + ' ' + done);
      };
      if (globalThis.onlyLoad) globalThis.program = () => { started = loaded = Date.now(); program(); }; else program();` },
    bundle: true, format: 'iife', target: 'es2022', platform: 'neutral', legalComments: 'inline', charset: 'utf8',
    banner: { js: 'var started = Date.now();' }, plugins: [ suite ], outfile,
  });
};
