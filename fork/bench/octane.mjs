// The eight parts of the benchmark Octane that began as V8 Benchmark Suite 7, which small engines are often compared
// with. They are downloaded and never kept here, because of their different licences. Its other parts need a browser,
// `eval` or megabytes of generated code.
import { createHash } from 'node:crypto';

const COMMIT = '570ad1ccfe86e3eecba0636c8f932ac08edec517';
const files = {
  base: '216612c2e7096a02b3e52b57e9cf9351bbaf180d60938d5c60b85fd756232733',
  richards: '1246a64a24b931158bf01c24640343259fa74b0226e73bad630bd1f686aa0fa7',
  deltablue: '6c4784e82f3e8f5c18306d289653d08b17b38838f1bac16b38611d7318fa5a36',
  crypto: 'b01b6b3fe534327fdef05131162927bc5508f100a3208e185d0c5a4efb200a39',
  raytrace: '64b8ff90969966dd69659100e28754976dfc3e9a4f8ee55b9232f974c66ed08c',
  'earley-boyer': '8dd28a505f7e705642f86816232b012fd3c770ec8afc9f719ce89ce772dab347',
  regexp: 'a292d6047900c5296ea9e2628453832cc3bfe397e49fddade8aff7b5876c8263',
  splay: 'f9a6a60d8f205908f5542ad1180abc1902dcdab3dcb4278017c5ce179ee123f7',
  'navier-stokes': '27926de809451c60b0c49a4185c08f97081310d0db166a30c1d202fb656556a2',
};
/** Octane runs a part for a second. Everything here does the same work instead: this share of the rounds that Octane
 *  itself has for a fixed amount of work. */
const SHARE = 0.25;

const download = async (name, attempts = 5) => {
  const response = await fetch(`https://raw.githubusercontent.com/chromium/octane/${COMMIT}/${name}.js`);
  if (response.status >= 500 && attempts > 1) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    return download(name, attempts - 1);
  }
  if (!response.ok) throw new Error(`${name}.js of Octane: ${response.status}`);
  const text = await response.text();
  if (createHash('sha256').update(text).digest('hex') !== files[name]) throw new Error(`${name}.js of Octane is another file than expected`);
  return text;
};

/** Global variables that a part never declares, and the two places that only work outside of strict mode, in which several
 *  compilers run every file. */
const undeclared = {
  crypto: [ 'setupEngine', 'nValue', 'eValue', 'dValue', 'pValue', 'qValue', 'dmp1Value', 'dmq1Value', 'coeffValue' ],
  'earley-boyer': [ 'result' ],
};
const forStrictMode = {
  'navier-stokes': text => text.replace('checkResult(solver.getDens())', 'checkResult.call({}, solver.getDens())'),
  'earley-boyer': text => text.replaceAll(/(?<!\\)((?:\\\\)*)\\([0-7]{2,3})/g, (_, before, code) => `${before}\\x${parseInt(code, 8).toString(16).padStart(2, '0')}`),
};

/** What Octane does with a part, in its order. Each part checks its own results and throws if they are wrong. */
const main = name => `
var loaded = Date.now();
function program() {
  var benchmarks = BenchmarkSuite.suites[0].benchmarks;
  BenchmarkSuite.ResetRNG();
  for (var i = 0; i < benchmarks.length; i++) {
    var benchmark = benchmarks[i], rounds = Math.ceil(benchmark.deterministicIterations * ${SHARE});
    benchmark.Setup();
    for (var round = 0; round < rounds; round++) benchmark.run();
    benchmark.TearDown();
  }
  var done = Date.now();
  console.log('result ${name} ' + benchmarks.length);
  console.log('times ' + started + ' ' + loaded + ' ' + done);
}
if (globalThis.onlyLoad) globalThis.program = function () { started = loaded = Date.now(); program(); }; else program();
`;

export const octane = Object.keys(files).filter(name => name !== 'base').map(name => `octane-${name}`);
/** The script of one part: Octane's files between the variables that they expect and the program. */
export const octaneScript = async program => {
  const name = program.replace('octane-', '');
  const [ base, part ] = await Promise.all([ 'base', name ].map(file => download(file)));
  // a function, as around the other programs, keeps its names apart from the engine's own global ones
  return `var started = Date.now();\n(function () {\nvar ${[ 'alert', ...undeclared[name] ?? [] ].join()};\n${base}\n${forStrictMode[name]?.(part) ?? part}\n${main(name)}})();\n`;
};
